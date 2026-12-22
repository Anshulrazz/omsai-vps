import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { examPublishSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { finalizeExaminationAttempt, notifyExamPublished, parseISTDateTime, writeExamAuditLog } from "@/services/exams";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, examPublishSchema);
  await connectDB();

  const exam = await Examination.findById(id);
  if (!exam) throw Errors.notFound("Examination");

  const statusMap = {
    publish: "published",
    unpublish: "draft",
    schedule: "scheduled",
    start: "active",
    pause: "paused",
    end: "completed",
    archive: "archived",
  } as const;

  if (body.startDateTime) exam.startDateTime = parseISTDateTime(body.startDateTime);
  if (body.endDateTime) exam.endDateTime = parseISTDateTime(body.endDateTime);

  const nextStatus = statusMap[body.action];
  const prevStatus = exam.status;
  exam.status = nextStatus;
  if ((nextStatus === "published" || nextStatus === "active") && !exam.publishedAt) {
    exam.publishedAt = new Date();
  }
  await exam.save();

  // If admin ends an active examination, auto-submit any remaining in-progress attempts
  if (body.action === "end") {
    const pending = await ExaminationAttempt.find({ examinationId: id, attemptStatus: "in_progress" })
      .select("_id")
      .lean();
    for (const att of pending) {
      await finalizeExaminationAttempt(String(att._id), "auto_submitted", getClientIp(req));
    }
  }

  if (body.notifyStudents && (nextStatus === "published" || nextStatus === "scheduled" || nextStatus === "active") && prevStatus !== nextStatus) {
    await notifyExamPublished(exam);
  }

  await writeExamAuditLog({
    examinationId: id,
    actorId: admin.id,
    action: `exam_${body.action}`,
    details: `Status changed from ${prevStatus} to ${nextStatus}`,
    ipAddress: getClientIp(req),
  });
  await logAdminAction(admin, `EXAM_${body.action.toUpperCase()}`, "Examination", id, exam.title, getClientIp(req));

  return ok(serialize(exam.toObject()), { message: `Examination is now ${nextStatus}.` });
});
