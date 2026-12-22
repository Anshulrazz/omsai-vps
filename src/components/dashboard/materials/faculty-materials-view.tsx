"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { BatchDTO, CourseDTO, StudyMaterialDTO, SubjectDTO } from "@/types";
import { ContentTypeIcon, formatFileSize } from "./material-helpers";
import { MaterialPreviewDialog, type PreviewSessionData } from "./material-preview-dialog";
import { MaterialUploadForm } from "./material-upload-form";

export function FacultyMaterialsView({
  currentUserId,
  canDeleteOwn,
  initialMaterials,
  courses,
  batches,
  subjects,
  categories,
  videoOnly = false,
}: {
  currentUserId: string;
  canDeleteOwn: boolean;
  initialMaterials: StudyMaterialDTO[];
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  batches: BatchDTO[];
  subjects: SubjectDTO[];
  categories: string[];
  videoOnly?: boolean;
}) {
  const [items, setItems] = useState<StudyMaterialDTO[]>(initialMaterials);
  const [q, setQ] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [preview, setPreview] = useState<PreviewSessionData | null>(null);
  const [editing, setEditing] = useState<StudyMaterialDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterialDTO | null>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((m) => {
      if (videoOnly && m.contentType !== "Video Lectures" && m.contentType !== "YouTube Videos") {
        return false;
      }
      if (batchFilter && !(m.batches ?? []).some((b) => b._id === batchFilter)) return false;
      if (query) {
        const hay = `${m.title} ${m.chapter} ${m.description}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [items, videoOnly, batchFilter, q]);

  const totalViews = filtered.reduce((acc, m) => acc + (m.stats?.views ?? 0) + (m.stats?.videoStarts ?? 0), 0);
  const totalDownloads = filtered.reduce((acc, m) => acc + (m.stats?.downloads ?? 0), 0);

  async function openPreview(m: StudyMaterialDTO) {
    const res = await apiFetch<PreviewSessionData>(`/api/faculty/materials/${m._id}`);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setPreview(res.data);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await apiFetch(`/api/faculty/materials/${deleteTarget._id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((x) => x._id !== deleteTarget._id));
    setDeleteTarget(null);
    toast.success("Study material deleted.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
            {videoOnly ? "Video Lectures" : "Study Materials"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload, manage, and track student engagement on learning resources for your assigned batches.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/faculty/materials/upload">
            <Plus className="size-4" /> Upload New Content
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase">Published &amp; Draft Items</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-navy-900">{filtered.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase">Total Student Views</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-royal-600">{totalViews}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase">Total Downloads</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-green-700">{totalDownloads}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by title, topic, or chapter…"
                className="pl-10"
              />
            </div>
            <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
              <option value="">All My Assigned Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchName} ({b.batchCode})
                </option>
              ))}
            </NativeSelect>
          </div>
          {(q || batchFilter) && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Showing {filtered.length} item(s)</span>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setBatchFilter("");
                }}
                className="font-semibold text-royal-600 hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title={videoOnly ? "No video lectures uploaded yet" : "No study materials found"}
          description="Use Upload New Content to share notes, presentations, or video lectures with your batch."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((m) => {
            const isOwner =
              (m.uploadedBy && typeof m.uploadedBy === "object"
                ? m.uploadedBy._id
                : String(m.uploadedBy ?? "")) === currentUserId;
            const s = m.subjectId && typeof m.subjectId === "object" ? m.subjectId : null;
            return (
              <Card key={m._id} className="flex flex-col justify-between p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <ContentTypeIcon type={m.contentType} />
                    <div className="min-w-0">
                      <h3 className="truncate font-heading text-base font-semibold text-navy-900">{m.title}</h3>
                      <p className="text-xs text-slate-500">
                        {s?.subjectName ?? "General"} · {m.chapter} · {formatFileSize(m.fileSize)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={m.status} />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-slate-600">
                  <div className="flex flex-wrap gap-3">
                    <span>Batches: {(m.batches ?? []).map((b) => b.batchCode).join(", ") || "—"}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-royal-600">
                      <Eye className="size-3.5" /> {m.stats?.views ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-green-700">
                      <Download className="size-3.5" /> {m.stats?.downloads ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="outline" onClick={() => void openPreview(m)}>
                      Preview
                    </Button>
                    {isOwner && (
                      <Button size="icon-sm" variant="ghost" onClick={() => setEditing(m)} aria-label="Edit">
                        <Pencil className="size-4" />
                      </Button>
                    )}
                    {isOwner && canDeleteOwn && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => setDeleteTarget(m)}
                        aria-label="Delete"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <MaterialPreviewDialog preview={preview} onClose={() => setPreview(null)} />

      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit My Uploaded Material</DialogTitle>
            <DialogDescription>Update details, change batch sharing, or replace the file.</DialogDescription>
          </DialogHeader>
          {editing && (
            <MaterialUploadForm
              compact
              mode="faculty"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Material?"
        description={`Remove "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
