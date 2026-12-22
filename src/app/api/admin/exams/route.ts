import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { createExamSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import {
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
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const courseId = sp.get("courseId") ?? "";
  const status = sp.get("status") ?? "";
  const category = sp.get("category") ?? "";
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });

  const filter: Record<string, unknown> = {};
  if (courseId) filter.courseId = courseId;
  if (status) filter.status = status;
  if (category) filter.testCategory = category;
  if (q) {
    filter.$or = [{ title: { $regex: q, $options: "i" } }, { topic: { $regex: q, $options: "i" } }];
  }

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
  const admin = await requireAdmin();
  const body = await parseBody(req, createExamSchema);
  await connectDB();

  const startDateTime = parseISTDateTime(body.startDateTime);
  const endDateTime = parseISTDateTime(body.endDateTime);
  if (endDateTime <= startDateTime) {
    throw Errors.badRequest("Examination end time must be after start time.");
  }

  const targetBatchIds = await resolveExamBatchIds({
    courseId: body.courseId,
    batchIds: body.batchIds,
    assignAllCourseBatches: body.assignAllCourseBatches,
  });

  if (targetBatchIds.length === 0 && body.individualStudentIds.length === 0) {
    throw Errors.badRequest("Assign this examination to at least one batch or student.");
  }

  const built = await buildSnapshotsAndReferences(body.questions, body.allowSimilarConfirmed);
  if (body.passingMarks > built.totalMarks) {
    throw Errors.badRequest(`Passing marks (${body.passingMarks}) cannot exceed total marks (${built.totalMarks}).`);
  }

  const slug = await buildUniqueExamSlug(body.title);
  const now = new Date();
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
    individualStudentIds: body.individualStudentIds,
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
    createdBy: admin.id,
    publishedAt: finalStatus === "published" ? now : null,
  });

  await syncQuestionUsageCounts(built.referencedQuestionIds);

  if (finalStatus === "published" || finalStatus === "scheduled") {
    await notifyExamPublished(created);
  }

  await writeExamAuditLog({
    examinationId: String(created._id),
    actorId: admin.id,
    action: "exam_created",
    details: `${created.title} (${built.totalQuestions} questions, ${built.totalMarks} marks, status=${finalStatus})`,
    ipAddress: getClientIp(req),
  });
  await logAdminAction(admin, "CREATE_EXAMINATION", "Examination", String(created._id), created.title, getClientIp(req));

  const hydrated = await Examination.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode startTime endTime")
    .lean();

  return ok(serialize<ExaminationDTO>(hydrated), { status: 201, message: "Examination created." });
});
