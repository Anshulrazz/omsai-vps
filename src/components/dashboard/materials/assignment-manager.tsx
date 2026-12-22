"use client";

import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, ClipboardList, Download, FileCheck2, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { todayIST } from "@/lib/attendance-time";
import { apiFetch } from "@/lib/http";
import { formatDate } from "@/lib/utils";
import type {
  AssignmentDTO,
  AssignmentSubmissionDTO,
  BatchDTO,
  CourseDTO,
  StoredAttachmentDTO,
  SubjectDTO,
} from "@/types";
import { FileDropzone, type UploadedFileMeta } from "./file-dropzone";

export function AssignmentManager({
  mode,
  initialAssignments,
  courses,
  batches,
  subjects,
}: {
  mode: "admin" | "faculty";
  initialAssignments: AssignmentDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  batches: BatchDTO[];
  subjects: SubjectDTO[];
}) {
  const [today] = useState(() => todayIST());
  const [items, setItems] = useState<AssignmentDTO[]>(initialAssignments);
  const [batchFilter, setBatchFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?._id ?? "");
  const [batchId, setBatchId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [maximumMarks, setMaximumMarks] = useState(100);
  const [attachmentMeta, setAttachmentMeta] = useState<UploadedFileMeta | null>(null);
  const [creating, setCreating] = useState(false);

  // Submissions modal
  const [activeAssignment, setActiveAssignment] = useState<AssignmentDTO | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmissionDTO[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [evalTarget, setEvalTarget] = useState<AssignmentSubmissionDTO | null>(null);
  const [marks, setMarks] = useState(0);
  const [remarks, setRemarks] = useState("");
  const [evalStatus, setEvalStatus] = useState<"evaluated" | "resubmission_requested">("evaluated");
  const [evaluating, setEvaluating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AssignmentDTO | null>(null);

  const apiBase = mode === "admin" ? "/api/admin/assignments" : "/api/faculty/assignments";
  const uploadEndpoint = mode === "admin" ? "/api/admin/materials/upload" : "/api/faculty/materials/upload";

  const courseBatches = useMemo(
    () =>
      batches.filter((b) => {
        const cid = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
        return cid === courseId;
      }),
    [batches, courseId],
  );

  const courseSubjects = useMemo(
    () =>
      subjects.filter((s) => {
        const cid = typeof s.courseId === "object" && s.courseId ? s.courseId._id : String(s.courseId ?? "");
        return cid === courseId;
      }),
    [subjects, courseId],
  );

  const filtered = useMemo(() => {
    if (!batchFilter) return items;
    return items.filter((a) => {
      const bid = typeof a.batchId === "object" && a.batchId ? a.batchId._id : String(a.batchId ?? "");
      return bid === batchFilter;
    });
  }, [items, batchFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const targetBatch = batchId || courseBatches[0]?._id;
    if (!targetBatch) {
      toast.error("Please select a batch.");
      return;
    }
    setCreating(true);
    const attachments: StoredAttachmentDTO[] = attachmentMeta
      ? [
          {
            fileName: attachmentMeta.fileName,
            originalFileName: attachmentMeta.originalFileName,
            mimeType: attachmentMeta.mimeType,
            fileSize: attachmentMeta.fileSize,
            storageProvider: attachmentMeta.storageProvider,
            storageKey: attachmentMeta.storageKey,
          },
        ]
      : [];

    const res = await apiFetch<AssignmentDTO>(apiBase, {
      method: "POST",
      json: {
        title,
        description,
        instructions,
        courseId,
        batchId: targetBatch,
        subjectId: subjectId || null,
        attachments,
        dueDate: new Date(dueDate).toISOString(),
        maximumMarks,
        status: "published",
        notifyStudents: true,
      },
    });
    setCreating(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    setItems((prev) => [res.data, ...prev]);
    setCreateOpen(false);
    setTitle("");
    setDescription("");
    setInstructions("");
    setDueDate("");
    setAttachmentMeta(null);
    toast.success("Assignment published to batch.");
  }

  async function toggleStatus(a: AssignmentDTO) {
    const next = a.status === "closed" ? "published" : "closed";
    const res = await apiFetch<AssignmentDTO>(`${apiBase}/${a._id}`, {
      method: "PATCH",
      json: { status: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((x) => (x._id === a._id ? { ...x, status: next } : x)));
    toast.success(`Assignment ${next === "closed" ? "closed" : "reopened"}.`);
  }

  async function openSubmissions(a: AssignmentDTO) {
    setActiveAssignment(a);
    setLoadingSubs(true);
    const res = await apiFetch<{ assignment: AssignmentDTO; submissions: AssignmentSubmissionDTO[] }>(
      `${apiBase}/${a._id}`,
    );
    setLoadingSubs(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSubmissions(res.data.submissions);
  }

  async function handleEvaluate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAssignment || !evalTarget) return;
    setEvaluating(true);
    const res = await apiFetch<AssignmentSubmissionDTO>(`${apiBase}/${activeAssignment._id}`, {
      method: "PATCH",
      json: {
        submissionId: evalTarget._id,
        marksAwarded: Number(marks),
        facultyRemarks: remarks,
        submissionStatus: evalStatus,
      },
    });
    setEvaluating(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSubmissions((prev) =>
      prev.map((s) =>
        s._id === evalTarget._id
          ? { ...s, marksAwarded: Number(marks), facultyRemarks: remarks, submissionStatus: evalStatus }
          : s,
      ),
    );
    setEvalTarget(null);
    toast.success("Submission evaluated.");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await apiFetch(`${apiBase}/${deleteTarget._id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Assignment deleted.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Assignments</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Issue batch-wise assignments with attachments, due dates, and student submission grading.
          </p>
        </div>
        <Button variant="accent" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" /> Create Assignment
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="text-xs font-semibold text-slate-600 uppercase">Filter Batch:</span>
            <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} className="w-full sm:w-72">
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchName} ({b.batchCode})
                </option>
              ))}
            </NativeSelect>
          </div>
          <p className="text-xs text-muted-foreground">{filtered.length} assignment(s)</p>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No assignments yet"
          description="Create your first practical or written assignment for a batch."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((a) => {
            const c = a.courseId && typeof a.courseId === "object" ? a.courseId : null;
            const b = a.batchId && typeof a.batchId === "object" ? a.batchId : null;
            const s = a.subjectId && typeof a.subjectId === "object" ? a.subjectId : null;
            const isOverdue = a.status === "published" && String(a.dueDate).slice(0, 10) < today;
            return (
              <Card key={a._id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">{a.title}</CardTitle>
                      <CardDescription className="mt-1">
                        {c?.code} · {b?.batchName ?? "Batch"} {s ? `· ${s.subjectName}` : ""}
                      </CardDescription>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {a.description && <p className="line-clamp-2 text-sm text-slate-600">{a.description}</p>}
                  <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className={`inline-flex items-center gap-1 ${isOverdue ? "font-semibold text-red-600" : ""}`}>
                      <Calendar className={`size-3.5 ${isOverdue ? "text-red-600" : "text-royal-600"}`} /> Due:{" "}
                      {formatDate(a.dueDate)} {isOverdue ? "(Past Due)" : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="size-3.5 text-green-600" /> Max Marks: {a.maximumMarks}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                      <FileCheck2 className="size-3.5 text-saffron-600" /> {a.submissionCount ?? 0} Submission(s)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button size="sm" variant="default" onClick={() => void openSubmissions(a)}>
                      Review Submissions ({a.submissionCount ?? 0})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void toggleStatus(a)}>
                      {a.status === "closed" ? "Reopen" : "Close"}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="ml-auto text-red-600 hover:bg-red-50"
                      onClick={() => setDeleteTarget(a)}
                      aria-label="Delete assignment"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Assignment Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Batch Assignment</DialogTitle>
            <DialogDescription>Students in the target batch receive an immediate notification.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Field label="Assignment Title *">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., MS Excel Formula Practice Sheet 1" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Course *">
                <NativeSelect
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    setBatchId("");
                    setSubjectId("");
                  }}
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Batch *">
                <NativeSelect value={batchId || courseBatches[0]?._id || ""} onChange={(e) => setBatchId(e.target.value)} required>
                  {courseBatches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.batchName} ({b.batchCode})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Subject">
                <NativeSelect value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">General</option>
                  {courseSubjects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.subjectName}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Due Date *">
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </Field>
              <Field label="Maximum Marks">
                <Input
                  type="number"
                  min={1}
                  max={1000}
                  value={maximumMarks}
                  onChange={(e) => setMaximumMarks(Number(e.target.value) || 100)}
                />
              </Field>
            </div>
            <Field label="Description">
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field label="Detailed Instructions">
              <Textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
            </Field>
            <FileDropzone
              endpoint={uploadEndpoint}
              folder="assignments"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
              label="Question Paper / Worksheet File (optional)"
              helperText="PDF, Word, Excel, PowerPoint, TXT, or Image"
              value={attachmentMeta}
              onUploaded={(meta) => setAttachmentMeta(meta)}
              onClear={() => setAttachmentMeta(null)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={creating}>
                {creating && <LoaderCircle className="size-4 animate-spin" />}
                Publish Assignment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Submissions Dialog */}
      <Dialog open={Boolean(activeAssignment)} onOpenChange={(v) => !v && setActiveAssignment(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{activeAssignment?.title}</DialogTitle>
            <DialogDescription>
              Student Submissions · Max Marks: {activeAssignment?.maximumMarks}
            </DialogDescription>
          </DialogHeader>
          {loadingSubs ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading submissions…
            </div>
          ) : submissions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No student submissions received yet.</p>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => {
                const stu = sub.studentId && typeof sub.studentId === "object" ? sub.studentId : null;
                return (
                  <div key={sub._id} className="rounded-xl border bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-navy-900">
                          {stu?.fullName ?? "Student"}{" "}
                          <span className="text-xs font-normal text-royal-600">{stu?.studentCode}</span>
                        </p>
                        <p className="text-xs text-slate-500">Submitted {formatDate(sub.submittedAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={sub.submissionStatus} />
                        {sub.marksAwarded !== null && (
                          <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                            {sub.marksAwarded}/{activeAssignment?.maximumMarks}
                          </span>
                        )}
                      </div>
                    </div>
                    {sub.studentNote && <p className="mt-2 text-xs text-slate-700">{sub.studentNote}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {sub.submissionFiles.map((f, idx) => (
                        <Button key={f.fileName + idx} asChild variant="outline" size="sm">
                          <a
                            href={`/api/assignments/file/${activeAssignment?._id}?kind=submission&index=${idx}&studentId=${stu?._id ?? ""}`}
                          >
                            <Download className="size-3.5" /> {f.originalFileName}
                          </a>
                        </Button>
                      ))}
                      <Button
                        size="sm"
                        variant="accent"
                        className="ml-auto"
                        onClick={() => {
                          setEvalTarget(sub);
                          setMarks(sub.marksAwarded ?? 0);
                          setRemarks(sub.facultyRemarks ?? "");
                          setEvalStatus("evaluated");
                        }}
                      >
                        Evaluate
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Evaluate Submission Dialog */}
      <Dialog open={Boolean(evalTarget)} onOpenChange={(v) => !v && setEvalTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Evaluate Submission</DialogTitle>
            <DialogDescription>Award marks and feedback (max {activeAssignment?.maximumMarks}).</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEvaluate} className="space-y-4">
            <Field label="Marks Awarded">
              <Input
                type="number"
                min={0}
                max={activeAssignment?.maximumMarks ?? 100}
                value={marks}
                onChange={(e) => setMarks(Number(e.target.value))}
                required
              />
            </Field>
            <Field label="Status">
              <NativeSelect
                value={evalStatus}
                onChange={(e) => setEvalStatus(e.target.value as "evaluated" | "resubmission_requested")}
              >
                <option value="evaluated">Evaluated</option>
                <option value="resubmission_requested">Request Resubmission</option>
              </NativeSelect>
            </Field>
            <Field label="Remarks">
              <Textarea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEvalTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={evaluating}>
                {evaluating && <LoaderCircle className="size-4 animate-spin" />}
                Save Evaluation
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Assignment?"
        description={`This permanently removes "${deleteTarget?.title}" and all student submissions.`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
