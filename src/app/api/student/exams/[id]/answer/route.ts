import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { saveAnswerSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { finalizeExaminationAttempt, getExamSettings, writeExamAuditLog } from "@/services/exams";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, saveAnswerSchema);
  await connectDB();

  const [exam, attempt, settings] = await Promise.all([
    Examination.findById(id).lean(),
    ExaminationAttempt.findOne({ _id: body.attemptId, examinationId: id, studentId: student.id }),
    getExamSettings(),
  ]);

  if (!exam) throw Errors.notFound("Examination");
  if (!attempt) throw Errors.notFound("Examination attempt");

  if (attempt.attemptStatus !== "in_progress") {
    throw Errors.badRequest("This examination has already been submitted and can no longer be edited.");
  }

  const now = Date.now();
  const hardDeadline = Math.min(new Date(attempt.expiresAt).getTime(), new Date(exam.endDateTime).getTime());
  if (now > hardDeadline + settings.gracePeriodSeconds * 1000) {
    await finalizeExaminationAttempt(String(attempt._id), "auto_submitted", getClientIp(req));
    return ok({ expired: true, submitted: true, remainingSeconds: 0 });
  }

  if (body.tabSwitchEvent) {
    if (settings.recordTabSwitchEvents) {
      attempt.tabSwitchCount = (attempt.tabSwitchCount ?? 0) + 1;
      await attempt.save();
      await writeExamAuditLog({
        examinationId: id,
        attemptId: String(attempt._id),
        studentId: student.id,
        actorId: student.id,
        action: "tab_visibility_changed",
        details: `Tab focus change #${attempt.tabSwitchCount}`,
        ipAddress: getClientIp(req),
      });
    }
  }

  if (body.questionSnapshotId) {
    const snap = exam.questionSnapshots.find((q) => q.snapshotId === body.questionSnapshotId);
    if (!snap) throw Errors.badRequest("Question does not belong to this examination snapshot.");

    if (body.selectedOptionIds) {
      const validOptIds = new Set(snap.options.map((o) => o.optionId));
      for (const oid of body.selectedOptionIds) {
        if (!validOptIds.has(oid)) throw Errors.badRequest("Invalid option selection.");
      }
      if (snap.questionType === "single" && body.selectedOptionIds.length > 1) {
        throw Errors.badRequest("Only one option can be selected for a single-correct question.");
      }
    }

    const idx = attempt.answers.findIndex((a) => a.questionSnapshotId === body.questionSnapshotId);
    if (idx >= 0) {
      const entry = attempt.answers[idx]!;
      if (body.selectedOptionIds !== undefined) {
        entry.selectedOptionIds = Array.from(new Set(body.selectedOptionIds));
        entry.answeredAt = body.selectedOptionIds.length > 0 ? new Date() : null;
      }
      if (body.isMarkedForReview !== undefined) entry.isMarkedForReview = body.isMarkedForReview;
      if (body.visited !== undefined) entry.visited = body.visited;
      else entry.visited = true;
    } else {
      attempt.answers.push({
        questionSnapshotId: body.questionSnapshotId,
        selectedOptionIds: body.selectedOptionIds ? Array.from(new Set(body.selectedOptionIds)) : [],
        isMarkedForReview: body.isMarkedForReview ?? false,
        visited: body.visited ?? true,
        answeredAt: body.selectedOptionIds && body.selectedOptionIds.length > 0 ? new Date() : null,
      });
    }
    await attempt.save();
  }

  const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000));
  return ok({
    saved: true,
    savedAt: new Date().toISOString(),
    remainingSeconds,
  });
});
