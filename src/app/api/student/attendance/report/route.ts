import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { requireStudent } from "@/lib/auth/session";
import { formatStudentCode, formatTimeRange } from "@/lib/batch-time";
import { buildAttendanceCSV, buildAttendanceExcel, buildAttendancePDF } from "@/lib/export-reports";
import { route } from "@/lib/api";
import { User } from "@/models/User";
import { computeStudentAttendanceSummary } from "@/services/attendance";

export const GET = route(async (req) => {
  const studentSession = await requireStudent();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") || "pdf";
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const month = sp.get("month") || "";

  const [stuDoc, summary] = await Promise.all([
    User.findById(studentSession.id).select("fullName studentCode createdAt").lean(),
    computeStudentAttendanceSummary(studentSession.id),
  ]);

  const studentCode = stuDoc
    ? formatStudentCode({ _id: String(stuDoc._id), studentCode: stuDoc.studentCode, createdAt: stuDoc.createdAt })
    : "";

  const filtered = summary.records.filter((r) => {
    if (from && r.sessionDate < from) return false;
    if (to && r.sessionDate > to) return false;
    if (month && !r.sessionDate.startsWith(month)) return false;
    return true;
  });

  const coursesList = Array.from(
    new Set(summary.assignments.map((a) => a.courseId?.title || a.courseId?.code).filter(Boolean)),
  ).join(", ") || "N/A";

  const batchesList = Array.from(
    new Set(summary.assignments.map((a) => a.batchId?.batchName).filter(Boolean)),
  ).join(", ") || "N/A";

  const headers = ["Date", "Course", "Batch", "Class Time", "Faculty", "Status", "Remarks"];
  const rows = filtered.map((r) => [
    formatDateLabelIST(r.sessionDate),
    r.courseCode || r.courseTitle,
    r.batchName,
    formatTimeRange(r.startTime, r.endTime),
    r.facultyName,
    r.status,
    r.remarks,
  ]);

  if (format === "csv") {
    const csv = buildAttendanceCSV(headers, rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="my-attendance-report.csv"',
      },
    });
  }

  if (format === "xlsx") {
    const buf = buildAttendanceExcel("My Attendance", headers, rows);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="my-attendance-report.xlsx"',
      },
    });
  }

  const period = month ? `Month: ${month}` : from || to ? `${from || "Start"} to ${to || "Today"}` : "All Conducted Sessions";
  const pdf = buildAttendancePDF({
    title: "Student Attendance Report",
    subtitle: `Student: ${stuDoc?.fullName ?? studentSession.fullName} (${studentCode})`,
    metaLines: [
      `Course(s): ${coursesList}`,
      `Batch(es): ${batchesList}`,
      `Reporting Period: ${period}`,
    ],
    summaryLine: `Conducted: ${summary.conductedClasses} | Present: ${summary.presentClasses} | Absent: ${summary.absentClasses} | Late: ${summary.lateClasses} | Leave: ${summary.leaveClasses} | Attendance: ${summary.attendancePercentage}%`,
    headers,
    rows,
  });

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="my-attendance-report.pdf"',
    },
  });
});
