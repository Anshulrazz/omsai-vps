import "server-only";
import { Errors } from "@/lib/api";
import {
  calculateAttendancePercentage,
  dateStrToISTEnd,
  formatDateLabelIST,
  isFutureDateIST,
  monthBounds,
  todayIST,
  toISTDateString,
  weekdayIST,
} from "@/lib/attendance-time";
import { formatStudentCode, formatTimeRange } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import type { AttendanceEntryInput } from "@/lib/validations/attendance";
import { AttendanceAuditLog } from "@/models/AttendanceAuditLog";
import { AttendanceRecord, type ATTENDANCE_STATUSES } from "@/models/AttendanceRecord";
import { AttendanceSession, type AttendanceSessionDoc } from "@/models/AttendanceSession";
import { AttendanceSettings } from "@/models/AttendanceSettings";
import { BatchAssignment } from "@/models/BatchAssignment";
import { Faculty } from "@/models/Faculty";
import { InstituteHoliday } from "@/models/InstituteHoliday";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";
import type { AttendanceSessionDTO, AttendanceSettingsDTO, SessionUser } from "@/types";

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const DEFAULT_ATTENDANCE_SETTINGS: AttendanceSettingsDTO = {
  minimumAttendancePercentage: 75,
  facultyEditWindow: 24,
  allowAdminOverride: true,
  calculationPolicy:
    "Attendance Percentage = (Present Classes / Conducted Classes) × 100. Late and Approved Leave are tracked separately and do not count as Present. Cancelled classes, holidays, and unmarked sessions are excluded from conducted classes.",
  notificationSettings: {
    notifyStudentOnMark: true,
    notifyStudentOnCorrection: true,
    notifyLowAttendance: true,
    notifyAdminOnSubmit: true,
    notifyAdminOnCorrection: true,
  },
  reportSettings: {
    includeRemarksForStudents: true,
    showInstituteHeader: true,
  },
  timezone: "Asia/Kolkata",
};

export async function getAttendanceSettings(): Promise<AttendanceSettingsDTO> {
  const doc = await AttendanceSettings.findOne({ key: "attendance" }).lean();
  if (!doc) return DEFAULT_ATTENDANCE_SETTINGS;
  return serialize<AttendanceSettingsDTO>({
    ...DEFAULT_ATTENDANCE_SETTINGS,
    ...doc,
    notificationSettings: {
      ...DEFAULT_ATTENDANCE_SETTINGS.notificationSettings,
      ...(doc.notificationSettings ?? {}),
    },
    reportSettings: {
      ...DEFAULT_ATTENDANCE_SETTINGS.reportSettings,
      ...(doc.reportSettings ?? {}),
    },
  });
}

