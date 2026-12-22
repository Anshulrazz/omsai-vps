"use client";

import { useMemo, useState } from "react";
import { BookOpen, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import type { CourseDTO, SubjectDTO } from "@/types";

export function AdminSubjectsManager({
  initialSubjects,
  courses,
}: {
  initialSubjects: SubjectDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
}) {
  const [subjects, setSubjects] = useState<SubjectDTO[]>(initialSubjects);
  const [courseFilter, setCourseFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjectDTO | null>(null);

  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?._id ?? "");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (!courseFilter) return subjects;
    return subjects.filter((s) => {
      const cid = s.courseId && typeof s.courseId === "object" ? s.courseId._id : String(s.courseId ?? "");
      return cid === courseFilter;
    });
  }, [subjects, courseFilter]);

  function openCreate() {
    setEditing(null);
    setSubjectName("");
    setSubjectCode("");
    setCourseId(courseFilter || courses[0]?._id || "");
    setDescription("");
    setIsActive(true);
    setOpen(true);
  }

  function openEdit(s: SubjectDTO) {
    setEditing(s);
    setSubjectName(s.subjectName);
    setSubjectCode(s.subjectCode);
    setCourseId(s.courseId && typeof s.courseId === "object" ? s.courseId._id : String(s.courseId ?? ""));
    setDescription(s.description);
    setIsActive(s.isActive);
    setOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = editing
      ? await apiFetch<SubjectDTO>(`/api/admin/subjects/${editing._id}`, {
          method: "PATCH",
          json: { subjectName, subjectCode, courseId, description, isActive },
        })
      : await apiFetch<SubjectDTO>("/api/admin/subjects", {
          method: "POST",
          json: { subjectName, subjectCode, courseId, description, isActive },
        });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    if (editing) {
      setSubjects((prev) => prev.map((x) => (x._id === editing._id ? res.data : x)));
      toast.success("Subject updated.");
    } else {
      setSubjects((prev) => [res.data, ...prev]);
      toast.success("Subject created.");
    }
    setOpen(false);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await apiFetch(`/api/admin/subjects/${deleteTarget._id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSubjects((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Subject deleted.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Subject Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Define course subjects so faculty and students can organize notes by subject and chapter.
          </p>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus className="size-4" /> Add Subject
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="text-xs font-semibold text-slate-600 uppercase">Course Filter:</span>
            <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="w-full sm:w-80">
              <option value="">All Courses ({subjects.length})</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>
          </div>
          <p className="text-xs text-muted-foreground">{filtered.length} subject(s)</p>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="No subjects found" description="Add subjects for this course." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                  <th className="p-3">Subject</th>
                  <th className="p-3">Code</th>
                  <th className="p-3">Course</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((s) => {
                  const c = s.courseId && typeof s.courseId === "object" ? s.courseId : null;
                  return (
                    <tr key={s._id} className="hover:bg-surface/60">
                      <td className="p-3">
                        <p className="font-semibold text-navy-900">{s.subjectName}</p>
                        {s.description && <p className="line-clamp-1 text-[11px] text-slate-500">{s.description}</p>}
                      </td>
                      <td className="p-3 font-mono font-semibold text-royal-600">{s.subjectCode}</td>
                      <td className="p-3 text-slate-700">{c ? `${c.code} — ${c.title}` : "—"}</td>
                      <td className="p-3">
                        <StatusBadge status={s.isActive ? "active" : "inactive"} />
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => openEdit(s)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => setDeleteTarget(s)}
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Subject" : "Add Course Subject"}</DialogTitle>
            <DialogDescription>Associate subject modules with a training course.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <Field label="Course *">
              <NativeSelect value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Subject Name *">
                <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} required />
              </Field>
              <Field label="Subject Code *">
                <Input value={subjectCode} onChange={(e) => setSubjectCode(e.target.value.toUpperCase())} required placeholder="ADCA-MS" />
              </Field>
            </div>
            <Field label="Description">
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <div className="flex items-center justify-between rounded-xl border px-3 py-2">
              <span className="text-sm font-medium text-navy-900">Active Subject</span>
              <Switch checked={isActive} onCheckedChange={(v) => setIsActive(Boolean(v))} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving && <LoaderCircle className="size-4 animate-spin" />}
                Save Subject
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Subject?"
        description={`Remove "${deleteTarget?.subjectName}"? Existing materials will keep their files under General.`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
