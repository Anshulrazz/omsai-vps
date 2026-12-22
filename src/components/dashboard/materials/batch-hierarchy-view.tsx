"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, Eye, FolderTree, Layers, Plus } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { BatchDTO, StudyMaterialDTO } from "@/types";
import { ContentTypeIcon, formatFileSize } from "./material-helpers";
import { MaterialPreviewDialog, type PreviewSessionData } from "./material-preview-dialog";

export function BatchHierarchyView({
  mode,
  batches,
  materials,
}: {
  mode: "admin" | "faculty";
  batches: BatchDTO[];
  materials: StudyMaterialDTO[];
}) {
  const [selectedBatchId, setSelectedBatchId] = useState(batches[0]?._id ?? "");
  const [preview, setPreview] = useState<PreviewSessionData | null>(null);

  const selectedBatch = batches.find((b) => b._id === selectedBatchId);

  const batchMaterials = useMemo(() => {
    if (!selectedBatchId) return [];
    return materials.filter((m) => (m.batches ?? []).some((b) => b._id === selectedBatchId));
  }, [materials, selectedBatchId]);

  // Group by Subject -> Chapter -> Materials
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { subjectTitle: string; chapters: Map<string, StudyMaterialDTO[]> }
    >();
    for (const m of batchMaterials) {
      const sName =
        m.subjectId && typeof m.subjectId === "object"
          ? `${m.subjectId.subjectName} (${m.subjectId.subjectCode})`
          : "General Resources";
      const entry = map.get(sName) ?? { subjectTitle: sName, chapters: new Map<string, StudyMaterialDTO[]>() };
      const ch = m.chapter || "General";
      const list = entry.chapters.get(ch) ?? [];
      list.push(m);
      entry.chapters.set(ch, list);
      map.set(sName, entry);
    }
    return Array.from(map.values());
  }, [batchMaterials]);

  async function openPreview(m: StudyMaterialDTO) {
    const endpoint = mode === "admin" ? `/api/admin/materials/${m._id}` : `/api/faculty/materials/${m._id}`;
    const res = await apiFetch<PreviewSessionData>(endpoint);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setPreview(res.data);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Batch-Wise Content Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse learning hierarchy: Institute → Course → Batch → Subject → Chapter → Study Materials.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href={mode === "admin" ? "/admin/materials/upload" : "/faculty/materials/upload"}>
            <Plus className="size-4" /> Upload Content
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase">
              <Layers className="size-4 text-royal-600" /> Select Batch:
            </span>
            <NativeSelect
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full sm:w-80"
            >
              {batches.map((b) => {
                const c = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
                return (
                  <option key={b._id} value={b._id}>
                    {c?.code ? `[${c.code}] ` : ""}
                    {b.batchName} ({formatTimeRange(b.startTime, b.endTime)})
                  </option>
                );
              })}
            </NativeSelect>
          </div>
          {selectedBatch && (
            <p className="text-xs text-slate-600">
              Room: <strong>{selectedBatch.classroom}</strong> · {batchMaterials.length} item(s)
            </p>
          )}
        </CardContent>
      </Card>

      {grouped.length === 0 ? (
        <EmptyState
          icon={<FolderTree />}
          title="No materials assigned to this batch yet"
          description="Upload a PDF, video lecture, or practice exercise and assign it to this batch."
        />
      ) : (
        <div className="space-y-5">
          {grouped.map((subj) => (
            <Card key={subj.subjectTitle}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BookOpen className="size-5 text-royal-600" />
                  {subj.subjectTitle}
                </CardTitle>
                <CardDescription>{subj.chapters.size} chapter(s)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {Array.from(subj.chapters.entries()).map(([chapterName, mats]) => (
                  <div key={chapterName} className="rounded-2xl border bg-surface p-4">
                    <h3 className="font-heading text-sm font-bold text-navy-900">Chapter: {chapterName}</h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {mats.map((m) => (
                        <div
                          key={m._id}
                          className="flex items-center justify-between gap-3 rounded-xl border bg-white p-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <ContentTypeIcon type={m.contentType} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-navy-900">{m.title}</p>
                              <p className="text-xs text-slate-500">
                                {m.contentType} · {formatFileSize(m.fileSize)} · Views: {m.stats?.views ?? 0}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <StatusBadge status={m.status} />
                            <Button size="icon-sm" variant="outline" onClick={() => void openPreview(m)} aria-label="Preview">
                              <Eye className="size-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <MaterialPreviewDialog preview={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
