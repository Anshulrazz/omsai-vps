import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { finalizeExaminationAttempt, getExamSettings, sanitizeQuestionsForAttempt } from "@/services/exams";

export const GET = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const [exam, attempt, settings] = await Promise.all([
    Examination.findById(id)
      .populate("courseId", "title code")
      .populate("batchIds", "batchName batchCode")
      .lean(),
    ExaminationAttempt.findOne({ examinationId: id, studentId: student.id, attemptStatus: "in_progress" })
      .sort({ attemptNumber: -1 })
      .lean(),
    getExamSettings(),
  ]);

  if (!exam) throw Errors.notFound("Examination");
  if (!attempt) {
    return ok({ active: false, attempt: null });
  }

  const now = Date.now();
  if (now > new Date(attempt.expiresAt).getTime() + settings.gracePeriodSeconds * 1000) {
    await finalizeExaminationAttempt(String(attempt._id), "auto_submitted", getClientIp(req));
    return ok({ active: false, expired: true });
  }

  const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - now) / 1000));
  const sanitizedQuestions = sanitizeQuestionsForAttempt(exam, attempt);

  return ok({
    active: true,
    attemptId: String(attempt._id),
    attemptNumber: attempt.attemptNumber,
    startedAt: new Date(attempt.startedAt).toISOString(),
    expiresAt: new Date(attempt.expiresAt).toISOString(),
    serverNow: new Date(now).toISOString(),
    remainingSeconds,
    warnOnTabSwitch: settings.warnOnTabSwitch,
    examMeta: {
      title: exam.title,
      totalQuestions: exam.totalQuestions,
      totalMarks: exam.totalMarks,
      durationMinutes: exam.durationMinutes,
      allowBackNavigation: exam.allowBackNavigation,
      showOneQuestionAtATime: exam.showOneQuestionAtATime,
      negativeMarkingEnabled: exam.negativeMarkingEnabled,
      course: exam.courseId,
    },
    questions: sanitizedQuestions,
    answers: attempt.answers,
  });
});
