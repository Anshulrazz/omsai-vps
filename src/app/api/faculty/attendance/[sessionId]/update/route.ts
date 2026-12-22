import { connectDB } from "@/lib/db";
import { assertObjectId, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { updateAttendanceSchema } from "@/lib/validations/attendance";
import { saveOrSubmitSessionRecords } from "@/services/attendance";

export const PATCH = route(async (req, ctx: { params: Promise<{ sessionId: string }> }) => {
  const facultyUser = await requireFaculty();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");

  const data = await parseBody(req, updateAttendanceSchema);
  await connectDB();

  const res = await saveOrSubmitSessionRecords({
    sessionId,
    entries: data.records,
    actor: facultyUser,
    submit: false,
    remarks: data.remarks,
    changeReason: data.changeReason,
  });

  return ok(res, { message: "Attendance updated with audit log." });
});
