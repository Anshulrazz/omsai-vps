import { connectDB } from "@/lib/db";
import { assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { updateAttendanceSchema } from "@/lib/validations/attendance";
import { saveOrSubmitSessionRecords } from "@/services/attendance";

export const PATCH = route(async (req, ctx: { params: Promise<{ sessionId: string }> }) => {
  const admin = await requireAdmin();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");

  const data = await parseBody(req, updateAttendanceSchema);
  await connectDB();

  const res = await saveOrSubmitSessionRecords({
    sessionId,
    entries: data.records,
    actor: admin,
    submit: true,
    remarks: data.remarks,
    changeReason: data.changeReason,
  });

  await logAdminAction(
    admin,
    "correct",
    "attendance-session",
    sessionId,
    `Updated ${res.auditCount} attendance record(s). Reason: ${data.changeReason}`,
    getClientIp(req),
  );

  return ok(res, { message: "Attendance records updated and audited." });
});
