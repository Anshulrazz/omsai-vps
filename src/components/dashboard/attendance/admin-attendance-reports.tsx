"use client";

import { useEffect, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { todayIST } from "@/lib/attendance-time";
import { apiFetch } from "@/lib/http";
import type { BatchDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

type ReportType =
  | "daily"
  | "batch"
  | "course"
  | "faculty"
  | "student"
  | "monthly"
  | "absent"
  | "below-threshold";

type StudentOpt = { _id: string; fullName: string; studentCode: string };

type ReportPreview = {
  title: string;
  subtitle: string;
  metaLines: string[];
  headers: string[];
  rows: (string | number)[][];
};

export function AdminAttendanceReports({
  courses,
  batches,
  faculty,
}: {
  courses: CourseRef[];
  batches: BatchDTO[];
  faculty: FacultyRef[];
}) {
  const [type, setType] = useState<ReportType>("daily");
  const [date, setDate] = useState(todayIST());
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [batchId, setBatchId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [students, setStudents] = useState<StudentOpt[]>([]);

  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<StudentOpt[]>("/api/admin/students?limit=200").then((res) => {
      if (active && res.success) {
        setStudents(res.data);
        if (res.data[0]) setStudentId(res.data[0]._id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function buildParams(format: string) {
    const sp = new URLSearchParams({ type, format });
    if (type === "daily") sp.set("date", date);
    if (type === "monthly") sp.set("month", month);
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    if (batchId) sp.set("batchId", batchId);
    if (courseId) sp.set("courseId", courseId);
    if (facultyId) sp.set("facultyId", facultyId);
    if (type === "student" && studentId) sp.set("studentId", studentId);
    return sp.toString();
  }

  async function generatePreview(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await apiFetch<ReportPreview>(`/api/admin/attendance/reports?${buildParams("json")}`);
    setLoading(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setPreview(res.data);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Attendance Reports &amp; Exports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate daily, batch, course, faculty, student, monthly, absent, and below-threshold reports in PDF, CSV, or
          Excel format.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Builder</CardTitle>
          <CardDescription>Select a report type and filters, then preview or download.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={generatePreview} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Report Type" htmlFor="rep-type">
                <NativeSelect id="rep-type" value={type} onChange={(e) => setType(e.target.value as ReportType)}>
                  <option value="daily">Daily Attendance Report</option>
                  <option value="batch">Batch-Wise Attendance Report</option>
                  <option value="course">Course-Wise Attendance Report</option>
                  <option value="faculty">Faculty-Wise Attendance Report</option>
                  <option value="student">Individual Student Report</option>
                  <option value="monthly">Monthly Attendance Report</option>
                  <option value="absent">Absent Student Report</option>
                  <option value="below-threshold">Students Below Minimum Threshold</option>
                </NativeSelect>
              </Field>

              {type === "daily" && (
                <Field label="Date" htmlFor="rep-date">
                  <Input id="rep-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
              )}

              {type === "monthly" && (
                <Field label="Month" htmlFor="rep-month">
                  <Input id="rep-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
                </Field>
              )}

              {type === "student" && (
                <Field label="Student" htmlFor="rep-student">
                  <NativeSelect id="rep-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                    {students.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.fullName} ({s.studentCode})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              )}

              {type !== "daily" && type !== "monthly" && type !== "below-threshold" && (
                <>
                  <Field label="From Date" htmlFor="rep-from">
                    <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </Field>
                  <Field label="To Date" htmlFor="rep-to">
                    <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                  </Field>
                </>
              )}

              {type !== "below-threshold" && type !== "student" && (
                <>
                  <Field label="Course (optional)" htmlFor="rep-course">
                    <NativeSelect id="rep-course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                      <option value="">All Courses</option>
                      {courses.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.code}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label="Batch (optional)" htmlFor="rep-batch">
                    <NativeSelect id="rep-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                      <option value="">All Batches</option>
                      {batches.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.batchName}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label="Faculty (optional)" htmlFor="rep-fac">
                    <NativeSelect id="rep-fac" value={facultyId} onChange={(e) => setFacultyId(e.target.value)}>
                      <option value="">All Faculty</option>
                      {faculty.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button type="submit" variant="default" disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : <BarChart3 />}
                Preview Report
              </Button>
              <Button asChild variant="accent">
                <a href={`/api/admin/attendance/reports?${buildParams("pdf")}`} download={`attendance-${type}-report.pdf`}>
                  <FileText /> Export PDF
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href={`/api/admin/attendance/reports?${buildParams("csv")}`} download={`attendance-${type}-report.csv`}>
                  <Download /> Export CSV
                </a>
              </Button>
              <Button asChild variant="outline">
                <a
                  href={`/api/admin/attendance/reports?${buildParams("xlsx")}`}
                  download={`attendance-${type}-report.xlsx`}
                >
                  <FileSpreadsheet /> Export Excel (.xlsx)
                </a>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle>{preview.title}</CardTitle>
            <CardDescription>
              {preview.subtitle ? `${preview.subtitle} · ` : ""}
              {preview.metaLines.join(" · ")}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {preview.rows.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<BarChart3 />}
                  title="No matching rows for this report"
                  description="Try expanding your date range or clearing filters."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-surface text-xs font-semibold text-slate-600 uppercase">
                      {preview.headers.map((h) => (
                        <th key={h} className="p-3.5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {preview.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-surface/60">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-3.5 text-slate-700">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
