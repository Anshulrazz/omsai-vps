"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, PauseCircle, Pencil, PlayCircle, Plus, Search, StopCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatISTDateTime } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { EXAM_CATEGORIES, type CourseDTO, type ExaminationDTO } from "@/types";

export function AdminExamsTable({
  mode = "admin",
  initialExams,
  courses,
}: {
  mode?: "admin" | "faculty";
  initialExams: ExaminationDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
}) {
  const [exams, setExams] = useState<ExaminationDTO[]>(initialExams);
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ExaminationDTO | null>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return exams.filter((e) => {
      const cid = e.courseId && typeof e.courseId === "object" ? e.courseId._id : String(e.courseId ?? "");
      if (courseFilter && cid !== courseFilter) return false;
      if (statusFilter && e.status !== statusFilter) return false;
      if (catFilter && e.testCategory !== catFilter) return false;
      if (query && !`${e.title} ${e.topic}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [exams, q, courseFilter, statusFilter, catFilter]);

  async function runAction(exam: ExaminationDTO, action: "publish" | "unpublish" | "start" | "pause" | "end") {
    const res = await apiFetch<ExaminationDTO>(`/api/admin/exams/${exam._id}/publish`, {
      method: "POST",
      json: { action, notifyStudents: action === "publish" || action === "start" },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setExams((prev) => prev.map((x) => (x._id === exam._id ? { ...x, status: res.data.status } : x)));
    toast.success(`Examination is now ${res.data.status}.`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const ep = mode === "faculty" ? `/api/faculty/exams/${deleteTarget._id}` : `/api/admin/exams/${deleteTarget._id}`;
    const res = await apiFetch(ep, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setExams((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Examination deleted.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
            {mode === "faculty" ? "My Examinations" : "All Examinations"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule, publish, start, pause, end, and monitor MCQ examinations across batches.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href={mode === "faculty" ? "/faculty/exams/create" : "/admin/exams/create"}>
            <Plus className="size-4" /> Create New Test
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search test title or topic…"
                className="pl-10"
              />
            </div>
            <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {EXAM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="No examinations found"
          description="Create a new MCQ examination or clear your search filters."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                  <th className="p-3">Test Title</th>
                  <th className="p-3">Course / Batches</th>
                  <th className="p-3">Questions &amp; Marks</th>
                  <th className="p-3">Window (IST)</th>
                  <th className="p-3">Attempts</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((ex) => {
                  const c = ex.courseId && typeof ex.courseId === "object" ? ex.courseId : null;
                  const batchCodes = (ex.batchIds ?? [])
                    .map((b) => (typeof b === "object" && b ? b.batchCode : ""))
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr key={ex._id} className="hover:bg-surface/60">
                      <td className="p-3">
                        <p className="font-semibold text-navy-900">{ex.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {ex.testCategory} · {ex.durationMinutes} min
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-royal-600">{c?.code ?? "—"}</p>
                        <p className="text-[11px] text-slate-500">{batchCodes || "Individual"}</p>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {ex.totalQuestions} Q · {ex.totalMarks} Marks (Pass: {ex.passingMarks})
                      </td>
                      <td className="p-3 text-[11px] text-slate-600">
                        <div>{formatISTDateTime(ex.startDateTime)}</div>
                        <div>→ {formatISTDateTime(ex.endDateTime)}</div>
                      </td>
                      <td className="p-3 font-semibold text-navy-900">{ex.attemptCount ?? 0}</td>
                      <td className="p-3">
                        <StatusBadge status={ex.status} />
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1 whitespace-nowrap">
                          {mode === "admin" && (
                            <>
                              {ex.status !== "active" && ex.status !== "completed" && (
                                <Button size="icon-sm" variant="ghost" title="Start / Activate" onClick={() => void runAction(ex, "start")}>
                                  <PlayCircle className="size-4 text-green-600" />
                                </Button>
                              )}
                              {ex.status === "active" && (
                                <Button size="icon-sm" variant="ghost" title="Pause Exam" onClick={() => void runAction(ex, "pause")}>
                                  <PauseCircle className="size-4 text-amber-600" />
                                </Button>
                              )}
                              {(ex.status === "active" || ex.status === "paused" || ex.status === "published") && (
                                <Button size="icon-sm" variant="ghost" title="End Examination" onClick={() => void runAction(ex, "end")}>
                                  <StopCircle className="size-4 text-red-600" />
                                </Button>
                              )}
                              <Button asChild size="icon-sm" variant="ghost" title="Edit Test">
                                <Link href={`/admin/exams/${ex._id}/edit`}>
                                  <Pencil className="size-4" />
                                </Link>
                              </Button>
                              <Button asChild size="icon-sm" variant="ghost" title="Exam Analytics">
                                <Link href={`/admin/exams/${ex._id}/analytics`}>
                                  <BarChart3 className="size-4 text-royal-600" />
                                </Link>
                              </Button>
                            </>
                          )}
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => setDeleteTarget(ex)}
                            title="Delete"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Examination?"
        description={`Delete "${deleteTarget?.title}" and all associated attempts & results?`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
