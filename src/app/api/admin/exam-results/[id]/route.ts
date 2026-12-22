import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination result");
  await connectDB();

  const result = await ExaminationResult.findById(id)
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate("batchId", "batchName batchCode")
    .lean();
  if (!result) throw Errors.notFound("Examination result");

  const [exam, attempt] = await Promise.all([
    Examination.findById(result.examinationId).lean(),
    ExaminationAttempt.findById(result.attemptId).lean(),
  ]);
  if (!exam || !attempt) throw Errors.notFound("Attempt details");

  const answerMap = new Map(attempt.answers.map((a) => [a.questionSnapshotId, a]));
  const review = exam.questionSnapshots.map((q) => {
    const ans = answerMap.get(q.snapshotId);
    const selected = ans?.selectedOptionIds ?? [];
    const expected = [...(q.correctAnswers ?? [])].sort();
    const selSorted = [...selected].sort();
    const isCorrect = selSorted.length === expected.length && selSorted.every((v, i) => v === expected[i]);
    return {
      snapshotId: q.snapshotId,
      questionCode: q.questionCode,
      questionText: q.questionText,
      options: q.options,
      selectedOptionIds: selected,
      correctAnswers: q.correctAnswers,
      explanation: q.explanation,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      isCorrect: selected.length > 0 && isCorrect,
      isUnanswered: selected.length === 0,
    };
  });

  const st = result.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;

  return ok({
    result: serialize(result),
    studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
    examTitle: exam.title,
    attempt: serialize(attempt),
    review,
  });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination result");
  const json = (await req.json().catch(() => ({}))) as { isPublished?: boolean };
  await connectDB();

  const updated = await ExaminationResult.findByIdAndUpdate(
    id,
    {
      $set: {
        isPublished: Boolean(json.isPublished),
        publishedAt: json.isPublished ? new Date() : null,
      },
    },
    { new: true },
  ).lean();
  if (!updated) throw Errors.notFound("Examination result");

  await logAdminAction(
    admin,
    updated.isPublished ? "PUBLISH_STUDENT_RESULT" : "HIDE_STUDENT_RESULT",
    "ExaminationResult",
    id,
    "",
    getClientIp(req),
  );
  return ok(serialize(updated), { message: updated.isPublished ? "Result published." : "Result hidden." });
});
