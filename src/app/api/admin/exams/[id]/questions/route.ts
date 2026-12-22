import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { examQuestionsUpdateSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { buildSnapshotsAndReferences, syncQuestionUsageCounts, writeExamAuditLog } from "@/services/exams";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id).select("title questionSnapshots questionReferences totalQuestions totalMarks").lean();
  if (!exam) throw Errors.notFound("Examination");
  const attemptCount = await ExaminationAttempt.countDocuments({ examinationId: id });
  return ok({ ...serialize<Record<string, unknown>>(exam), attemptCount });
});

export const PUT = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, examQuestionsUpdateSchema);
  await connectDB();

  const exam = await Examination.findById(id);
  if (!exam) throw Errors.notFound("Examination");

  const hasAttempts = await ExaminationAttempt.exists({ examinationId: id });
  if (hasAttempts) {
    throw Errors.badRequest("Questions are locked because students have already attempted this examination.");
  }

  const oldIds = exam.questionReferences.map((r) => String(r.questionId));
  const built = await buildSnapshotsAndReferences(body.questions, body.allowSimilarConfirmed);

  exam.set("questionReferences", built.questionReferences);
  exam.set("questionSnapshots", built.questionSnapshots);
  exam.totalQuestions = built.totalQuestions;
  exam.totalMarks = built.totalMarks;
  await exam.save();

  const oldSet = new Set(oldIds);
  const newSet = new Set(built.referencedQuestionIds);
  await syncQuestionUsageCounts(
    built.referencedQuestionIds.filter((qid) => !oldSet.has(qid)),
    oldIds.filter((qid) => !newSet.has(qid)),
  );

  await writeExamAuditLog({
    examinationId: id,
    actorId: admin.id,
    action: "exam_questions_updated",
    details: `Updated to ${built.totalQuestions} questions (${built.totalMarks} marks)`,
    ipAddress: getClientIp(req),
  });

  return ok(serialize(exam.toObject()), { message: "Examination questions updated." });
});
