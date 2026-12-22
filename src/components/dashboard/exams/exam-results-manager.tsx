"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Download, Eye, EyeOff, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { BatchDTO, CourseDTO, SubjectDTO } from "@/types";

export type AdminResultRow = {
  _id: string;
  studentCode: string;
  examinationId: { _id: string; title: string; testCategory?: string } | null;
  studentId: { _id: string; fullName: string; email?: string; phone?: string } | null;
  batchId: { _id: string; batchName: string; batchCode: string } | null;
  courseId: { _id: string; code: string; title: string } | null;
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  resultStatus: "pass" | "fail";
  isPublished: boolean;
  createdAt: string;
};

type ExamOption = { _id: string; title: string };
type AnswerSheetDetail = {
  examTitle: string;
  studentCode: string;
  review: {
    snapshotId: string;
    questionCode: string;
    questionText: string;
    options: { optionId: string; optionText: string }[];
    selectedOptionIds: string[];
    correctAnswers: string[];
    explanation: string;
    marks: number;
    isCorrect: boolean;
    isUnanswered: boolean;
  }[];
};

export function ExamResultsManager({
  initialResults,
  exams,
  courses,
  batches,
  subjects,
}: {
  initialResults: AdminResultRow[];
  exams: ExamOption[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  batches: BatchDTO[];
  subjects: SubjectDTO[];
}) {
  const [rows, setRows] = useState<AdminResultRow[]>(initialResults);
  const [examFilter, setExamFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reportType, setReportType] = useState("test");
  const [courseFilter, setCourseFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");

  const [detail, setDetail] = useState<AnswerSheetDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (examFilter && r.examinationId?._id !== examFilter) return false;
      if (batchFilter && r.batchId?._id !== batchFilter) return false;
      if (statusFilter && r.resultStatus !== statusFilter) return false;
      return true;
    });
  }, [rows, examFilter, batchFilter, statusFilter]);

  async function togglePublishSingle(row: AdminResultRow) {
    const res = await apiFetch<{ isPublished: boolean }>(`/api/admin/exam-results/${row._id}`, {
      method: "PATCH",
      json: { isPublished: !row.isPublished },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setRows((prev) => prev.map((x) => (x._id === row._id ? { ...x, isPublished: !row.isPublished } : x)));
    toast.success(!row.isPublished ? "Result published to student." : "Result hidden from student.");
  }

  async function bulkPublishByExam(publish: boolean) {
    if (!examFilter) {
      toast.error("Select an examination in the filter bar first.");
      return;
    }
    const res = await apiFetch("/api/admin/exam-results/publish", {
      method: "POST",
      json: { examinationId: examFilter, isPublished: publish, notifyStudents: publish },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setRows((prev) =>
      prev.map((x) => (x.examinationId?._id === examFilter ? { ...x, isPublished: publish } : x)),
    );
    toast.success(publish ? "All results for this exam published & students notified." : "Results hidden.");
  }

  async function openAnswerSheet(id: string) {
    setLoadingDetail(true);
    const res = await apiFetch<AnswerSheetDetail>(`/api/admin/exam-results/${id}`);
    setLoadingDetail(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setDetail(res.data);
  }

  function buildReportUrl(format: "pdf" | "csv" | "excel") {
    const sp = new URLSearchParams({ type: reportType, format });
    if (examFilter) sp.set("examId", examFilter);
    if (batchFilter) sp.set("batchId", batchFilter);
    if (courseFilter) sp.set("courseId", courseFilter);
    if (subjectFilter) sp.set("subjectId", subjectFilter);
    return `/api/admin/exam-reports?${sp.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Results, Evaluation &amp; Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review student MCQ scorecards, control result release, and export official examination reports.
        </p>
      </div>

      {/* Report Export Panel */}
      <Card>
        <CardHeader>
          <CardTitle>Generate &amp; Export Examination Reports</CardTitle>
          <CardDescription>Choose any of the 8 report views and download in PDF, CSV, or Excel (.xlsx).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Report Type">
              <NativeSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="student">1. Individual Student Result Report</option>
                <option value="batch">2. Batch-Wise Examination Report</option>
                <option value="course">3. Course-Wise Performance Report</option>
                <option value="subject">4. Subject-Wise Performance Report</option>
                <option value="test">5. Test-Wise Result Report</option>
                <option value="pass-fail">6. Pass / Fail Report</option>
                <option value="attempts">7. Student Attempt Report</option>
                <option value="question-performance">8. Question Performance Report</option>
              </NativeSelect>
            </Field>
            <Field label="Examination">
              <NativeSelect value={examFilter} onChange={(e) => setExamFilter(e.target.value)}>
                <option value="">All Examinations</option>
                {exams.map((ex) => (
                  <option key={ex._id} value={ex._id}>
                    {ex.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Batch">
              <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
                <option value="">All Batches</option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.batchName} ({b.batchCode})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Course">
              <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                <option value="">All Courses</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Subject">
              <NativeSelect value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.subjectName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="accent" size="sm">
                <a href={buildReportUrl("pdf")}>
                  <FileText className="size-4" /> Export PDF
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={buildReportUrl("csv")}>
                  <Download className="size-4" /> Export CSV
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={buildReportUrl("excel")}>
                  <FileSpreadsheet className="size-4" /> Export Excel
                </a>
              </Button>
            </div>

            {examFilter && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="default" onClick={() => void bulkPublishByExam(true)}>
                  <CheckCircle2 className="size-4" /> Publish Selected Exam Results
                </Button>
                <Button size="sm" variant="outline" onClick={() => void bulkPublishByExam(false)}>
                  Hide Exam Results
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-600 uppercase">Result Filter:</span>
          <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-40">
            <option value="">All (Pass &amp; Fail)</option>
            <option value="pass">Passed Only</option>
            <option value="fail">Failed Only</option>
          </NativeSelect>
        </div>
        <p className="text-xs text-muted-foreground">{filtered.length} evaluated submission(s)</p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title="No evaluated results yet"
          description="Student results appear automatically here once examinations are submitted."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                  <th className="p-3">Student</th>
                  <th className="p-3">Examination</th>
                  <th className="p-3">Batch</th>
                  <th className="p-3">Score</th>
                  <th className="p-3">C / W / U</th>
                  <th className="p-3">Result</th>
                  <th className="p-3">Visibility</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((r) => (
                  <tr key={r._id} className="hover:bg-surface/60">
                    <td className="p-3">
                      <p className="font-semibold text-navy-900">{r.studentId?.fullName ?? "Student"}</p>
                      <p className="font-mono text-[11px] text-royal-600">{r.studentCode}</p>
                    </td>
                    <td className="p-3 font-medium text-navy-900">{r.examinationId?.title ?? "Exam"}</td>
                    <td className="p-3 text-slate-600">{r.batchId?.batchCode ?? "—"}</td>
                    <td className="p-3 font-bold text-navy-900">
                      {r.marksObtained}/{r.totalMarks} ({r.percentage}%)
                    </td>
                    <td className="p-3 text-[11px] text-slate-600">
                      {r.correctAnswers} ✓ · {r.incorrectAnswers} ✗ · {r.unansweredQuestions} –
                    </td>
                    <td className="p-3">
                      <StatusBadge status={r.resultStatus} />
                    </td>
                    <td className="p-3">
                      <StatusBadge status={r.isPublished ? "published" : "draft"} />
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => void openAnswerSheet(r._id)}>
                          <Eye className="size-3.5" /> Review
                        </Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => void togglePublishSingle(r)} title={r.isPublished ? "Hide result" : "Publish result"}>
                          {r.isPublished ? <EyeOff className="size-4 text-slate-500" /> : <Eye className="size-4 text-green-600" />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={Boolean(detail) || loadingDetail} onOpenChange={(v) => !v && setDetail(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{detail?.examTitle ?? "Student Answer Sheet"}</DialogTitle>
            <DialogDescription>{detail?.studentCode}</DialogDescription>
          </DialogHeader>
          {loadingDetail ? (
            <div className="flex justify-center py-10">
              <LoaderCircle className="size-6 animate-spin text-royal-600" />
            </div>
          ) : (
            <div className="space-y-3">
              {detail?.review.map((q, idx) => (
                <div key={q.snapshotId} className="rounded-xl border bg-surface p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-navy-900">
                      Q{idx + 1}. {q.questionCode}
                    </span>
                    <StatusBadge status={q.isUnanswered ? "pending" : q.isCorrect ? "pass" : "fail"} />
                  </div>
                  <p className="mt-1 font-medium text-navy-900">{q.questionText}</p>
                  <p className="mt-2 text-slate-600">
                    Selected: <strong>{q.selectedOptionIds.join(", ") || "None"}</strong> · Correct:{" "}
                    <strong className="text-green-700">{q.correctAnswers.join(", ")}</strong>
                  </p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
