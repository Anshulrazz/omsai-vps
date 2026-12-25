"use client";

import { useMemo, useState } from "react";
import { Archive, Copy, Eye, FileJson, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { CourseDTO, QuestionBankDTO, SubjectDTO } from "@/types";
import { QuestionEditorForm } from "./question-editor-form";
import { JsonQuestionImportDialog } from "./json-import-dialog";

export function QuestionBankManager({
  mode = "admin",
  initialQuestions,
  courses,
  subjects,
  canCreate = true,
}: {
  mode?: "admin" | "faculty";
  initialQuestions: QuestionBankDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  subjects: SubjectDTO[];
  canCreate?: boolean;
}) {
  const [items, setItems] = useState<QuestionBankDTO[]>(initialQuestions);
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [usageFilter, setUsageFilter] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 15;

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [viewing, setViewing] = useState<QuestionBankDTO | null>(null);
  const [editing, setEditing] = useState<QuestionBankDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionBankDTO | null>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((item) => {
      const cid = item.courseId && typeof item.courseId === "object" ? item.courseId._id : String(item.courseId ?? "");
      const sid = item.subjectId && typeof item.subjectId === "object" ? item.subjectId._id : String(item.subjectId ?? "");
      if (courseFilter && cid !== courseFilter) return false;
      if (subjectFilter && sid !== subjectFilter) return false;
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false;
      if (typeFilter && item.questionType !== typeFilter) return false;
      if (usageFilter === "used" && item.usageCount === 0) return false;
      if (usageFilter === "unused" && item.usageCount > 0) return false;
      if (query) {
        const hay = `${item.questionCode} ${item.questionText} ${item.topic}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [items, q, courseFilter, subjectFilter, difficultyFilter, typeFilter, usageFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  async function duplicateQuestion(item: QuestionBankDTO) {
    const res = await apiFetch<QuestionBankDTO>(`/api/admin/question-bank/${item._id}`, { method: "POST" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    toast.success(`Duplicated as ${res.data.questionCode}`);
  }

  async function toggleArchive(item: QuestionBankDTO) {
    const nextStatus = item.status === "active" ? "archived" : "active";
    const res = await apiFetch<QuestionBankDTO>(`/api/admin/question-bank/${item._id}`, {
      method: "PATCH",
      json: { status: nextStatus },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((x) => (x._id === item._id ? res.data : x)));
    toast.success(`Question marked ${nextStatus}.`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await apiFetch(`/api/admin/question-bank/${deleteTarget._id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Question deleted from Question Bank.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">MCQ Question Bank</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Permanent, reusable MCQ repository organized by Course → Subject → Topic ({items.length} questions).
          </p>
        </div>
        {canCreate && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileJson className="size-4" /> Import JSON
            </Button>
            <Button variant="accent" onClick={() => setAddOpen(true)}>
              <Plus className="size-4" /> Add MCQ Question
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ID, question text, or topic…"
                className="pl-10"
              />
            </div>
            <NativeSelect
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setSubjectFilter("");
                setPage(1);
              }}
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.subjectName}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </NativeSelect>
            <NativeSelect
              value={usageFilter}
              onChange={(e) => {
                setUsageFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Usage</option>
              <option value="used">Used in Tests</option>
              <option value="unused">Unused Yet</option>
            </NativeSelect>
          </div>
          {(q || courseFilter || subjectFilter || difficultyFilter || typeFilter || usageFilter) && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Showing {filtered.length} question(s)</span>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setCourseFilter("");
                  setSubjectFilter("");
                  setDifficultyFilter("");
                  setTypeFilter("");
                  setUsageFilter("");
                  setPage(1);
                }}
                className="font-semibold text-royal-600 hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {paged.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="No matching questions in the Question Bank"
          description="Adjust your filters or add a new MCQ question to start building reusable tests."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                  <th className="p-3">ID</th>
                  <th className="p-3">Question &amp; Topic</th>
                  <th className="p-3">Course / Subject</th>
                  <th className="p-3">Difficulty</th>
                  <th className="p-3">Marks</th>
                  <th className="p-3">Created By</th>
                  <th className="p-3">Usage</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {paged.map((item) => {
                  const c = item.courseId && typeof item.courseId === "object" ? item.courseId : null;
                  const s = item.subjectId && typeof item.subjectId === "object" ? item.subjectId : null;
                  const u = item.createdBy && typeof item.createdBy === "object" ? item.createdBy : null;
                  return (
                    <tr key={item._id} className="hover:bg-surface/60">
                      <td className="p-3 font-mono font-bold text-royal-600 whitespace-nowrap">{item.questionCode}</td>
                      <td className="max-w-md p-3">
                        <p className="line-clamp-2 font-semibold text-navy-900">{item.questionText}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Topic: {item.topic} · {item.questionType === "multiple" ? "Multiple Choice" : "Single Choice"}
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-navy-900">{c?.code ?? "—"}</p>
                        <p className="text-[11px] text-slate-500">{s?.subjectName ?? "General"}</p>
                      </td>
                      <td className="p-3">
                        <StatusBadge status={item.difficulty} />
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        +{item.defaultMarks}
                        {item.defaultNegativeMarks > 0 && (
                          <span className="ml-1 text-red-600">(-{item.defaultNegativeMarks})</span>
                        )}
                      </td>
                      <td className="p-3 text-slate-600">{u?.fullName ?? "Admin"}</td>
                      <td className="p-3 font-semibold text-navy-900">{item.usageCount} test(s)</td>
                      <td className="p-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1 whitespace-nowrap">
                          <Button size="icon-sm" variant="ghost" onClick={() => setViewing(item)} title="Preview">
                            <Eye className="size-4" />
                          </Button>
                          {mode === "admin" && (
                            <>
                              <Button size="icon-sm" variant="ghost" onClick={() => setEditing(item)} title="Edit">
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => void duplicateQuestion(item)}
                                title="Duplicate"
                              >
                                <Copy className="size-4" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => void toggleArchive(item)}
                                title={item.status === "active" ? "Archive" : "Restore"}
                              >
                                <Archive className="size-4" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() => setDeleteTarget(item)}
                                title="Delete"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* View Preview Dialog */}
      <Dialog open={Boolean(viewing)} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewing?.questionCode} — Question Preview</DialogTitle>
            <DialogDescription>Topic: {viewing?.topic}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-navy-900">{viewing.questionText}</p>
              <div className="space-y-2">
                {viewing.options.map((opt) => {
                  const correct = viewing.correctAnswers.includes(opt.optionId);
                  return (
                    <div
                      key={opt.optionId}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        correct ? "border-green-500 bg-green-50 font-semibold text-green-900" : "bg-surface"
                      }`}
                    >
                      <strong>{opt.optionId}.</strong> {opt.optionText} {correct ? "✓ Correct" : ""}
                    </div>
                  );
                })}
              </div>
              {viewing.explanation && (
                <div className="rounded-xl border bg-royal-50/50 p-3 text-xs text-slate-700">
                  <strong>Explanation:</strong> {viewing.explanation}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Question Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Add New MCQ Question</DialogTitle>
            <DialogDescription>Saved permanently to the reusable Question Bank.</DialogDescription>
          </DialogHeader>
          <QuestionEditorForm
            compact
            mode={mode}
            courses={courses}
            subjects={subjects}
            onSaved={(created) => {
              setItems((prev) => [created, ...prev]);
              setAddOpen(false);
            }}
            onCancel={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Question Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit Question {editing?.questionCode}</DialogTitle>
            <DialogDescription>
              Updating a Question Bank item preserves snapshots of previously published tests.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <QuestionEditorForm
              compact
              mode={mode}
              courses={courses}
              subjects={subjects}
              initialQuestion={editing}
              onSaved={(updated) => {
                setItems((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Question from Bank?"
        description={`Delete ${deleteTarget?.questionCode}? Existing examination snapshots remain intact, but this question will no longer be selectable for future tests.`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
      />

      <JsonQuestionImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        mode={mode}
        courses={courses}
        subjects={subjects}
        defaultCourseId={courseFilter}
        defaultSubjectId={subjectFilter}
        onImported={(imported) => {
          setItems((prev) => [...imported, ...prev]);
        }}
      />
    </div>
  );
}
