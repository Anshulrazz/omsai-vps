import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { AttendanceAuditLog } from "@/models/AttendanceAuditLog";
import { AttendanceSession } from "@/models/AttendanceSession";
import { getEligibleRosterForSession, summarizeSessionRecords } from "@/services/attendance";

export const GET = route(async (_req, ctx: { params: Promise<{ sessionId: string }> }) => {
  await requireAdmin();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");
  await connectDB();

  const session = await AttendanceSession.findById(sessionId)
    .populate("batchId", "batchName batchCode classroom startTime endTime daysOfWeek")
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .populate("submittedBy", "fullName")
    .lean();

  if (!session) throw Errors.notFound("Attendance session");
  const batchId =
    typeof session.batchId === "object" && session.batchId
      ? String((session.batchId as unknown as { _id: unknown })._id)
      : String(session.batchId);

  const [roster, summary, auditLogs] = await Promise.all([
    getEligibleRosterForSession(batchId, session.sessionDate, sessionId),
    summarizeSessionRecords(sessionId),
    AttendanceAuditLog.find({ sessionId })
      .populate("studentId", "fullName studentCode")
      .populate("changedBy", "fullName role")
      .sort({ changedAt: -1 })
      .lean(),
  ]);

  return ok({
    session: serialize(session),
    roster,
    summary,
    auditLogs: serialize(auditLogs),
  });
});