export async function getEligibleRosterForSession(batchId: string, sessionDate: string, existingSessionId?: string) {
  const endOfDay = dateStrToISTEnd(sessionDate);

  const [assignments, existingRecords] = await Promise.all([
    BatchAssignment.find({
      batchId,
      assignmentStatus: "active",
      joiningDate: { $lte: endOfDay },
    })
      .populate("studentId", "fullName email phone studentCode createdAt status")
      .sort({ assignedAt: 1 })
      .lean(),
    existingSessionId
      ? AttendanceRecord.find({ sessionId: existingSessionId })
          .populate("studentId", "fullName email phone studentCode createdAt status")
          .lean()
      : [],
  ]);

  const studentMap = new Map<
    string,
    {
      studentId: string;
      studentCode: string;
      fullName: string;
      email: string;
      phone: string;
      joiningDate: string;
      status: AttendanceStatus | null;
      remarks: string;
      recordId: string | null;
    }
  >();

  for (const a of assignments) {
    const stu = a.studentId as unknown as {
      _id: unknown;
      fullName: string;
      email: string;
      phone: string;
      studentCode?: string;
      createdAt?: Date;
      status?: string;
    } | null;
    if (!stu || stu.status === "inactive") continue;
    const sid = String(stu._id);
    studentMap.set(sid, {
      studentId: sid,
      studentCode: formatStudentCode({ _id: sid, studentCode: stu.studentCode, createdAt: stu.createdAt }),
      fullName: stu.fullName,
      email: stu.email,
      phone: stu.phone,
      joiningDate: toISTDateString(a.joiningDate),
      status: null,
      remarks: "",
      recordId: null,
    });
  }

  for (const rec of existingRecords) {
    const stu = rec.studentId as unknown as {
      _id: unknown;
      fullName: string;
      email: string;
      phone: string;
      studentCode?: string;
      createdAt?: Date;
    } | null;
    if (!stu) continue;
    const sid = String(stu._id);
    const existing = studentMap.get(sid);
    if (existing) {
      existing.status = rec.status;
      existing.remarks = rec.remarks ?? "";
      existing.recordId = String(rec._id);
    } else {
      studentMap.set(sid, {
        studentId: sid,
        studentCode: formatStudentCode({ _id: sid, studentCode: stu.studentCode, createdAt: stu.createdAt }),
        fullName: stu.fullName,
        email: stu.email,
        phone: stu.phone,
        joiningDate: sessionDate,
        status: rec.status,
        remarks: rec.remarks ?? "",
        recordId: String(rec._id),
      });
    }
  }

  return Array.from(studentMap.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function validateSessionRules(params: {
  batch: {
    _id: unknown;
    batchName: string;
    status: string;
    facultyId: unknown;
    daysOfWeek: string[];
  };
  sessionDate: string;
  actor: SessionUser;
  overrideSchedule?: boolean;
  overrideReason?: string;
}) {
  const { batch, sessionDate, actor, overrideSchedule, overrideReason } = params;

  if (actor.role === "faculty") {
    if (!actor.facultyId || String(batch.facultyId ?? "") !== actor.facultyId) {
      throw Errors.forbidden();
    }
  }

  if (isFutureDateIST(sessionDate)) {
    throw Errors.badRequest("Attendance cannot be recorded for a future date.");
  }

  const settings = await getAttendanceSettings();
  const canOverride = actor.role === "admin" && settings.allowAdminOverride && Boolean(overrideSchedule);

  if (batch.status !== "active" && !canOverride) {
    throw Errors.badRequest(`Batch "${batch.batchName}" is inactive.`);
  }

  const holiday = await InstituteHoliday.findOne({ date: sessionDate, isActive: true }).lean();
  if (holiday && !canOverride) {
    throw Errors.badRequest(`${formatDateLabelIST(sessionDate)} is marked as an institute holiday (${holiday.title}).`);
  }

  const day = weekdayIST(sessionDate);
  if (!batch.daysOfWeek.includes(day) && !canOverride) {
    throw Errors.badRequest(
      `${batch.batchName} is not scheduled on ${day}. Scheduled days: ${batch.daysOfWeek.join(", ")}.`,
    );
  }

  if (canOverride && !overrideReason?.trim()) {
    throw Errors.badRequest("Provide an override reason when bypassing batch schedule or holiday restrictions.");
  }

  return settings;
}

export async function summarizeSessionRecords(sessionId: string) {
  const recs = await AttendanceRecord.find({ sessionId }).select("status").lean();
  const summary = { total: recs.length, present: 0, absent: 0, late: 0, leave: 0 };
  for (const r of recs) {
    if (r.status === "Present") summary.present += 1;
    else if (r.status === "Absent") summary.absent += 1;
    else if (r.status === "Late") summary.late += 1;
    else if (r.status === "Leave") summary.leave += 1;
  }
  return summary;
}

export async function notifyAdminUsers(title: string, message: string, link = "/admin/attendance") {
  try {
    const admins = await User.find({ role: "admin", status: "active" }).select("_id").lean();
    if (!admins.length) return;
    await Notification.insertMany(
      admins.map((a) => ({
        userId: a._id,
        title: title.slice(0, 160),
        message: message.slice(0, 1000),
        type: "info",
        link,
      })),
    );
  } catch (err) {
    console.error("[attendance-notify-admin] failed:", (err as Error).message);
  }
}

export async function notifyFacultyUser(facultyId: unknown, title: string, message: string, link = "/faculty/batches") {
  try {
    if (!facultyId) return;
    const fac = await Faculty.findById(facultyId).select("userId").lean();
    if (!fac?.userId) return;
    await Notification.create({
      userId: fac.userId,
      title: title.slice(0, 160),
      message: message.slice(0, 1000),
      type: "info",
      link,
    });
  } catch (err) {
    console.error("[attendance-notify-faculty] failed:", (err as Error).message);
  }
}

async function checkAndNotifyLowAttendance(studentId: string, minPct: number) {
  const summary = await computeStudentAttendanceSummary(studentId);
  if (summary.conductedClasses > 0 && summary.attendancePercentage < minPct) {
    await Notification.create({
      userId: studentId,
      title: "Low Attendance Alert",
      message: `Your overall attendance is ${summary.attendancePercentage}%, which is below the institute's ${minPct}% target threshold.`,
      type: "warning",
      link: "/student/dashboard?tab=attendance",
    }).catch(() => {});
  }
}

export async function saveOrSubmitSessionRecords(params: {
  sessionId: string;
  entries: AttendanceEntryInput[];
  actor: SessionUser;
  submit: boolean;
  remarks?: string;
  changeReason?: string;
}) {
  const { sessionId, entries, actor, submit, remarks, changeReason } = params;

  const session = await AttendanceSession.findById(sessionId)
    .populate("batchId", "batchName batchCode facultyId classroom startTime endTime")
    .populate("courseId", "title code");
  if (!session) throw Errors.notFound("Attendance session");

  const batch = session.batchId as unknown as {
    _id: unknown;
    batchName: string;
    batchCode: string;
    facultyId: unknown;
    classroom: string;
    startTime: string;
    endTime: string;
  };
  const course = session.courseId as unknown as { title: string; code: string } | null;

  if (actor.role === "faculty") {
    if (!actor.facultyId || String(batch.facultyId ?? "") !== actor.facultyId) {
      throw Errors.forbidden();
    }
  }

  if (session.sessionStatus === "Cancelled") {
    throw Errors.badRequest("Attendance cannot be modified for a cancelled class session.");
  }
  if (session.sessionStatus === "Locked" && actor.role !== "admin") {
    throw Errors.forbidden();
  }
  if (session.sessionStatus === "Locked" && actor.role === "admin") {
    throw Errors.badRequest("Unlock this session before making attendance corrections.");
  }

  const settings = await getAttendanceSettings();

  if (actor.role === "faculty" && session.sessionStatus === "Submitted" && session.submittedAt) {
    const elapsedHours = (Date.now() - new Date(session.submittedAt).getTime()) / 3_600_000;
    if (elapsedHours > settings.facultyEditWindow) {
      throw Errors.forbidden();
    }
  }

  const roster = await getEligibleRosterForSession(String(batch._id), session.sessionDate, sessionId);
  const rosterIds = new Set(roster.map((r) => r.studentId));
  if (roster.length === 0) {
    throw Errors.badRequest("No eligible students are assigned to this batch for the selected date.");
  }

  // Deduplicate incoming entries and validate membership
  const entryMap = new Map<string, AttendanceEntryInput>();
  for (const e of entries) {
    if (!rosterIds.has(e.studentId)) {
      throw Errors.badRequest("Roster mismatch: one or more students are not eligible for this session.");
    }
    entryMap.set(e.studentId, e);
  }

  if (submit) {
    for (const sid of rosterIds) {
      if (!entryMap.has(sid)) {
        throw Errors.badRequest("Every eligible student must have an attendance status selected before saving.");
      }
    }
  }

  const wasSubmitted = session.sessionStatus === "Submitted";
  const existingRecs = await AttendanceRecord.find({ sessionId }).lean();
  const existingMap = new Map(existingRecs.map((r) => [String(r.studentId), r]));

  const auditLogs: {
    attendanceRecordId: unknown;
    sessionId: unknown;
    studentId: string;
    previousStatus: string;
    newStatus: string;
    previousRemarks: string;
    newRemarks: string;
    changedBy: string;
    changeReason: string;
  }[] = [];

  const markedStudents: { studentId: string; status: AttendanceStatus; isCorrection: boolean }[] = [];

  for (const entry of entryMap.values()) {
    const prev = existingMap.get(entry.studentId);
    if (!prev) {
      const created = await AttendanceRecord.create({
        sessionId: session._id,
        batchId: String(batch._id),
        studentId: entry.studentId,
        status: entry.status,
        remarks: entry.remarks ?? "",
        markedBy: actor.id,
      });
      markedStudents.push({ studentId: entry.studentId, status: entry.status, isCorrection: false });
      if (wasSubmitted) {
        auditLogs.push({
          attendanceRecordId: created._id,
          sessionId: session._id,
          studentId: entry.studentId,
          previousStatus: "Unmarked",
          newStatus: entry.status,
          previousRemarks: "",
          newRemarks: entry.remarks ?? "",
          changedBy: actor.id,
          changeReason: changeReason || "Added record during session edit",
        });
      }
    } else if (prev.status !== entry.status || (prev.remarks ?? "") !== (entry.remarks ?? "")) {
      await AttendanceRecord.updateOne(
        { _id: prev._id },
        {
          $set: {
            status: entry.status,
            remarks: entry.remarks ?? "",
            markedBy: actor.id,
          },
        },
      );
      auditLogs.push({
        attendanceRecordId: prev._id,
        sessionId: session._id,
        studentId: entry.studentId,
        previousStatus: prev.status,
        newStatus: entry.status,
        previousRemarks: prev.remarks ?? "",
        newRemarks: entry.remarks ?? "",
        changedBy: actor.id,
        changeReason: changeReason || (wasSubmitted ? "Attendance correction" : "Updated draft"),
      });
      markedStudents.push({ studentId: entry.studentId, status: entry.status, isCorrection: wasSubmitted });
    }
  }

  if (auditLogs.length > 0) {
    await AttendanceAuditLog.insertMany(auditLogs);
  }

  if (remarks !== undefined) session.remarks = remarks;
  if (submit && session.sessionStatus === "Draft") {
    session.sessionStatus = "Submitted";
    session.submittedBy = actor.id as unknown as typeof session.submittedBy;
    session.submittedAt = new Date();
  }
  await session.save();

  // Trigger notifications
  const dateLabel = formatDateLabelIST(session.sessionDate);
  const timeRange = formatTimeRange(session.startTime, session.endTime);

  for (const item of markedStudents) {
    if (!item.isCorrection && submit && settings.notificationSettings.notifyStudentOnMark) {
      await Notification.create({
        userId: item.studentId,
        title: `Attendance Marked: ${course?.code ?? batch.batchCode}`,
        message: `You were marked "${item.status}" for ${batch.batchName} on ${dateLabel} (${timeRange}).`,
        type: item.status === "Absent" ? "warning" : "info",
        link: "/student/dashboard?tab=attendance",
      }).catch(() => {});
    } else if (item.isCorrection && settings.notificationSettings.notifyStudentOnCorrection) {
      await Notification.create({
        userId: item.studentId,
        title: `Attendance Corrected: ${course?.code ?? batch.batchCode}`,
        message: `Your attendance for ${batch.batchName} on ${dateLabel} was updated to "${item.status}".${changeReason ? ` Reason: ${changeReason}` : ""}`,
        type: "info",
        link: "/student/dashboard?tab=attendance",
      }).catch(() => {});
    }

    if (submit && settings.notificationSettings.notifyLowAttendance) {
      await checkAndNotifyLowAttendance(item.studentId, settings.minimumAttendancePercentage);
    }
  }

  if (actor.role === "faculty") {
    if (submit && !wasSubmitted && settings.notificationSettings.notifyAdminOnSubmit) {
      await notifyAdminUsers(
        `Attendance Submitted: ${batch.batchCode}`,
        `${actor.fullName} submitted attendance for ${batch.batchName} on ${dateLabel}.`,
        "/admin/attendance/batches",
      );
    } else if (wasSubmitted && auditLogs.length > 0 && settings.notificationSettings.notifyAdminOnCorrection) {
      await notifyAdminUsers(
        `Attendance Edited by Faculty: ${batch.batchCode}`,
        `${actor.fullName} updated ${auditLogs.length} record(s) for ${batch.batchName} on ${dateLabel}. Reason: ${changeReason || "Updated"}`,
        "/admin/attendance/batches",
      );
    }
  }

  const summary = await summarizeSessionRecords(sessionId);
  return {
    session: serialize<AttendanceSessionDTO>(session.toObject()),
    summary,
    auditCount: auditLogs.length,
  };
}

/**
 * Counts how many scheduled class dates occurred between `fromDate` and `toDate`
 * (inclusive) for a batch, excluding active InstituteHolidays and cancelled sessions.
 */
export async function countScheduledClassesInRange(params: {
  daysOfWeek: string[];
  fromDate: string;
  toDate: string;
  holidaySet: Set<string>;
  cancelledDateSet: Set<string>;
}) {
  const { daysOfWeek, fromDate, toDate, holidaySet, cancelledDateSet } = params;
  if (fromDate > toDate) return 0;
  const daySet = new Set(daysOfWeek);
  let count = 0;
  const cursor = new Date(`${fromDate}T12:00:00+05:30`);
  const end = new Date(`${toDate}T12:00:00+05:30`);
  while (cursor <= end) {
    const ds = toISTDateString(cursor);
    const wd = weekdayIST(ds);
    if (daySet.has(wd) && !holidaySet.has(ds) && !cancelledDateSet.has(ds)) {
      count += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

export async function computeStudentAttendanceSummary(studentId: string) {
  const [records, assignments, holidays, settings] = await Promise.all([
    AttendanceRecord.find({ studentId })
      .populate({
        path: "sessionId",
        select: "sessionDate startTime endTime sessionStatus batchId courseId facultyId",
        populate: [
          { path: "batchId", select: "batchName batchCode classroom" },
          { path: "courseId", select: "title code" },
          { path: "facultyId", select: "name designation" },
        ],
      })
      .sort({ markedAt: -1 })
      .lean(),
    BatchAssignment.find({ studentId, assignmentStatus: { $in: ["active", "suspended", "completed"] } })
      .populate("batchId", "batchName batchCode daysOfWeek startTime endTime classroom facultyId status")
      .populate("courseId", "title code")
      .lean(),
    InstituteHoliday.find({ isActive: true }).select("date title").lean(),
    getAttendanceSettings(),
  ]);

  const holidaySet = new Set(holidays.map((h) => h.date));
  let present = 0;
  let absent = 0;
  let late = 0;
  let leave = 0;
  let conductedClasses = 0;

  const validRecords: {
    _id: string;
    sessionId: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    sessionStatus: string;
    batchId: string;
    batchName: string;
    batchCode: string;
    classroom: string;
    courseTitle: string;
    courseCode: string;
    facultyName: string;
    status: AttendanceStatus;
    remarks: string;
    markedAt: string;
  }[] = [];

  for (const rec of records) {
    const sess = rec.sessionId as unknown as (AttendanceSessionDoc & {
      _id: unknown;
      batchId: { _id: unknown; batchName: string; batchCode: string; classroom: string } | null;
      courseId: { title: string; code: string } | null;
      facultyId: { name: string } | null;
    }) | null;
    if (!sess) continue;
    // Exclude Draft, Cancelled, and holiday sessions from conducted classes
    if (sess.sessionStatus !== "Submitted" && sess.sessionStatus !== "Locked") continue;
    if (holidaySet.has(sess.sessionDate)) continue;

    conductedClasses += 1;
    if (rec.status === "Present") present += 1;
    else if (rec.status === "Absent") absent += 1;
    else if (rec.status === "Late") late += 1;
    else if (rec.status === "Leave") leave += 1;

    validRecords.push({
      _id: String(rec._id),
      sessionId: String(sess._id),
      sessionDate: sess.sessionDate,
      startTime: sess.startTime,
      endTime: sess.endTime,
      sessionStatus: sess.sessionStatus,
      batchId: sess.batchId ? String(sess.batchId._id) : String(rec.batchId),
      batchName: sess.batchId?.batchName ?? "Batch",
      batchCode: sess.batchId?.batchCode ?? "",
      classroom: sess.batchId?.classroom ?? "",
      courseTitle: sess.courseId?.title ?? "Course",
      courseCode: sess.courseId?.code ?? "",
      facultyName: sess.facultyId?.name ?? "Institute Faculty",
      status: rec.status,
      remarks: settings.reportSettings.includeRemarksForStudents ? rec.remarks ?? "" : "",
      markedAt: new Date(rec.markedAt).toISOString(),
    });
  }

  validRecords.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.startTime.localeCompare(a.startTime));

  // Total scheduled classes up to today across student's assigned batches since joiningDate
  const today = todayIST();
  let totalScheduled = 0;
  const activeBatchIds = assignments.filter((a) => a.batchId).map((a) => String((a.batchId as unknown as { _id: unknown })._id));
  const cancelledSessions = activeBatchIds.length
    ? await AttendanceSession.find({ batchId: { $in: activeBatchIds }, sessionStatus: "Cancelled" })
        .select("batchId sessionDate")
        .lean()
    : [];

  for (const a of assignments) {
    const b = a.batchId as unknown as { _id: unknown; daysOfWeek: string[] } | null;
    if (!b) continue;
    const fromDate = toISTDateString(a.joiningDate);
    const endCap = a.assignmentStatus === "active" ? today : toISTDateString(a.updatedAt);
    const cancelledSet = new Set(
      cancelledSessions.filter((cs) => String(cs.batchId) === String(b._id)).map((cs) => cs.sessionDate),
    );
    totalScheduled += await countScheduledClassesInRange({
      daysOfWeek: b.daysOfWeek ?? [],
      fromDate,
      toDate: endCap,
      holidaySet,
      cancelledDateSet: cancelledSet,
    });
  }

  const attendancePercentage = calculateAttendancePercentage(present, conductedClasses);
  const belowThreshold = conductedClasses > 0 && attendancePercentage < settings.minimumAttendancePercentage;

  return {
    totalScheduledClasses: Math.max(totalScheduled, conductedClasses),
    conductedClasses,
    presentClasses: present,
    absentClasses: absent,
    lateClasses: late,
    leaveClasses: leave,
    attendancePercentage,
    minimumThreshold: settings.minimumAttendancePercentage,
    belowThreshold,
    calculationPolicy: settings.calculationPolicy,
    records: validRecords,
    assignments: serialize<
      {
        courseId?: { _id: string; title: string; code: string } | null;
        batchId?: { _id: string; batchName: string; batchCode: string } | null;
        assignmentStatus: string;
      }[]
    >(assignments),
  };
}

export async function computeStudentCalendar(studentId: string, monthStr: string) {
  const { start, end, daysInMonth, year, month } = monthBounds(monthStr);
  const today = todayIST();

  const [summary, holidays, activeAssignments] = await Promise.all([
    computeStudentAttendanceSummary(studentId),
    InstituteHoliday.find({ date: { $gte: start, $lte: end }, isActive: true }).lean(),
    BatchAssignment.find({ studentId, assignmentStatus: "active" })
      .populate("batchId", "batchName batchCode startTime endTime daysOfWeek classroom")
      .populate("courseId", "title code")
      .lean(),
  ]);

  const holidayMap = new Map(holidays.map((h) => [h.date, h.title]));
  const recordsByDate = new Map<string, typeof summary.records>();
  for (const r of summary.records) {
    if (r.sessionDate >= start && r.sessionDate <= end) {
      const list = recordsByDate.get(r.sessionDate) ?? [];
      list.push(r);
      recordsByDate.set(r.sessionDate, list);
    }
  }

  const days = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const wd = weekdayIST(dateStr);
    const dayRecs = recordsByDate.get(dateStr) ?? [];
    const holidayTitle = holidayMap.get(dateStr) ?? null;

    const scheduledBatches = activeAssignments
      .filter((a) => {
        const b = a.batchId as unknown as { daysOfWeek?: string[] } | null;
        const joinStr = toISTDateString(a.joiningDate);
        return b?.daysOfWeek?.includes(wd) && joinStr <= dateStr;
      })
      .map((a) => {
        const b = a.batchId as unknown as { batchName: string; startTime: string; endTime: string };
        const c = a.courseId as unknown as { title: string; code: string } | null;
        return {
          batchName: b.batchName,
          courseName: c?.title ?? "Course",
          timing: formatTimeRange(b.startTime, b.endTime),
        };
      });

    let indicator: "Present" | "Absent" | "Late" | "Leave" | "Holiday" | "Unmarked" | "NoClass" = "NoClass";
    if (dayRecs.length > 0) {
      // Priority if multiple batches on same day: Absent > Late > Leave > Present
      const statuses = new Set(dayRecs.map((r) => r.status));
      if (statuses.has("Absent")) indicator = "Absent";
      else if (statuses.has("Late")) indicator = "Late";
      else if (statuses.has("Leave")) indicator = "Leave";
      else indicator = "Present";
    } else if (holidayTitle) {
      indicator = "Holiday";
    } else if (scheduledBatches.length > 0) {
      indicator = dateStr <= today ? "Unmarked" : "NoClass";
    }

    days.push({
      date: dateStr,
      dayNumber: d,
      weekday: wd,
      indicator,
      holidayTitle,
      records: dayRecs,
      scheduledBatches,
    });
  }

  return {
    month: `${year}-${String(month).padStart(2, "0")}`,
    year,
    monthNumber: month,
    days,
  };
}
