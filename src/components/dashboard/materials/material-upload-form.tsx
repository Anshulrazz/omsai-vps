"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import {
  MATERIAL_CONTENT_TYPES,
  type BatchDTO,
  type CourseDTO,
  type MaterialContentType,
  type MaterialStatus,
  type MaterialVisibility,
  type StudyMaterialDTO,
  type SubjectDTO,
} from "@/types";
import { FileDropzone, type UploadedFileMeta } from "./file-dropzone";

export function MaterialUploadForm({
  mode,
  courses,
  batches,
  subjects,
  categories,
  initialMaterial,
  redirectPath,
  onSaved,
  compact = false,
}: {
  mode: "admin" | "faculty";
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  batches: BatchDTO[];
  subjects: SubjectDTO[];
  categories: string[];
  initialMaterial?: StudyMaterialDTO | null;
  redirectPath?: string;
  onSaved?: (mat: StudyMaterialDTO) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const initialCourseId =
    initialMaterial?.courseId && typeof initialMaterial.courseId === "object"
      ? initialMaterial.courseId._id
      : (initialMaterial?.courseId as string) || courses[0]?._id || "";

  const initialSubjectId =
    initialMaterial?.subjectId && typeof initialMaterial.subjectId === "object"
      ? initialMaterial.subjectId._id
      : (initialMaterial?.subjectId as string) || "";

  const [title, setTitle] = useState(initialMaterial?.title ?? "");
  const [description, setDescription] = useState(initialMaterial?.description ?? "");
  const [contentType, setContentType] = useState<MaterialContentType>(
    initialMaterial?.contentType ?? "PDF Notes",
  );
  const [category, setCategory] = useState(initialMaterial?.category ?? (categories[0] || "Lecture Notes"));
  const [courseId, setCourseId] = useState(initialCourseId);
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [chapter, setChapter] = useState(initialMaterial?.chapter ?? "Unit 1 — Introduction");
  const [assignAllCourseBatches, setAssignAllCourseBatches] = useState(false);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>(
    initialMaterial?.batches?.map((b) => b._id) ?? [],
  );
  const [uploadedFile, setUploadedFile] = useState<UploadedFileMeta | null>(
    initialMaterial?.storageKey && initialMaterial.storageProvider !== "external"
      ? {
          fileName: initialMaterial.fileName,
          originalFileName: initialMaterial.originalFileName,
          mimeType: initialMaterial.mimeType,
          fileSize: initialMaterial.fileSize,
          storageProvider: initialMaterial.storageProvider,
          storageKey: initialMaterial.storageKey,
          fileUrl: initialMaterial.fileUrl,
        }
      : null,
  );
  const [externalVideoUrl, setExternalVideoUrl] = useState(initialMaterial?.externalVideoUrl ?? "");
  const [thumbnailUrl, setThumbnailUrl] = useState(initialMaterial?.thumbnailUrl ?? "");
  const [publicationDate, setPublicationDate] = useState(
    initialMaterial?.publicationDate
      ? new Date(initialMaterial.publicationDate).toISOString().slice(0, 16)
      : new Date().toISOString().slice(0, 16),
  );
  const [visibility, setVisibility] = useState<MaterialVisibility>(initialMaterial?.visibility ?? "batch_only");
  const [allowDownload, setAllowDownload] = useState(initialMaterial?.allowDownload ?? true);
  const [status, setStatus] = useState<MaterialStatus>(initialMaterial?.status ?? "published");
  const [additionalInstructions, setAdditionalInstructions] = useState(
    initialMaterial?.additionalInstructions ?? "",
  );
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [saving, setSaving] = useState(false);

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

  function toggleBatch(id: string) {
    setSelectedBatchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const uploadEndpoint = mode === "admin" ? "/api/admin/materials/upload" : "/api/faculty/materials/upload";
  const submitEndpoint = initialMaterial
    ? mode === "admin"
      ? `/api/admin/materials/${initialMaterial._id}`
      : `/api/faculty/materials/${initialMaterial._id}`
    : mode === "admin"
      ? "/api/admin/materials"
      : "/api/faculty/materials";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId) {
      toast.error("Please select a course.");
      return;
    }
    if (!assignAllCourseBatches && selectedBatchIds.length === 0) {
      toast.error("Please select at least one batch.");
      return;
    }
    if (!uploadedFile && !externalVideoUrl.trim()) {
      toast.error("Please upload a file or provide an external/YouTube video URL.");
      return;
    }

    setSaving(true);
    const res = await apiFetch<StudyMaterialDTO>(submitEndpoint, {
      method: initialMaterial ? "PATCH" : "POST",
      json: {
        title,
        description,
        additionalInstructions,
        contentType,
        category,
        courseId,
        subjectId: subjectId || null,
        chapter: chapter || "General",
        fileName: uploadedFile?.fileName ?? "",
        originalFileName: uploadedFile?.originalFileName ?? "",
        mimeType: uploadedFile?.mimeType ?? "",
        fileSize: uploadedFile?.fileSize ?? 0,
        storageProvider: uploadedFile ? uploadedFile.storageProvider : "external",
        storageKey: uploadedFile?.storageKey ?? "",
        fileUrl: uploadedFile?.fileUrl ?? "",
        thumbnailUrl,
        externalVideoUrl: externalVideoUrl.trim(),
        allowDownload,
        visibility,
        publicationDate: publicationDate ? new Date(publicationDate).toISOString() : undefined,
        status,
        batchIds: assignAllCourseBatches ? [] : selectedBatchIds,
        assignAllCourseBatches,
        notifyStudents,
      },
    });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success(initialMaterial ? "Study material updated." : "Study material uploaded and saved.");
    onSaved?.(res.data);
    if (redirectPath) {
      router.push(redirectPath);
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className={compact ? "space-y-4" : "space-y-6"}>
      <div className={compact ? "grid gap-4 lg:grid-cols-12" : "grid gap-6 lg:grid-cols-12"}>
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{initialMaterial ? "Edit Learning Resource" : "Content Details"}</CardTitle>
            <CardDescription>
              Organize materials cleanly under Course → Batch → Subject → Chapter.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Content Title *">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Introduction to Computers — Lecture Notes"
                required
              />
            </Field>

            <Field label="Short Description">
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of topics covered in this note, lecture, or exercise…"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Content Type *">
                <NativeSelect
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as MaterialContentType)}
                >
                  {MATERIAL_CONTENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <Field label="Category">
                <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Course *">
                <NativeSelect
                  value={courseId}
                  onChange={(e) => {
                    const nextCourse = e.target.value;
                    setCourseId(nextCourse);
                    setSubjectId("");
                    setSelectedBatchIds([]);
                    setAssignAllCourseBatches(false);
                  }}
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <Field label="Subject">
                <NativeSelect value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">General / All Subjects</option>
                  {courseSubjects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.subjectName} ({s.subjectCode})
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Field label="Topic / Chapter *">
              <Input
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="e.g., Chapter 2: Microsoft Excel Formulas"
                required
              />
            </Field>

            <Field label="Additional Instructions (optional)">
              <Textarea
                rows={2}
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="Lab practice steps, page numbers, or study guidance for students…"
              />
            </Field>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Batch Assignment &amp; Access</CardTitle>
              <CardDescription>
                {mode === "admin"
                  ? "Share with one batch, multiple batches, or all batches of this course."
                  : "Only batches assigned to you are available."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border bg-surface px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-navy-900">All Batches of Selected Course</p>
                  <p className="text-xs text-muted-foreground">Automatically includes every active batch in this course</p>
                </div>
                <Switch
                  checked={assignAllCourseBatches}
                  onCheckedChange={(v) => setAssignAllCourseBatches(Boolean(v))}
                />
              </div>

              {!assignAllCourseBatches && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 uppercase">Select Batches *</p>
                  {courseBatches.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
                      No batches found for this course.
                    </p>
                  ) : (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border p-2.5">
                      {courseBatches.map((b) => {
                        const checked = selectedBatchIds.includes(b._id);
                        return (
                          <label
                            key={b._id}
                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                              checked ? "bg-royal-50 text-navy-900" : "hover:bg-surface"
                            }`}
                          >
                            <span className="flex items-center gap-2 font-medium">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleBatch(b._id)}
                                className="size-4 accent-royal-600"
                              />
                              <span>{b.batchName}</span>
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {b.batchCode} ({formatTimeRange(b.startTime, b.endTime)})
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Content Status">
                  <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as MaterialStatus)}>
                    <option value="published">Published (Live)</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="archived">Archived</option>
                  </NativeSelect>
                </Field>

                <Field label="Visibility Scope">
                  <NativeSelect
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as MaterialVisibility)}
                  >
                    <option value="batch_only">Selected Batches Only</option>
                    {mode === "admin" && <option value="course_wide">Course-Wide Enrolled</option>}
                  </NativeSelect>
                </Field>
              </div>

              <Field label="Publication Date &amp; Time">
                <Input
                  type="datetime-local"
                  value={publicationDate}
                  onChange={(e) => setPublicationDate(e.target.value)}
                />
              </Field>

              <div className="flex items-center justify-between rounded-xl border px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-navy-900">Allow Student Download</p>
                  <p className="text-xs text-muted-foreground">Disable for view-only PDF notes or streamed videos</p>
                </div>
                <Switch checked={allowDownload} onCheckedChange={(v) => setAllowDownload(Boolean(v))} />
              </div>

              {!initialMaterial && (
                <div className="flex items-center justify-between rounded-xl border px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">Notify Batch Students</p>
                    <p className="text-xs text-muted-foreground">Send in-dashboard notification on publish</p>
                  </div>
                  <Switch checked={notifyStudents} onCheckedChange={(v) => setNotifyStudents(Boolean(v))} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>File Upload &amp; Video Source</CardTitle>
          <CardDescription>
            Upload a document, presentation, image, or recorded video lecture, or paste a YouTube / Vimeo link.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <FileDropzone
            endpoint={uploadEndpoint}
            value={uploadedFile}
            onUploaded={(meta) => setUploadedFile(meta)}
            onClear={() => setUploadedFile(null)}
          />

          <div className="space-y-4">
            <Field
              label="External Video URL (YouTube / Vimeo / Drive — optional)"
              hint="Example: https://www.youtube.com/watch?v=..."
            >
              <Input
                type="url"
                value={externalVideoUrl}
                onChange={(e) => setExternalVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </Field>

            <FileDropzone
              endpoint={uploadEndpoint}
              kind="thumbnail"
              accept=".jpg,.jpeg,.png,.webp"
              label="Custom Thumbnail Image (optional)"
              helperText="JPG, PNG, or WEBP up to 5 MB"
              value={
                thumbnailUrl
                  ? {
                      fileName: "thumbnail",
                      originalFileName: "Thumbnail Image",
                      mimeType: "image/jpeg",
                      fileSize: 0,
                      storageProvider: "local",
                      storageKey: "thumbnail",
                      fileUrl: thumbnailUrl,
                    }
                  : null
              }
              onUploaded={(meta) => {
                if (meta.thumbnailUrl) setThumbnailUrl(meta.thumbnailUrl);
              }}
              onClear={() => setThumbnailUrl("")}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" variant="accent" size="lg" disabled={saving}>
          {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
          {initialMaterial ? "Save Changes" : status === "published" ? "Publish Study Material" : "Save Study Material"}
        </Button>
      </div>
    </form>
  );
}
