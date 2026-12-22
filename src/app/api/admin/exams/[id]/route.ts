import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { updateExamSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationAuditLog } from "@/models/ExaminationAuditLog";
import { ExaminationResult } from "@/models/ExaminationResult";
import {
  buildSnapshotsAndReferences,
  parseISTDateTime,
  resolveExamBatchIds,
  syncQuestionUsageCounts,
  writeExamAuditLog,
} from "@/services/exams";
import type { ExaminationDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const [doc, attemptCount] = await Promise.all([
    Examination.findById(id)
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("batchIds", "batchName batchCode startTime endTime")
      .populate("createdBy", "fullName role")
      .lean(),
    ExaminationAttempt.countDocuments({ examinationId: id }),
  ]);
  if (!doc) throw Errors.notFound("Examination");

  return ok({ ...serialize<ExaminationDTO>(doc), attemptCount });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, updateExamSchema);
  await connectDB();

  const existing = await Examination.findById(id);
  if (!existing) throw Errors.notFound("Examination");

  const attemptCount = await ExaminationAttempt.countDocuments({ examinationId: id });
  if (
    attemptCount > 0 &&
    (body.questions !== undefined ||
      body.passingMarks !== undefined ||
      body.negativeMarkingEnabled !== undefined ||
      body.durationMinutes !== undefined)
  ) {
    throw Errors.badRequest(
      "Questions and scoring settings cannot be altered once students have started attempting this examination.",
    );
  }

  if (body.title !== undefined) existing.title = body.title;
  if (body.description !== undefined) existing.description = body.description;
  if (body.instructions !== undefined) existing.instructions = body.instructions;
  if (body.testCategory !== undefined) existing.testCategory = body.testCategory;
  if (body.subjectId !== undefined) existing.set("subjectId", body.subjectId || null);
  if (body.topic !== undefined) existing.topic = body.topic;

  if (body.batchIds !== undefined || body.assignAllCourseBatches) {
    const nextBatches = await resolveExamBatchIds({
      courseId: body.courseId ?? String(existing.courseId),
      batchIds: body.batchIds ?? existing.batchIds.map(String),
      assignAllCourseBatches: body.assignAllCourseBatches,
    });
    existing.set("batchIds", nextBatches);
  }
  if (body.individualStudentIds !== undefined) {
    existing.set("individualStudentIds", body.individualStudentIds);
  }

  if (body.questions !== undefined) {
    const oldIds = existing.questionReferences.map((r) => String(r.questionId));
    const built = await buildSnapshotsAndReferences(body.questions, body.allowSimilarConfirmed);
    existing.set("questionReferences", built.questionReferences);
    existing.set("questionSnapshots", built.questionSnapshots);
    existing.totalQuestions = built.totalQuestions;
    existing.totalMarks = built.totalMarks;

    const oldSet = new Set(oldIds);
    const newSet = new Set(built.referencedQuestionIds);
    await syncQuestionUsageCounts(
      built.referencedQuestionIds.filter((qid) => !oldSet.has(qid)),
      oldIds.filter((qid) => !newSet.has(qid)),
    );
  }

  if (body.durationMinutes !== undefined) existing.durationMinutes = body.durationMinutes;
  if (body.passingMarks !== undefined) existing.passingMarks = body.passingMarks;
  if (body.negativeMarkingEnabled !== undefined) existing.negativeMarkingEnabled = body.negativeMarkingEnabled;
  if (body.randomizeQuestions !== undefined) existing.randomizeQuestions = body.randomizeQuestions;
  if (body.randomizeOptions !== undefined) existing.randomizeOptions = body.randomizeOptions;
  if (body.allowBackNavigation !== undefined) existing.allowBackNavigation = body.allowBackNavigation;
  if (body.showOneQuestionAtATime !== undefined) existing.showOneQuestionAtATime = body.showOneQuestionAtATime;
  if (body.maxAttempts !== undefined) existing.maxAttempts = body.maxAttempts;
  if (body.startDateTime !== undefined) existing.startDateTime = parseISTDateTime(body.startDateTime);
  if (body.endDateTime !== undefined) existing.endDateTime = parseISTDateTime(body.endDateTime);
  if (body.resultReleaseMode !== undefined) existing.resultReleaseMode = body.resultReleaseMode;
  if (body.showCorrectAnswersAfterSubmission !== undefined) {
    existing.showCorrectAnswersAfterSubmission = body.showCorrectAnswersAfterSubmission;
  }
  if (body.allowResultReview !== undefined) existing.allowResultReview = body.allowResultReview;

  if (existing.endDateTime <= existing.startDateTime) {
    throw Errors.badRequest("End date/time must be after start date/time.");
  }

  await existing.save();

  await writeExamAuditLog({
    examinationId: id,
    actorId: admin.id,
    action: "exam_settings_updated",
    details: `Updated configuration for ${existing.title}`,
    ipAddress: getClientIp(req),
  });
  await logAdminAction(admin, "UPDATE_EXAMINATION", "Examination", id, existing.title, getClientIp(req));

  return ok({ ...serialize<ExaminationDTO>(existing.toObject()), attemptCount }, { message: "Examination updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const existing = await Examination.findById(id);
  if (!existing) throw Errors.notFound("Examination");

  const refIds = existing.questionReferences.map((r) => String(r.questionId));
  await syncQuestionUsageCounts([], refIds);
  await Promise.all([
    ExaminationAttempt.deleteMany({ examinationId: id }),
    ExaminationResult.deleteMany({ examinationId: id }),
    ExaminationAuditLog.deleteMany({ examinationId: id }),
    existing.deleteOne(),
  ]);

  await logAdminAction(admin, "DELETE_EXAMINATION", "Examination", id, existing.title, getClientIp(req));
  return ok({ deleted: true }, { message: "Examination deleted." });
});
