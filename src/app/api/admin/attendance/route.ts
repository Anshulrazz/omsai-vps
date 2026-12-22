import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { todayIST, weekdayIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { createAttendanceSessionSchema } from "@/lib/validations/attendance";
import { AttendanceSession } from "@/models/AttendanceSession";
import { Batch } from "@/models/Batch";
import { InstituteHoliday } from "@/models/InstituteHoliday";
import {
  getEligibleRosterForSession,
  saveOrSubmitSessionRecords,
  summarizeSessionRecords,
  validateSessionRules,
} from "@/services/attendance";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const date = sp.get("date") || todayIST();
  const courseId = sp.get("courseId") || "";
  const facultyId = sp.get("facultyId") || "";
  const batchId = sp.get("batchId") || "";
  const statusFilter = sp.get("status") || "";

  const batchFilter: Record<string, unknown> = {};
  if (courseId) batchFilter.courseId = courseId;
  if (facultyId) batchFilter.facultyId = facultyId;
  if (batchId) batchFilter._id = batchId;

  const [batches, sessions, holiday] = await Promise.all([
    Batch.find(batchFilter)
      .populate("courseId", "title code slug")
      .populate("facultyId", "name designation slug")
      .sort({ startTime: 1, batchName: 1 })
      .lean(),
    AttendanceSession.find({ sessionDate: date })
      .populate("submittedBy", "fullName")
      .lean(),
    InstituteHoliday.findOne({ date, isActive: true }).lean(),
  ]);

  const sessionMap = new Map(sessions.map((s) => [String(s.batchId), s]));
  const wd = weekdayIST(date);

  const rows = await Promise.all(
    batches.map(async (b) => {
      const sess = sessionMap.get(String(b._id));
      const c = b.courseId as unknown as { _id: unknown; title: string; code: string } | null;
      const f = b.facultyId as unknown as { _id: unknown; name: string } | null;
      const summary = sess ? await summarizeSessionRecords(String(sess._id)) : null;

      let attendanceStatus = "Off-Day";
      if (sess) {
        attendanceStatus =
          sess.sessionStatus === "Submitted"
            ? "Completed"
            : sess.sessionStatus === "Locked"
              ? "Locked"
              : sess.sessionStatus === "Cancelled"
                ? "Cancelled"
                : "Draft";
      } else if (holiday) {
        attendanceStatus = "Holiday";
      } else if (b.status !== "active") {
        attendanceStatus = "Inactive";
      } else if (b.daysOfWeek.includes(wd)) {
        attendanceStatus = "Pending";
      }

      return {
        batchId: String(b._id),
        sessionId: sess ? String(sess._id) : null,
        sessionDate: date,
        batchName: b.batchName,
        batchCode: b.batchCode,
        courseId: c ? String(c._id) : "",
        courseTitle: c?.title ?? "",
        courseCode: c?.code ?? "",
        facultyId: f ? String(f._id) : "",
        facultyName: f?.name ?? "Not Assigned",
        classroom: b.classroom,
        timing: formatTimeRange(b.startTime, b.endTime),
        totalStudents: b.assignedCount,
        attendanceStatus,
        sessionStatus: sess?.sessionStatus ?? null,
        summary,
      };
    }),
  );

  const filtered = statusFilter ? rows.filter((r) => r.attendanceStatus === statusFilter) : rows;
  return ok({ date, holiday: holiday ? serialize(holiday) : null, rows: filtered });
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, createAttendanceSessionSchema);
  await connectDB();

  const batch = await Batch.findById(data.batchId)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .lean();
  if (!batch) throw Errors.notFound("Batch");

  await validateSessionRules({
    batch,
    sessionDate: data.sessionDate,
    actor: admin,
    overrideSchedule: data.overrideSchedule,
    overrideReason: data.overrideReason,
  });

  let session = await AttendanceSession.findOne({
    batchId: batch._id,
    sessionDate: data.sessionDate,
    startTime: batch.startTime,
  });

  if (session && data.submitImmediately && (session.sessionStatus === "Submitted" || session.sessionStatus === "Locked")) {
    throw Errors.conflict("Attendance is already finalized for this batch and date.");
  }

  if (!session) {
    const rawCourseId =
      typeof batch.courseId === "object" && batch.courseId
        ? (batch.courseId as unknown as { _id: unknown })._id
        : batch.courseId;
    const rawFacultyId =
      batch.facultyId && typeof batch.facultyId === "object"
        ? (batch.facultyId as unknown as { _id: unknown })._id
        : batch.facultyId;

    session = await AttendanceSession.create({
      batchId: batch._id,
      courseId: String(rawCourseId),
      facultyId: rawFacultyId ? String(rawFacultyId) : null,
      sessionDate: data.sessionDate,
      startTime: batch.startTime,
      endTime: batch.endTime,
      sessionStatus: "Draft",
      remarks: data.remarks ?? "",
      overrideReason: data.overrideSchedule ? data.overrideReason : "",
    });
  }

  if (data.records?.length) {
    const saved = await saveOrSubmitSessionRecords({
      sessionId: String(session._id),
      entries: data.records,
      actor: admin,
      submit: Boolean(data.submitImmediately),
      remarks: data.remarks,
    });
    await logAdminAction(
      admin,
      data.submitImmediately ? "submit" : "save-draft",
      "attendance-session",
      String(session._id),
      `Saved attendance for ${batch.batchCode} on ${data.sessionDate}`,
      getClientIp(req),
    );
    const roster = await getEligibleRosterForSession(String(batch._id), data.sessionDate, String(session._id));
    return ok({ ...saved, roster }, { status: 201, message: data.submitImmediately ? "Attendance saved." : "Draft saved." });
  }

  const roster = await getEligibleRosterForSession(String(batch._id), data.sessionDate, String(session._id));
  const summary = await summarizeSessionRecords(String(session._id));
  const populated = await AttendanceSession.findById(session._id)
    .populate("batchId", "batchName batchCode classroom startTime endTime daysOfWeek")
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .lean();

  return ok({
    session: serialize(populated),
    roster,
    summary,
  });
});
