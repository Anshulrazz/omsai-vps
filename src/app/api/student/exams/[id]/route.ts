import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { canStudentViewResult, checkStudentExamEligibility } from "@/services/exams";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id)
    .select("-questionSnapshots")
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode startTime endTime")
    .lean();
  if (!exam || exam.status === "draft" || exam.status === "archived") {
    throw Errors.notFound("Examination");
  }

  const eligibility = await checkStudentExamEligibility(student.id, exam);
  if (!eligibility.eligible) throw Errors.forbidden();

  const [attempts, results] = await Promise.all([
    ExaminationAttempt.find({ examinationId: id, studentId: student.id })
      .select("-answers -optionOrderMap")
      .sort({ attemptNumber: -1 })
      .lean(),
    ExaminationResult.find({ examinationId: id, studentId: student.id }).sort({ createdAt: -1 }).lean(),
  ]);

  const now = new Date();
  const inProgress = attempts.find((a) => a.attemptStatus === "in_progress" && new Date(a.expiresAt) > now);
  const completedCount = attempts.filter((a) => a.attemptStatus !== "in_progress").length;
  const remainingAttempts = Math.max(0, exam.maxAttempts - attempts.length + (inProgress ? 1 : 0));

  const canStart =
    ["published", "active"].includes(exam.status) &&
    now >= new Date(exam.startDateTime) &&
    now <= new Date(exam.endDateTime) &&
    remainingAttempts > 0;

  const latestResult = results[0] ?? null;

  return ok({
    exam: serialize(exam),
    inProgressAttemptId: inProgress ? String(inProgress._id) : null,
    attemptsUsed: attempts.length,
    completedAttempts: completedCount,
    remainingAttempts,
    canStart,
    resultAvailable: latestResult ? canStudentViewResult(exam, latestResult) : false,
    serverNow: now.toISOString(),
  });
});
