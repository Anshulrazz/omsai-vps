import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { buildAttendanceCSV, buildAttendanceExcel, buildAttendancePDF } from "@/lib/export-reports";
import { buildExamReportDataset } from "@/services/exam-analytics";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") ?? "test";
  const format = (sp.get("format") ?? "json").toLowerCase();

  const report = await buildExamReportDataset(type, {
    examId: sp.get("examId") ?? undefined,
    batchId: sp.get("batchId") ?? undefined,
    courseId: sp.get("courseId") ?? undefined,
    subjectId: sp.get("subjectId") ?? undefined,
    studentId: sp.get("studentId") ?? undefined,
  });

  if (format === "csv") {
    const csv = buildAttendanceCSV(report.headers, report.rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="exam-report-${type}.csv"`,
      },
    });
  }

  if (format === "excel" || format === "xlsx") {
    const xlsx = buildAttendanceExcel("ExamReport", report.headers, report.rows);
    return new NextResponse(new Uint8Array(xlsx), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="exam-report-${type}.xlsx"`,
      },
    });
  }

  if (format === "pdf") {
    const pdf = buildAttendancePDF(report);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="exam-report-${type}.pdf"`,
      },
    });
  }

  return ok(report);
});
