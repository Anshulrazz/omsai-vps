import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { lockAttendanceSchema } from "@/lib/validations/attendance";
import { AttendanceSession } from "@/models/AttendanceSession";

export const POST = route(async (req, ctx: { params: Promise<{ sessionId: string }> }) => {
  const admin = await requireAdmin();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");

  const data = await parseBody(req, lockAttendanceSchema);
  await connectDB();

  const session = await AttendanceSession.findById(sessionId);
  if (!session) throw Errors.notFound("Attendance session");

  if (data.action === "lock") {
    if (session.sessionStatus === "Cancelled") {
      throw Errors.badRequest("Cancelled sessions cannot be locked.");
    }
    session.sessionStatus = "Locked";
  } else if (data.action === "unlock") {
    if (session.sessionStatus !== "Locked") {
      throw Errors.badRequest("Only locked sessions can be unlocked.");
    }
    session.sessionStatus = session.submittedAt ? "Submitted" : "Draft";
  } else if (data.action === "cancel") {
    session.sessionStatus = "Cancelled";
    if (data.reason) session.remarks = data.reason;
  }

  await session.save();
  await logAdminAction(
    admin,
    data.action,
    "attendance-session",
    sessionId,
    `${data.action} attendance session (${session.sessionDate})${data.reason ? `: ${data.reason}` : ""}`,
    getClientIp(req),
  );

  return ok(serialize(session.toObject()), { message: `Session ${data.action}ed successfully.` });
});
