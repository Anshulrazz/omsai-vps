import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { submitExamSchema } from "@/lib/validations/exams";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { finalizeExaminationAttempt } from "@/services/exams";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, submitExamSchema);
  await connectDB();

  const attempt = body.attemptId
    ? await ExaminationAttempt.findOne({ _id: body.attemptId, examinationId: id, studentId: student.id }).lean()
    : await ExaminationAttempt.findOne({ examinationId: id, studentId: student.id, attemptStatus: "in_progress" })
        .sort({ attemptNumber: -1 })
        .lean();

  if (!attempt) throw Errors.notFound("Examination attempt");

  const { attempt: finalAttempt, result } = await finalizeExaminationAttempt(
    String(attempt._id),
    "submitted",
    getClientIp(req),
  );

  return ok({
    submitted: true,
    attemptId: String(finalAttempt?._id ?? attempt._id),
    resultId: result ? String(result._id) : null,
    redirectTo: `/student/exams/${id}/result`,
  });
});
