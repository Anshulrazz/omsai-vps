"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Eye, Layers, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import {
  MATERIAL_CONTENT_TYPES,
  type BatchDTO,
  type CourseDTO,
  type StudyMaterialDTO,
  type SubjectDTO,
} from "@/types";
import { ContentTypeIcon, formatFileSize } from "./material-helpers";
import { MaterialPreviewDialog, type PreviewSessionData } from "./material-preview-dialog";
import { MaterialUploadForm } from "./material-upload-form";

export function AdminMaterialsTable({
  initialMaterials,
  courses,
  batches,
  subjects,
  categories,
  videoOnly = false,
}: {
  initialMaterials: StudyMaterialDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  batches: BatchDTO[];
  subjects: SubjectDTO[];
  categories: string[];
  videoOnly?: boolean;
}) {
  const [items, setItems] = useState<StudyMaterialDTO[]>(initialMaterials);
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const perPage = 12;

  const [preview, setPreview] = useState<PreviewSessionData | null>(null);
  const [editing, setEditing] = useState<StudyMaterialDTO | null>(null);
  const [batchDialogTarget, setBatchDialogTarget] = useState<StudyMaterialDTO | null>(null);
  const [batchSelection, setBatchSelection] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterialDTO | null>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((m) => {
      if (videoOnly && m.contentType !== "Video Lectures" && m.contentType !== "YouTube Videos") {
        return false;
      }
      if (courseFilter) {
        const cid = m.courseId && typeof m.courseId === "object" ? m.courseId._id : String(m.courseId ?? "");
        if (cid !== courseFilter) return false;
      }
      if (batchFilter && !(m.batches ?? []).some((b) => b._id === batchFilter)) return false;
      if (typeFilter && m.contentType !== typeFilter) return false;
      if (statusFilter && m.status !== statusFilter) return false;
      if (query) {
        const hay = `${m.title} ${m.chapter} ${m.description} ${m.originalFileName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [items, videoOnly, courseFilter, batchFilter, typeFilter, statusFilter, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  async function openPreview(m: StudyMaterialDTO) {
    const res = await apiFetch<PreviewSessionData>(`/api/admin/materials/${m._id}`);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setPreview(res.data);
  }

  async function runBulk(action: "publish" | "unpublish" | "delete", ids: string[]) {
    if (!ids.length) return;
    const res = await apiFetch<{ status?: string }>("/api/admin/materials/publish", {
      method: "POST",
      json: { materialIds: ids, action, notifyStudents: action === "publish" },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    if (action === "delete") {
      const idSet = new Set(ids);
      setItems((prev) => prev.filter((x) => !idSet.has(x._id)));
    } else {
      const nextStatus = action === "publish" ? "published" : "draft";
      const idSet = new Set(ids);
      setItems((prev) => prev.map((x) => (idSet.has(x._id) ? { ...x, status: nextStatus } : x)));
    }
    setSelectedIds([]);
    toast.success("Action completed.");
  }

  async function saveBatches() {
    if (!batchDialogTarget) return;
    const res = await apiFetch("/api/admin/materials/batch-assignment", {
      method: "POST",
      json: { materialId: batchDialogTarget._id, batchIds: batchSelection, notifyStudents: true },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    const updatedBatches = batches
      .filter((b) => batchSelection.includes(b._id))
      .map((b) => ({ _id: b._id, batchName: b.batchName, batchCode: b.batchCode, startTime: b.startTime, endTime: b.endTime }));
    setItems((prev) => prev.map((x) => (x._id === batchDialogTarget._id ? { ...x, batches: updatedBatches } : x)));
    setBatchDialogTarget(null);
    toast.success("Batch associations updated.");
  }

  async function confirmDeleteSingle() {
    if (!deleteTarget) return;
    const res = await apiFetch(`/api/admin/materials/${deleteTarget._id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Study material deleted.");
  }

  const targetCourseBatches = useMemo(() => {
    if (!batchDialogTarget) return [];
    const cid =
      batchDialogTarget.courseId && typeof batchDialogTarget.courseId === "object"
        ? batchDialogTarget.courseId._id
        : String(batchDialogTarget.courseId ?? "");
    return batches.filter((b) => {
      const bcid = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
      return bcid === cid;
    });
  }, [batchDialogTarget, batches]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
            {videoOnly ? "Video Lectures Library" : "All Study Materials"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {videoOnly
              ? "Manage recorded MP4/WEBM lectures and YouTube educational videos."
              : "Manage, preview, replace files, and publish batch-wise learning resources."}
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/admin/materials/upload">
            <Plus className="size-4" /> Upload Content
          </Link>
        </Button>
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
                placeholder="Search title, chapter, or filename…"
                className="pl-10"
              />
            </div>
            <NativeSelect
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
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
              value={batchFilter}
              onChange={(e) => {
                setBatchFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchName}
                </option>
              ))}
            </NativeSelect>
            {!videoOnly && (
              <NativeSelect
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Types</option>
                {MATERIAL_CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            )}
            <NativeSelect
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </NativeSelect>
          </div>
          {(q || courseFilter || batchFilter || typeFilter || statusFilter) && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Showing {filtered.length} matching material(s)</span>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setCourseFilter("");
                  setBatchFilter("");
                  setTypeFilter("");
                  setStatusFilter("");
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

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-royal-200 bg-royal-50 px-4 py-3 text-sm">
          <span className="font-semibold text-navy-900">{selectedIds.length} selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="default" onClick={() => void runBulk("publish", selectedIds)}>
              Publish
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runBulk("unpublish", selectedIds)}>
              Unpublish
            </Button>
            <Button size="sm" variant="destructive" onClick={() => void runBulk("delete", selectedIds)}>
              Delete Selected
            </Button>
          </div>
        </div>
      )}

      {paged.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="No matching study materials"
          description="Try clearing filters or upload a new note, presentation, or video lecture."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                  <th className="w-10 p-3">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={paged.length > 0 && paged.every((m) => selectedIds.includes(m._id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? paged.map((m) => m._id) : [])
                      }
                    />
                  </th>
                  <th className="p-3">Title &amp; Chapter</th>
                  <th className="p-3">Course / Batch</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Uploaded By</th>
                  <th className="p-3">Stats</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {paged.map((m) => {
                  const c = m.courseId && typeof m.courseId === "object" ? m.courseId : null;
                  const s = m.subjectId && typeof m.subjectId === "object" ? m.subjectId : null;
                  const u = m.uploadedBy && typeof m.uploadedBy === "object" ? m.uploadedBy : null;
                  return (
                    <tr key={m._id} className="hover:bg-surface/60">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${m.title}`}
                          checked={selectedIds.includes(m._id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, m._id] : prev.filter((id) => id !== m._id),
                            )
                          }
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <ContentTypeIcon type={m.contentType} />
                          <div className="min-w-0">
                            <p className="font-semibold text-navy-900">{m.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {m.chapter} · {formatFileSize(m.fileSize)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-royal-600">{c?.code ?? "—"}</p>
                        <p className="text-[11px] text-slate-500">
                          {(m.batches ?? []).map((b) => b.batchCode).join(", ") || "No batch"}
                        </p>
                      </td>
                      <td className="p-3 text-slate-600">{s?.subjectName ?? "General"}</td>
                      <td className="p-3 text-slate-700">{m.contentType}</td>
                      <td className="p-3 text-slate-600">{u?.fullName ?? "Admin"}</td>
                      <td className="p-3 text-[11px] text-slate-600">
                        {m.stats?.views ?? 0} views · {m.stats?.downloads ?? 0} dl
                      </td>
                      <td className="p-3">
                        <StatusBadge status={m.status} />
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon-sm" variant="ghost" onClick={() => void openPreview(m)} title="Preview">
                            <Eye className="size-4" />
                          </Button>
                          <Button size="icon-sm" variant="ghost" onClick={() => setEditing(m)} title="Edit / Replace File">
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title="Change Batches"
                            onClick={() => {
                              setBatchDialogTarget(m);
                              setBatchSelection((m.batches ?? []).map((b) => b._id));
                            }}
                          >
                            <Layers className="size-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void runBulk(m.status === "published" ? "unpublish" : "publish", [m._id])
                            }
                          >
                            {m.status === "published" ? "Unpublish" : "Publish"}
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => setDeleteTarget(m)}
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
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs">
              <span>
                Page {page} of {totalPages} ({filtered.length} total)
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

      <MaterialPreviewDialog preview={preview} onClose={() => setPreview(null)} />

      {/* Edit & Replace File Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit Study Material &amp; Replace File</DialogTitle>
            <DialogDescription>Modify content details, batches, or replace the uploaded file.</DialogDescription>
          </DialogHeader>
          {editing && (
            <MaterialUploadForm
              compact
              mode="admin"
              courses={courses}
              batches={batches}
              subjects={subjects}
              categories={categories}
              initialMaterial={editing}
              onSaved={(updated) => {
                setItems((prev) => prev.map((x) => (x._id === updated._id ? updated : x)));
                setEditing(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Change Batch Associations Dialog */}
      <Dialog open={Boolean(batchDialogTarget)} onOpenChange={(v) => !v && setBatchDialogTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Assigned Batches</DialogTitle>
            <DialogDescription>{batchDialogTarget?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {targetCourseBatches.map((b) => {
              const checked = batchSelection.includes(b._id);
              return (
                <label key={b._id} className="flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setBatchSelection((prev) =>
                        prev.includes(b._id) ? prev.filter((x) => x !== b._id) : [...prev, b._id],
                      )
                    }
                    className="size-4 accent-royal-600"
                  />
                  <span>
                    {b.batchName} ({b.batchCode})
                  </span>
                </label>
              );
            })}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBatchDialogTarget(null)}>
              Cancel
            </Button>
            <Button variant="accent" onClick={() => void saveBatches()}>
              Save Batch Links
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Study Material?"
        description={`This permanently removes "${deleteTarget?.title}" and deletes the stored file.`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDeleteSingle()}
      />
    </div>
  );
}
