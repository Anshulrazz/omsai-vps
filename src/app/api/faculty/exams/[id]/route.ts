import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { updateExamSchema } from "@/lib/validations/exams";
import { Batch } from "@/models/Batch";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationAuditLog } from "@/models/ExaminationAuditLog";
import { ExaminationResult } from "@/models/ExaminationResult";
import { buildSnapshotsAndReferences, parseISTDateTime, syncQuestionUsageCounts } from "@/services/exams";

async function assertFacultyOwnsOrTeachesExam(facultyUserId: string, facultyId: string | null | undefined, examId: string) {
  const exam = await Examination.findById(examId);
  if (!exam) throw Errors.notFound("Examination");
  const isOwner = String(exam.createdBy) === facultyUserId;
  const myBatches = await Batch.find({ facultyId }).select("_id").lean();
  const myIds = new Set(myBatches.map((b) => String(b._id)));
  const sharesBatch = exam.batchIds.some((bid) => myIds.has(String(bid)));
  if (!isOwner && !sharesBatch) throw Errors.forbidden();
  return exam;
}

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await assertFacultyOwnsOrTeachesExam(facultyUser.id, facultyUser.facultyId, id);
  const attemptCount = await ExaminationAttempt.countDocuments({ examinationId: id });
  return ok({ ...serialize<Record<string, unknown>>(exam.toObject()), attemptCount });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const existing = await assertFacultyOwnsOrTeachesExam(facultyUser.id, facultyUser.facultyId, id);
  if (String(existing.createdBy) !== facultyUser.id) {
    throw Errors.forbidden();
  }

  const attemptCount = await ExaminationAttempt.countDocuments({ examinationId: id });
  const body = await parseBody(req, updateExamSchema);
  if (attemptCount > 0 && (body.questions !== undefined || body.passingMarks !== undefined)) {
    throw Errors.badRequest("Questions and passing marks cannot be changed once students have attempted this test.");
  }

  if (body.title !== undefined) existing.title = body.title;
  if (body.description !== undefined) existing.description = body.description;
  if (body.instructions !== undefined) existing.instructions = body.instructions;
  if (body.durationMinutes !== undefined) existing.durationMinutes = body.durationMinutes;
  if (body.passingMarks !== undefined) existing.passingMarks = body.passingMarks;
  if (body.startDateTime !== undefined) existing.startDateTime = parseISTDateTime(body.startDateTime);
  if (body.endDateTime !== undefined) existing.endDateTime = parseISTDateTime(body.endDateTime);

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

  await existing.save();
  return ok(serialize(existing.toObject()), { message: "Examination updated." });
});

export const DELETE = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const existing = await assertFacultyOwnsOrTeachesExam(facultyUser.id, facultyUser.facultyId, id);
  if (String(existing.createdBy) !== facultyUser.id) throw Errors.forbidden();

  const hasAttempts = await ExaminationAttempt.exists({ examinationId: id });
  if (hasAttempts) throw Errors.badRequest("Cannot delete an examination that already has student attempts.");

  const refIds = existing.questionReferences.map((r) => String(r.questionId));
  await syncQuestionUsageCounts([], refIds);
  await Promise.all([
    ExaminationResult.deleteMany({ examinationId: id }),
    ExaminationAuditLog.deleteMany({ examinationId: id }),
    existing.deleteOne(),
  ]);
  return ok({ deleted: true }, { message: "Examination deleted." });
});
