import "server-only";
import { connectDB } from "@/lib/db";
import { calculateAttendancePercentage, todayIST, weekdayIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { AttendanceAuditLog } from "@/models/AttendanceAuditLog";
import { AttendanceRecord } from "@/models/AttendanceRecord";
import { AttendanceSession } from "@/models/AttendanceSession";
import { Batch } from "@/models/Batch";
import { InstituteHoliday } from "@/models/InstituteHoliday";
import { User } from "@/models/User";
import { summarizeSessionRecords } from "./attendance";

export async function getAdminAttendanceOverviewData() {
  await connectDB();
  const today = todayIST();
  const todayWd = weekdayIST(today);

  const [
    totalActiveStudents,
    activeBatches,
    todayHoliday,
    todaySessions,
    allConductedSessions,
    recentLogs,
  ] = await Promise.all([
    User.countDocuments({ role: "student", status: "active" }),
    Batch.find({ status: "active" })
      .populate("courseId", "title code")
      .populate("facultyId", "name designation")
      .sort({ startTime: 1 })
      .lean(),
    InstituteHoliday.findOne({ date: today, isActive: true }).lean(),
    AttendanceSession.find({ sessionDate: today }).lean(),
    AttendanceSession.find({ sessionStatus: { $in: ["Submitted", "Locked"] } })
      .select("_id batchId sessionDate")
      .lean(),
    AttendanceAuditLog.find()
      .populate("studentId", "fullName studentCode")
      .populate("changedBy", "fullName role")
      .sort({ changedAt: -1 })
      .limit(10)
      .lean(),
  ]);

  const todaySessionMap = new Map(todaySessions.map((s) => [String(s.batchId), s]));
  const scheduledTodayBatches = activeBatches.filter((b) => b.daysOfWeek.includes(todayWd));

  const todaySessionIds = todaySessions
    .filter((s) => s.sessionStatus === "Submitted" || s.sessionStatus === "Locked")
    .map((s) => s._id);

  const todayRecords = todaySessionIds.length
    ? await AttendanceRecord.find({ sessionId: { $in: todaySessionIds } }).select("status").lean()
    : [];

  const presentToday = todayRecords.filter((r) => r.status === "Present").length;
  const absentToday = todayRecords.filter((r) => r.status === "Absent").length;
  const lateToday = todayRecords.filter((r) => r.status === "Late").length;
  const leaveToday = todayRecords.filter((r) => r.status === "Leave").length;

  const allConductedIds = allConductedSessions.map((s) => s._id);
  const allConductedRecords = allConductedIds.length
    ? await AttendanceRecord.find({ sessionId: { $in: allConductedIds } }).select("batchId status sessionId").lean()
    : [];

  const totalPresentAll = allConductedRecords.filter((r) => r.status === "Present").length;
  const overallPercentage = calculateAttendancePercentage(totalPresentAll, allConductedRecords.length);

  // Today's batch overview table
  const todayOverview = await Promise.all(
    activeBatches.map(async (b) => {
      const sess = todaySessionMap.get(String(b._id));
      const c = b.courseId as unknown as { title: string; code: string } | null;
      const f = b.facultyId as unknown as { name: string } | null;
      const summary = sess ? await summarizeSessionRecords(String(sess._id)) : null;

      let attendanceState = "Off-Day";
      if (sess) {
        attendanceState =
          sess.sessionStatus === "Submitted"
            ? "Completed"
            : sess.sessionStatus === "Locked"
              ? "Locked"
              : sess.sessionStatus === "Cancelled"
                ? "Cancelled"
                : "Draft";
      } else if (todayHoliday) {
        attendanceState = "Holiday";
      } else if (b.daysOfWeek.includes(todayWd)) {
        attendanceState = "Pending";
      }

      return {
        batchId: String(b._id),
        sessionId: sess ? String(sess._id) : null,
        batchName: b.batchName,
        batchCode: b.batchCode,
        courseCode: c?.code ?? "",
        facultyName: f?.name ?? "Not Assigned",
        timing: formatTimeRange(b.startTime, b.endTime),
        totalStudents: b.assignedCount,
        attendanceState,
        summary,
      };
    }),
  );

  // Batch-wise attendance percentage chart
  const batchChart = activeBatches.slice(0, 12).map((b) => {
    const recs = allConductedRecords.filter((r) => String(r.batchId) === String(b._id));
    const pres = recs.filter((r) => r.status === "Present").length;
    return {
      batch: b.batchCode,
      percentage: calculateAttendancePercentage(pres, recs.length),
      present: pres,
      conducted: recs.length,
    };
  });

  // Monthly attendance trends (last 6 months)
  const sessDateMap = new Map(allConductedSessions.map((s) => [String(s._id), s.sessionDate]));
  const now = new Date();
  const monthlyTrend: { month: string; percentage: number; present: number; total: number }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    const monthRecs = allConductedRecords.filter((r) => {
      const sd = sessDateMap.get(String(r.sessionId));
      return sd && sd.startsWith(key);
    });
    const pres = monthRecs.filter((r) => r.status === "Present").length;
    monthlyTrend.push({
      month: label,
      percentage: calculateAttendancePercentage(pres, monthRecs.length),
      present: pres,
      total: monthRecs.length,
    });
  }

  return serialize<{
    today: string;
    holiday: { _id: string; title: string; date: string; description?: string } | null;
    counts: {
      totalActiveStudents: number;
      totalActiveBatches: number;
      todaysClasses: number;
      presentToday: number;
      absentToday: number;
      lateToday: number;
      leaveToday: number;
      overallPercentage: number;
    };
    todayOverview: {
      batchId: string;
      sessionId: string | null;
      batchName: string;
      batchCode: string;
      courseCode: string;
      facultyName: string;
      timing: string;
      totalStudents: number;
      attendanceState: string;
      summary: { total: number; present: number; absent: number; late: number; leave: number } | null;
    }[];
    batchChart: { batch: string; percentage: number; present: number; conducted: number }[];
    monthlyTrend: { month: string; percentage: number; present: number; total: number }[];
    recentLogs: {
      _id: string;
      studentId: { _id: string; fullName: string; studentCode?: string } | null;
      previousStatus: string;
      newStatus: string;
      changeReason: string;
      changedBy: { _id: string; fullName: string; role?: string } | null;
      changedAt: string;
    }[];
  }>({
    today,
    holiday: todayHoliday as unknown as { _id: string; title: string; date: string; description?: string } | null,
    counts: {
      totalActiveStudents,
      totalActiveBatches: activeBatches.length,
      todaysClasses: todayHoliday ? 0 : scheduledTodayBatches.length,
      presentToday,
      absentToday,
      lateToday,
      leaveToday,
      overallPercentage,
    },
    todayOverview,
    batchChart,
    monthlyTrend,
    recentLogs: recentLogs as unknown as {
      _id: string;
      studentId: { _id: string; fullName: string; studentCode?: string } | null;
      previousStatus: string;
      newStatus: string;
      changeReason: string;
      changedBy: { _id: string; fullName: string; role?: string } | null;
      changedAt: string;
    }[],
  });
}
