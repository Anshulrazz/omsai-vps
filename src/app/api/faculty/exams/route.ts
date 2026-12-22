import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { createExamSchema } from "@/lib/validations/exams";
import { Batch } from "@/models/Batch";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import {
  assertFacultyExamPermission,
  buildSnapshotsAndReferences,
  buildUniqueExamSlug,
  notifyExamPublished,
  parseISTDateTime,
  resolveExamBatchIds,
  syncQuestionUsageCounts,
  writeExamAuditLog,
} from "@/services/exams";
import type { ExaminationDTO } from "@/types";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const assignedBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const myBatchIds = assignedBatches.map((b) => b._id);

  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });

  const filter: Record<string, unknown> = {
    $or: [{ createdBy: facultyUser.id }, ...(myBatchIds.length ? [{ batchIds: { $in: myBatchIds } }] : [])],
  };

  const [docs, total] = await Promise.all([
    Examination.find(filter)
      .select("-questionSnapshots")
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("batchIds", "batchName batchCode startTime endTime")
      .populate("createdBy", "fullName role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Examination.countDocuments(filter),
  ]);

  const ids = docs.map((d) => d._id);
  const attCounts = ids.length
    ? await ExaminationAttempt.aggregate<{ _id: unknown; count: number }>([
        { $match: { examinationId: { $in: ids } } },
        { $group: { _id: "$examinationId", count: { $sum: 1 } } },
      ])
    : [];
  const map = new Map(attCounts.map((c) => [String(c._id), c.count]));

  const rows = serialize<ExaminationDTO[]>(docs).map((e) => ({
    ...e,
    attemptCount: map.get(e._id) ?? 0,
  }));

  return ok(rows, { meta: pageMeta(page, limit, total) });
});

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const perms = await assertFacultyExamPermission(facultyUser.facultyId, "canCreateTests");
  const body = await parseBody(req, createExamSchema);

  const isSchedulingOrPublishing = body.status === "published" || body.status === "scheduled";
  if (isSchedulingOrPublishing && body.testCategory !== "Practice Test" && !perms.canScheduleTests) {
    throw Errors.badRequest("Your account can save Draft or Practice Tests, but scheduling live exams requires Admin authorization.");
  }

  const startDateTime = parseISTDateTime(body.startDateTime);
  const endDateTime = parseISTDateTime(body.endDateTime);
  if (endDateTime <= startDateTime) {
    throw Errors.badRequest("End date/time must be after start date/time.");
  }

  const targetBatchIds = await resolveExamBatchIds({
    courseId: body.courseId,
    batchIds: body.batchIds,
    assignAllCourseBatches: body.assignAllCourseBatches,
    facultyId: facultyUser.facultyId,
  });
  if (targetBatchIds.length === 0) {
    throw Errors.badRequest("Select at least one of your assigned batches.");
  }

  const built = await buildSnapshotsAndReferences(body.questions, body.allowSimilarConfirmed);
  if (body.passingMarks > built.totalMarks) {
    throw Errors.badRequest(`Passing marks cannot exceed total marks (${built.totalMarks}).`);
  }

  const slug = await buildUniqueExamSlug(body.title);
  const finalStatus = body.status === "published" ? "published" : body.status === "scheduled" ? "scheduled" : "draft";

  const created = await Examination.create({
    title: body.title,
    slug,
    description: body.description,
    instructions: body.instructions,
    testCategory: body.testCategory,
    courseId: body.courseId,
    subjectId: body.subjectId || null,
    topic: body.topic || "",
    batchIds: targetBatchIds,
    individualStudentIds: [],
    questionReferences: built.questionReferences,
    questionSnapshots: built.questionSnapshots,
    totalQuestions: built.totalQuestions,
    totalMarks: built.totalMarks,
    durationMinutes: body.durationMinutes,
    passingMarks: body.passingMarks,
    negativeMarkingEnabled: body.negativeMarkingEnabled,
    randomizeQuestions: body.randomizeQuestions,
    randomizeOptions: body.randomizeOptions,
    allowBackNavigation: body.allowBackNavigation,
    showOneQuestionAtATime: body.showOneQuestionAtATime,
    maxAttempts: body.maxAttempts,
    startDateTime,
    endDateTime,
    resultReleaseMode: body.resultReleaseMode,
    showCorrectAnswersAfterSubmission: body.showCorrectAnswersAfterSubmission,
    allowResultReview: body.allowResultReview,
    resultsPublished: body.resultReleaseMode === "immediate",
    status: finalStatus,
    createdBy: facultyUser.id,
    publishedAt: finalStatus === "published" ? new Date() : null,
  });

  await syncQuestionUsageCounts(built.referencedQuestionIds);

  if (finalStatus === "published" || finalStatus === "scheduled") {
    await notifyExamPublished(created);
  }

  await writeExamAuditLog({
    examinationId: String(created._id),
    actorId: facultyUser.id,
    action: "faculty_exam_created",
    details: `${created.title} (${built.totalQuestions} questions)`,
    ipAddress: getClientIp(req),
  });

  const hydrated = await Examination.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode startTime endTime")
    .lean();

  return ok(serialize<ExaminationDTO>(hydrated), { status: 201, message: "Examination created." });
});
