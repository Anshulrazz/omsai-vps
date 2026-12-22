import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { AttendanceAuditLog } from "@/models/AttendanceAuditLog";
import { AttendanceSession } from "@/models/AttendanceSession";
import {
  getAttendanceSettings,
  getEligibleRosterForSession,
  summarizeSessionRecords,
} from "@/services/attendance";

export const GET = route(async (_req, ctx: { params: Promise<{ sessionId: string }> }) => {
  const facultyUser = await requireFaculty();
  const { sessionId } = await ctx.params;
  assertObjectId(sessionId, "Attendance session");
  await connectDB();

  const session = await AttendanceSession.findById(sessionId)
    .populate("batchId", "batchName batchCode classroom startTime endTime daysOfWeek facultyId")
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .populate("submittedBy", "fullName")
    .lean();

  if (!session) throw Errors.notFound("Attendance session");
  const batch = session.batchId as unknown as { _id: unknown; facultyId: unknown };
  if (!batch || String(batch.facultyId ?? "") !== facultyUser.facultyId) {
    throw Errors.forbidden();
  }

  const [roster, summary, auditLogs, settings] = await Promise.all([
    getEligibleRosterForSession(String(batch._id), session.sessionDate, sessionId),
    summarizeSessionRecords(sessionId),
    AttendanceAuditLog.find({ sessionId })
      .populate("studentId", "fullName studentCode")
      .populate("changedBy", "fullName role")
      .sort({ changedAt: -1 })
      .lean(),
    getAttendanceSettings(),
  ]);

  let canEdit = session.sessionStatus === "Draft";
  if (session.sessionStatus === "Submitted" && session.submittedAt) {
    const elapsedHours = (Date.now() - new Date(session.submittedAt).getTime()) / 3_600_000;
    canEdit = elapsedHours <= settings.facultyEditWindow;
  }

  return ok({
    session: serialize(session),
    roster,
    summary,
    canEdit,
    facultyEditWindow: settings.facultyEditWindow,
    auditLogs: serialize(auditLogs),
  });
});
