import { connectDB } from "@/lib/db";
import { assertObjectId, getClientIp, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { sanitizeQuestionsForAttempt, startOrResumeAttempt } from "@/services/exams";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const { exam, attempt, resumed, warnOnTabSwitch } = await startOrResumeAttempt(
    student,
    id,
    getClientIp(req),
  );

  const now = Date.now();
  const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - now) / 1000));
  const sanitizedQuestions = sanitizeQuestionsForAttempt(exam, attempt);

  return ok(
    {
      attemptId: String(attempt._id),
      attemptNumber: attempt.attemptNumber,
      startedAt: new Date(attempt.startedAt).toISOString(),
      expiresAt: new Date(attempt.expiresAt).toISOString(),
      serverNow: new Date(now).toISOString(),
      remainingSeconds,
      resumed,
      warnOnTabSwitch,
      questions: sanitizedQuestions,
      answers: attempt.answers,
    },
    { status: resumed ? 200 : 201 },
  );
});
