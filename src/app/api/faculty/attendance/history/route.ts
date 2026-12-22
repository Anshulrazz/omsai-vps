import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getPagination, ok, pageMeta, route } from "@/lib/api";
import { calculateAttendancePercentage, formatDateLabelIST } from "@/lib/attendance-time";
import { requireFaculty } from "@/lib/auth/session";
import { formatStudentCode, formatTimeRange } from "@/lib/batch-time";
import { buildAttendanceCSV, buildAttendanceExcel, buildAttendancePDF } from "@/lib/export-reports";
import { serialize } from "@/lib/utils";
import { AttendanceRecord } from "@/models/AttendanceRecord";
import { AttendanceSession } from "@/models/AttendanceSession";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") || "json";

  const myBatches = await Batch.find({ facultyId: facultyUser.facultyId })
    .populate("courseId", "title code")
    .lean();
  const myBatchIds = myBatches.map((b) => b._id);

  const batchId = sp.get("batchId");
  if (batchId) {
    assertObjectId(batchId, "Batch");
    if (!myBatchIds.some((id) => String(id) === batchId)) throw Errors.forbidden();
  }

  const targetBatchIds = batchId ? [batchId] : myBatchIds;
  const sessionFilter: Record<string, unknown> = { batchId: { $in: targetBatchIds } };
  const from = sp.get("from");
  const to = sp.get("to");
  if (from || to) {
    sessionFilter.sessionDate = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  }

  const sessions = await AttendanceSession.find(sessionFilter)
    .populate("batchId", "batchName batchCode startTime endTime classroom")
    .populate("courseId", "title code")
    .sort({ sessionDate: -1, startTime: 1 })
    .lean();

  const sessionIds = sessions.map((s) => s._id);
  const allRecords = sessionIds.length
    ? await AttendanceRecord.find({ sessionId: { $in: sessionIds } })
        .populate("studentId", "fullName phone studentCode createdAt")
        .lean()
    : [];

  // Export reports (CSV / Excel / PDF) for faculty's assigned batch(es)
  if (format === "csv" || format === "xlsx" || format === "pdf") {
    const sessMap = new Map(sessions.map((s) => [String(s._id), s]));
    const headers = ["Date", "Course", "Batch", "Timing", "Student ID", "Student Name", "Status", "Remarks"];
    const rows = allRecords.map((r) => {
      const s = sessMap.get(String(r.sessionId));
      const stu = r.studentId as unknown as { _id: unknown; fullName: string; studentCode?: string; createdAt?: Date } | null;
      const b = s?.batchId as unknown as { batchName: string; startTime: string; endTime: string } | null;
      const c = s?.courseId as unknown as { code: string } | null;
      return [
        s ? formatDateLabelIST(s.sessionDate) : "",
        c?.code ?? "",
        b?.batchName ?? "",
        s ? formatTimeRange(s.startTime, s.endTime) : "",
        stu ? formatStudentCode({ _id: String(stu._id), studentCode: stu.studentCode, createdAt: stu.createdAt }) : "",
        stu?.fullName ?? "",
        r.status,
        r.remarks ?? "",
      ];
    });

    if (format === "csv") {
      const csv = buildAttendanceCSV(headers, rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="faculty-attendance-report.csv"',
        },
      });
    }
    if (format === "xlsx") {
      const buf = buildAttendanceExcel("Faculty Attendance", headers, rows);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="faculty-attendance-report.xlsx"',
        },
      });
    }
    const pdf = buildAttendancePDF({
      title: "Faculty Batch Attendance Report",
      subtitle: `Faculty: ${facultyUser.fullName}`,
      metaLines: [
        `Period: ${from || "Start"} to ${to || "Today"}`,
        `Total Sessions: ${sessions.length} · Total Records: ${rows.length}`,
      ],
      headers,
      rows,
    });
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="faculty-attendance-report.pdf"',
      },
    });
  }

  // Per-student attendance percentages for assigned batches
  const assignments = await BatchAssignment.find({
    batchId: { $in: targetBatchIds },
    assignmentStatus: { $in: ["active", "suspended"] },
  })
    .populate("studentId", "fullName phone email studentCode createdAt")
    .populate("batchId", "batchName batchCode")
    .populate("courseId", "title code")
    .lean();

  const conductedSessionIds = new Set(
    sessions.filter((s) => s.sessionStatus === "Submitted" || s.sessionStatus === "Locked").map((s) => String(s._id)),
  );

  const studentStats = assignments.map((a) => {
    const stu = a.studentId as unknown as {
      _id: unknown;
      fullName: string;
      phone: string;
      studentCode?: string;
      createdAt?: Date;
    } | null;
    const b = a.batchId as unknown as { _id: unknown; batchName: string; batchCode: string } | null;
    const c = a.courseId as unknown as { title: string; code: string } | null;
    const sid = stu ? String(stu._id) : "";
    const bid = b ? String(b._id) : "";
    const recs = allRecords.filter(
      (r) => String((r.studentId as unknown as { _id: unknown })?._id) === sid && String(r.batchId) === bid && conductedSessionIds.has(String(r.sessionId)),
    );
    const present = recs.filter((r) => r.status === "Present").length;
    const absent = recs.filter((r) => r.status === "Absent").length;
    const late = recs.filter((r) => r.status === "Late").length;
    const leave = recs.filter((r) => r.status === "Leave").length;
    const conducted = recs.length;

    return {
      studentId: sid,
      studentCode: stu ? formatStudentCode({ _id: sid, studentCode: stu.studentCode, createdAt: stu.createdAt }) : "",
      fullName: stu?.fullName ?? "",
      phone: stu?.phone ?? "",
      batchName: b?.batchName ?? "",
      courseCode: c?.code ?? "",
      conducted,
      present,
      absent,
      late,
      leave,
      percentage: calculateAttendancePercentage(present, conducted),
    };
  });

  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });
  const total = sessions.length;
  const pagedSessions = sessions.slice(skip, skip + limit).map((s) => {
    const recs = allRecords.filter((r) => String(r.sessionId) === String(s._id));
    return {
      ...serialize<Record<string, unknown>>(s),
      summary: {
        total: recs.length,
        present: recs.filter((r) => r.status === "Present").length,
        absent: recs.filter((r) => r.status === "Absent").length,
        late: recs.filter((r) => r.status === "Late").length,
        leave: recs.filter((r) => r.status === "Leave").length,
      },
    };
  });

  return ok(
    {
      sessions: pagedSessions,
      studentStats,
    },
    { meta: pageMeta(page, limit, total) },
  );
});
