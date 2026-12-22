import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { submitAttendanceSchema } from "@/lib/validations/attendance";
import { AttendanceSession } from "@/models/AttendanceSession";
import { saveOrSubmitSessionRecords } from "@/services/attendance";

export const POST = route(async (req, ctx: { params: Promise<{ sessionId: string }> }) => {
  const facultyUser = await requireFaculty();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");

  const data = await parseBody(req, submitAttendanceSchema);
  await connectDB();

  const existing = await AttendanceSession.findById(sessionId).select("sessionStatus").lean();
  if (!existing) throw Errors.notFound("Attendance session");
  if (existing.sessionStatus === "Submitted" || existing.sessionStatus === "Locked") {
    throw Errors.conflict("Attendance has already been finalized for this session. Use edit if within correction window.");
  }

  const res = await saveOrSubmitSessionRecords({
    sessionId,
    entries: data.records,
    actor: facultyUser,
    submit: true,
    remarks: data.remarks,
  });

  return ok(res, { message: "Attendance submitted and saved." });
});
