import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { isValidObjectId, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import {
  calculateAttendancePercentage,
  formatDateLabelIST,
  monthBounds,
  todayIST,
} from "@/lib/attendance-time";
import { formatStudentCode, formatTimeRange } from "@/lib/batch-time";
import { buildAttendanceCSV, buildAttendanceExcel, buildAttendancePDF } from "@/lib/export-reports";
import { AttendanceRecord } from "@/models/AttendanceRecord";
import { AttendanceSession } from "@/models/AttendanceSession";
import { User } from "@/models/User";
import { computeStudentAttendanceSummary, getAttendanceSettings } from "@/services/attendance";

type ReportType =
  | "daily"
  | "batch"
  | "course"
  | "faculty"
  | "student"
  | "monthly"
  | "absent"
  | "below-threshold";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const type = (sp.get("type") || "daily") as ReportType;
  const format = sp.get("format") || "json";
  const date = sp.get("date") || todayIST();
  const month = sp.get("month") || todayIST().slice(0, 7);
  const fromParam = sp.get("from") || "";
  const toParam = sp.get("to") || "";
  const batchId = sp.get("batchId") || "";
  const courseId = sp.get("courseId") || "";
  const facultyId = sp.get("facultyId") || "";
  const studentId = sp.get("studentId") || "";

  const settings = await getAttendanceSettings();

  let title = "Attendance Report";
  let subtitle = "";
  const metaLines: string[] = [];
  let headers: string[] = [];
  let rows: (string | number)[][] = [];

  if (type === "student" && isValidObjectId(studentId)) {
    const stu = await User.findOne({ _id: studentId, role: "student" })
      .select("fullName email phone studentCode createdAt")
      .lean();
    const summary = await computeStudentAttendanceSummary(studentId);
    const filtered = summary.records.filter((r) => {
      if (fromParam && r.sessionDate < fromParam) return false;
      if (toParam && r.sessionDate > toParam) return false;
      if (batchId && r.batchId !== batchId) return false;
      return true;
    });
    title = "Individual Student Attendance Report";
    subtitle = `${stu?.fullName ?? "Student"} (${stu ? formatStudentCode({ _id: String(stu._id), studentCode: stu.studentCode, createdAt: stu.createdAt }) : ""})`;
    metaLines.push(
      `Conducted: ${summary.conductedClasses} · Present: ${summary.presentClasses} · Absent: ${summary.absentClasses} · Late: ${summary.lateClasses} · Leave: ${summary.leaveClasses}`,
      `Attendance Percentage: ${summary.attendancePercentage}%`,
    );
    headers = ["Date", "Course", "Batch", "Timing", "Faculty", "Status", "Remarks"];
    rows = filtered.map((r) => [
      formatDateLabelIST(r.sessionDate),
      r.courseCode || r.courseTitle,
      r.batchName,
      formatTimeRange(r.startTime, r.endTime),
      r.facultyName,
      r.status,
      r.remarks,
    ]);
  } else if (type === "below-threshold") {
    const students = await User.find({ role: "student", status: "active" })
      .select("fullName phone email studentCode createdAt")
      .lean();
    title = `Students Below ${settings.minimumAttendancePercentage}% Attendance`;
    subtitle = `Minimum Threshold: ${settings.minimumAttendancePercentage}%`;
    headers = ["Student ID", "Student Name", "Mobile", "Conducted", "Present", "Absent", "Late", "Leave", "Percentage"];
    for (const stu of students) {
      const s = await computeStudentAttendanceSummary(String(stu._id));
      if (s.conductedClasses > 0 && s.attendancePercentage < settings.minimumAttendancePercentage) {
        rows.push([
          formatStudentCode({ _id: String(stu._id), studentCode: stu.studentCode, createdAt: stu.createdAt }),
          stu.fullName,
          stu.phone ?? "",
          s.conductedClasses,
          s.presentClasses,
          s.absentClasses,
          s.lateClasses,
          s.leaveClasses,
          `${s.attendancePercentage}%`,
        ]);
      }
    }
    metaLines.push(`Total Students Below Threshold: ${rows.length}`);
  } else {
    // Session-based reports: daily, batch, course, faculty, monthly, absent
    const sessionFilter: Record<string, unknown> = {
      sessionStatus: { $in: ["Submitted", "Locked"] },
    };
    if (type === "daily") {
      sessionFilter.sessionDate = date;
      title = `Daily Attendance Report (${formatDateLabelIST(date)})`;
    } else if (type === "monthly") {
      const b = monthBounds(month);
      sessionFilter.sessionDate = { $gte: b.start, $lte: b.end };
      title = `Monthly Attendance Report (${month})`;
    } else {
      if (fromParam || toParam) {
        sessionFilter.sessionDate = {
          ...(fromParam ? { $gte: fromParam } : {}),
          ...(toParam ? { $lte: toParam } : {}),
        };
      }
      title =
        type === "batch"
          ? "Batch-Wise Attendance Report"
          : type === "course"
            ? "Course-Wise Attendance Report"
            : type === "faculty"
              ? "Faculty-Wise Attendance Report"
              : "Absent Student Report";
    }

    if (batchId && isValidObjectId(batchId)) sessionFilter.batchId = batchId;
    if (courseId && isValidObjectId(courseId)) sessionFilter.courseId = courseId;
    if (facultyId && isValidObjectId(facultyId)) sessionFilter.facultyId = facultyId;

    const sessions = await AttendanceSession.find(sessionFilter)
      .populate("batchId", "batchName batchCode classroom")
      .populate("courseId", "title code")
      .populate("facultyId", "name")
      .sort({ sessionDate: -1, startTime: 1 })
      .lean();

    const sessIds = sessions.map((s) => s._id);
    const recFilter: Record<string, unknown> = { sessionId: { $in: sessIds } };
    if (type === "absent") recFilter.status = "Absent";

    const records = sessIds.length
      ? await AttendanceRecord.find(recFilter)
          .populate("studentId", "fullName phone studentCode createdAt")
          .lean()
      : [];

    if (type === "absent") {
      const sessMap = new Map(sessions.map((s) => [String(s._id), s]));
      headers = ["Date", "Student ID", "Student Name", "Mobile", "Course", "Batch", "Timing", "Remarks"];
      rows = records.map((r) => {
        const s = sessMap.get(String(r.sessionId));
        const stu = r.studentId as unknown as {
          _id: unknown;
          fullName: string;
          phone: string;
          studentCode?: string;
          createdAt?: Date;
        } | null;
        const b = s?.batchId as unknown as { batchName: string } | null;
        const c = s?.courseId as unknown as { code: string } | null;
        return [
          s ? formatDateLabelIST(s.sessionDate) : "",
          stu ? formatStudentCode({ _id: String(stu._id), studentCode: stu.studentCode, createdAt: stu.createdAt }) : "",
          stu?.fullName ?? "",
          stu?.phone ?? "",
          c?.code ?? "",
          b?.batchName ?? "",
          s ? formatTimeRange(s.startTime, s.endTime) : "",
          r.remarks ?? "",
        ];
      });
      metaLines.push(`Total Absent Entries: ${rows.length}`);
    } else {
      // Session-summary rows
      headers = ["Date", "Course", "Batch", "Faculty", "Timing", "Total", "Present", "Absent", "Late", "Leave", "Attendance %"];
      rows = sessions.map((s) => {
        const recs = records.filter((r) => String(r.sessionId) === String(s._id));
        const p = recs.filter((r) => r.status === "Present").length;
        const ab = recs.filter((r) => r.status === "Absent").length;
        const lt = recs.filter((r) => r.status === "Late").length;
        const lv = recs.filter((r) => r.status === "Leave").length;
        const b = s.batchId as unknown as { batchName: string } | null;
        const c = s.courseId as unknown as { code: string } | null;
        const f = s.facultyId as unknown as { name: string } | null;
        return [
          formatDateLabelIST(s.sessionDate),
          c?.code ?? "",
          b?.batchName ?? "",
          f?.name ?? "Not Assigned",
          formatTimeRange(s.startTime, s.endTime),
          recs.length,
          p,
          ab,
          lt,
          lv,
          `${calculateAttendancePercentage(p, recs.length)}%`,
        ];
      });
      metaLines.push(`Total Sessions: ${rows.length}`);
    }
  }

  if (format === "csv") {
    const csv = buildAttendanceCSV(headers, rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="attendance-${type}-report.csv"`,
      },
    });
  }

  if (format === "xlsx") {
    const buf = buildAttendanceExcel(title, headers, rows);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="attendance-${type}-report.xlsx"`,
      },
    });
  }

  if (format === "pdf") {
    const pdf = buildAttendancePDF({
      title,
      subtitle,
      metaLines,
      headers,
      rows,
    });
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="attendance-${type}-report.pdf"`,
      },
    });
  }

  return ok({
    type,
    title,
    subtitle,
    metaLines,
    headers,
    rows,
  });
});
