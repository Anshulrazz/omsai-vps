"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Calendar,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  Film,
  GraduationCap,
  Layers,
  LoaderCircle,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { todayIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn, formatDate } from "@/lib/utils";
import type { AssignmentDTO, StudyMaterialDTO, SubjectDTO } from "@/types";
import { ContentTypeIcon, formatFileSize } from "./materials/material-helpers";
import { MaterialPreviewDialog, type PreviewSessionData } from "./materials/material-preview-dialog";

type ResourceMenu = "all" | "pdf" | "videos" | "assignments" | "recent" | "saved";

type StudentBatchSummary = {
  _id: string;
  batchName: string;
  batchCode: string;
  startTime: string;
  endTime: string;
  classroom: string;
  courseId?: { _id: string; title: string; code: string } | null;
  facultyId?: { _id: string; name: string; designation?: string } | null;
};

type SubjectCardItem = SubjectDTO & { materialCount?: number; chapterCount?: number };

export function StudentMaterialsView({
  initialTab = "all",
  embedded = false,
}: {
  initialTab?: ResourceMenu;
  embedded?: boolean;
}) {
  const [today] = useState(() => todayIST());
  const [menu, setMenu] = useState<ResourceMenu>(initialTab);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [batches, setBatches] = useState<StudentBatchSummary[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [subjects, setSubjects] = useState<SubjectCardItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [materials, setMaterials] = useState<StudyMaterialDTO[]>([]);
  const [assignments, setAssignments] = useState<AssignmentDTO[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "alpha">("newest");

  const [preview, setPreview] = useState<PreviewSessionData | null>(null);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);

  // Assignment submission modal
  const [submitTarget, setSubmitTarget] = useState<AssignmentDTO | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [answerNote, setAnswerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchAll = useCallback(async () => {
    const qs = new URLSearchParams();
    if (selectedBatchId) qs.set("batchId", selectedBatchId);
    if (selectedSubjectId) qs.set("subjectId", selectedSubjectId);
    if (typeFilter) qs.set("contentType", typeFilter);
    if (menu === "pdf" || menu === "videos" || menu === "recent" || menu === "saved") qs.set("tab", menu);
    if (search.trim()) qs.set("q", search.trim());
    qs.set("sort", sort);

    const subjQs = selectedBatchId ? `?batchId=${encodeURIComponent(selectedBatchId)}` : "";

    return Promise.all([
      apiFetch<{ materials: StudyMaterialDTO[]; activeBatches: StudentBatchSummary[] }>(
        `/api/student/materials?${qs.toString()}`,
      ),
      apiFetch<SubjectCardItem[]>(`/api/student/subjects${subjQs}`),
      apiFetch<AssignmentDTO[]>(`/api/student/assignments${subjQs}`),
    ]);
  }, [selectedBatchId, selectedSubjectId, typeFilter, menu, search, sort]);

  const reloadData = useCallback(async () => {
    setLoading(true);
    const [matRes, subjRes, assignRes] = await fetchAll();
    if (matRes.success) {
      setMaterials(matRes.data.materials);
      setBatches(matRes.data.activeBatches);
    }
    if (subjRes.success) setSubjects(subjRes.data);
    if (assignRes.success) setAssignments(assignRes.data);
    setLoading(false);
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    fetchAll().then(([matRes, subjRes, assignRes]) => {
      if (!active) return;
      if (matRes.success) {
        setMaterials(matRes.data.materials);
        setBatches(matRes.data.activeBatches);
      }
      if (subjRes.success) setSubjects(subjRes.data);
      if (assignRes.success) setAssignments(assignRes.data);
      setLoading(false);
      setIsRefreshing(false);
    });
    return () => {
      active = false;
    };
  }, [fetchAll]);

  const activeBatch = useMemo(() => {
    if (!batches.length) return null;
    return batches.find((b) => b._id === selectedBatchId) ?? batches[0]!;
  }, [batches, selectedBatchId]);

  const groupedByChapter = useMemo(() => {
    if (!selectedSubjectId) return null;
    const map = new Map<string, StudyMaterialDTO[]>();
    for (const m of materials) {
      const ch = m.chapter || "General";
      const list = map.get(ch) ?? [];
      list.push(m);
      map.set(ch, list);
    }
    return Array.from(map.entries());
  }, [materials, selectedSubjectId]);

  async function openMaterial(m: StudyMaterialDTO) {
    const res = await apiFetch<PreviewSessionData>(`/api/student/materials/${m._id}`);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setActivePreviewId(m._id);
    setPreview(res.data);
    void apiFetch(`/api/student/materials/${m._id}/access`, {
      method: "POST",
      json: { action: "Viewed", batchId: selectedBatchId || activeBatch?._id || null },
    });
  }

  async function toggleBookmark(m: StudyMaterialDTO) {
    const res = await apiFetch<{ materialId: string; bookmarked: boolean }>("/api/student/materials/bookmarks", {
      method: "POST",
      json: { materialId: m._id },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setMaterials((prev) => {
      const updated = prev.map((x) => (x._id === m._id ? { ...x, isBookmarked: res.data.bookmarked } : x));
      return menu === "saved" && !res.data.bookmarked ? updated.filter((x) => x._id !== m._id) : updated;
    });
    toast.success(res.data.bookmarked ? "Saved to bookmarks." : "Removed from saved materials.");
  }

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!submitTarget || !answerFile) {
      toast.error("Please select your PDF, DOCX, or image answer file.");
      return;
    }
    setSubmitting(true);
    const fd = new FormData();
    fd.append("file", answerFile);
    fd.append("studentNote", answerNote);
    const res = await fetch(`/api/student/assignments/${submitTarget._id}/submit`, {
      method: "POST",
      body: fd,
    }).then((r) => r.json());
    setSubmitting(false);

    if (!res.success) {
      toast.error(res?.error?.message || "Submission failed.");
      return;
    }
    toast.success(res.message || "Assignment submitted!");
    setSubmitTarget(null);
    setAnswerFile(null);
    setAnswerNote("");
    void reloadData();
  }

  const MENU_ITEMS: { key: ResourceMenu; label: string; icon: typeof BookOpen }[] = [
    { key: "all", label: "My Study Materials", icon: BookOpen },
    { key: "pdf", label: "PDF Notes", icon: FileText },
    { key: "videos", label: "Video Lectures", icon: Film },
    { key: "assignments", label: "Assignments", icon: ClipboardList },
    { key: "recent", label: "Recently Uploaded", icon: Sparkles },
    { key: "saved", label: "Saved Materials", icon: Bookmark },
  ];

  return (
    <div className="space-y-6">
      {/* Top Learning Resources Welcome Card */}
      {embedded ? (
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-semibold tracking-wider text-royal-600 uppercase">Learning Resources</p>
              <h2 className="mt-1 font-heading text-xl font-bold text-navy-900">
                Welcome to Your Learning Resources
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Access your notes, lectures, assignments, and practical learning materials in one place.
              </p>
            </div>
            {activeBatch && (
              <div className="flex flex-col gap-2 rounded-2xl border bg-surface px-4 py-3 text-xs sm:min-w-72">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-royal-600">{activeBatch.courseId?.title ?? "Active Batch"}</span>
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-navy-900 shadow-2xs">
                    {activeBatch.batchCode}
                  </span>
                </div>
                <p className="font-heading text-sm font-bold text-navy-900">{activeBatch.batchName}</p>
                <p className="text-slate-600">
                  {formatTimeRange(activeBatch.startTime, activeBatch.endTime)} · Faculty:{" "}
                  {activeBatch.facultyId?.name ?? "Institute Faculty"}
                </p>
                {batches.length > 1 && (
                  <NativeSelect
                    value={selectedBatchId || activeBatch._id}
                    onChange={(e) => {
                      setIsRefreshing(true);
                      setSelectedBatchId(e.target.value);
                      setSelectedSubjectId("");
                    }}
                    className="mt-1 h-9 bg-white text-xs"
                  >
                    {batches.map((b) => (
                      <option key={b._id} value={b._id}>
                        Switch Batch: {b.courseId?.code} — {b.batchName}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-lift sm:p-8">
          <div className="bg-grid-light pointer-events-none absolute inset-0" />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-semibold tracking-widest text-saffron-400 uppercase">Learning Resources</p>
              <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Welcome to Your Learning Resources</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-100">
                Access your notes, lectures, assignments, and practical learning materials in one place.
              </p>
            </div>

            {activeBatch && (
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-semibold text-saffron-300 uppercase">
                  <GraduationCap className="size-4" />
                  {activeBatch.courseId?.title ?? "Active Batch"}
                </div>
                <p className="mt-1 font-heading text-base font-bold text-white">{activeBatch.batchName}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy-100">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" /> {formatTimeRange(activeBatch.startTime, activeBatch.endTime)}
                  </span>
                  <span>Faculty: {activeBatch.facultyId?.name ?? "Institute Faculty"}</span>
                </p>
                {batches.length > 1 && (
                  <NativeSelect
                    value={selectedBatchId || activeBatch._id}
                    onChange={(e) => {
                      setIsRefreshing(true);
                      setSelectedBatchId(e.target.value);
                      setSelectedSubjectId("");
                    }}
                    className="mt-2.5 h-9 bg-white text-xs text-navy-900"
                  >
                    {batches.map((b) => (
                      <option key={b._id} value={b._id}>
                        Switch Batch: {b.courseId?.code} — {b.batchName}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Layout: Submenu + Main Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <Card className="p-2">
            <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = menu === item.key;
                return (
                  <li key={item.key} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsRefreshing(true);
                        setMenu(item.key);
                        setTypeFilter("");
                      }}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold whitespace-nowrap transition",
                        active ? "bg-navy-800 text-white shadow-xs" : "text-slate-600 hover:bg-surface hover:text-navy-900",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>

        <div className="space-y-6 lg:col-span-9">
          {!loading && batches.length === 0 ? (
            <EmptyState
              icon={<Layers />}
              title="No Active Batch Assigned Yet"
              description="Once an administrator assigns you to a training batch, your batch study notes, video lectures, and assignments will appear here."
            />
          ) : menu === "assignments" ? (
            /* Assignments Section */
            assignments.length === 0 ? (
              <EmptyState
                icon={<ClipboardList />}
                title="No Assignments Published Yet"
                description="Batch assignments and practical tasks shared by your faculty will appear here."
              />
            ) : (
              <div className="space-y-4">
                {assignments.map((a) => {
                  const sub = a.mySubmission;
                  const subj = a.subjectId && typeof a.subjectId === "object" ? a.subjectId : null;
                  const isOverdue = a.status === "published" && !sub && String(a.dueDate).slice(0, 10) < today;
                  return (
                    <Card key={a._id}>
                      <CardHeader>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-lg">{a.title}</CardTitle>
                            <CardDescription>
                              {subj?.subjectName ?? "General"} · Max Marks: {a.maximumMarks}
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={a.status} />
                            {sub && <StatusBadge status={sub.submissionStatus} />}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {a.description && <p className="text-sm text-slate-700">{a.description}</p>}
                        {a.instructions && (
                          <div className="rounded-xl border bg-surface p-3 text-xs text-slate-600">
                            <strong className="text-navy-900">Instructions:</strong> {a.instructions}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3.5 text-royal-600" /> Issued: {formatDate(a.issueDate)}
                          </span>
                          <span className={cn("inline-flex items-center gap-1 font-semibold", isOverdue ? "text-red-600" : "text-navy-900")}>
                            <Clock className={cn("size-3.5", isOverdue ? "text-red-600" : "text-saffron-600")} /> Due:{" "}
                            {formatDate(a.dueDate)} {isOverdue ? "(Overdue)" : ""}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                          {a.attachments.map((att, idx) => (
                            <Button key={att.fileName + idx} asChild size="sm" variant="outline">
                              <a href={att.url}>
                                <Download className="size-3.5" /> {att.originalFileName}
                              </a>
                            </Button>
                          ))}
                          {a.status === "published" && (
                            <Button
                              size="sm"
                              variant="accent"
                              className="ml-auto"
                              onClick={() => setSubmitTarget(a)}
                            >
                              <Upload className="size-3.5" /> {sub ? "Replace Submission" : "Submit Answer"}
                            </Button>
                          )}
                        </div>
                        {sub && (
                          <div className="rounded-xl border border-royal-100 bg-royal-50/50 p-3 text-xs">
                            <p className="font-semibold text-navy-900">
                              Your Submission ({formatDate(sub.submittedAt)})
                              {sub.marksAwarded !== null && ` · Marks Awarded: ${sub.marksAwarded}/${a.maximumMarks}`}
                            </p>
                            {sub.facultyRemarks && (
                              <p className="mt-1 text-slate-600">Faculty Remarks: {sub.facultyRemarks}</p>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )
          ) : (
            /* Study Materials & Subject Explorer */
            <div className="space-y-6">
              {/* Subject Cards on main Study Materials view */}
              {menu === "all" && subjects.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-sm font-bold tracking-wide text-slate-600 uppercase">
                      Subjects in Your Course
                    </h2>
                    {selectedSubjectId && (
                      <Button size="sm" variant="ghost" onClick={() => setSelectedSubjectId("")}>
                        Show All Subjects
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {subjects.map((s) => {
                      const active = selectedSubjectId === s._id;
                      return (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => setSelectedSubjectId(active ? "" : s._id)}
                          className={cn(
                            "rounded-2xl border p-4 text-left transition",
                            active
                              ? "border-royal-600 bg-royal-50/70 shadow-xs"
                              : "bg-white hover:border-royal-300 hover:shadow-xs",
                          )}
                        >
                          <p className="font-heading text-sm font-bold text-navy-900">{s.subjectName}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {s.materialCount ?? 0} resource(s) · {s.chapterCount ?? 0} chapter(s)
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Search, Filter & Sort Controls */}
              <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
                  <div className="relative sm:col-span-6">
                    <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by title, subject, chapter…"
                      className="pl-10"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <NativeSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                      <option value="">All Resource Types</option>
                      <option value="PDF Notes">PDF Notes</option>
                      <option value="Video Lectures">Video Lectures</option>
                      <option value="YouTube Videos">YouTube Videos</option>
                      <option value="Study Documents">Study Documents</option>
                      <option value="PowerPoint Presentations">Presentations (PPT)</option>
                      <option value="Word Documents">Word Documents</option>
                      <option value="Excel Documents">Excel Documents</option>
                      <option value="Practical Exercises">Practical Exercises</option>
                      <option value="Images">Images</option>
                    </NativeSelect>
                  </div>
                  <div className="sm:col-span-3">
                    <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as "newest" | "oldest" | "alpha")}>
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="alpha">Alphabetical (A–Z)</option>
                    </NativeSelect>
                  </div>
                </CardContent>
              </Card>

              {loading || isRefreshing ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-44 animate-pulse rounded-2xl border bg-white/70 p-5" />
                  ))}
                </div>
              ) : materials.length === 0 ? (
                <EmptyState
                  icon={<BookOpen />}
                  title={menu === "saved" ? "No Saved Materials Yet" : "No Study Materials Found"}
                  description={
                    menu === "saved"
                      ? "Bookmark useful PDF notes or video lectures to access them quickly here."
                      : "Try another search term or check back once your faculty publishes new batch resources."
                  }
                />
              ) : groupedByChapter ? (
                <div className="space-y-6">
                  {groupedByChapter.map(([chapter, chMaterials]) => (
                    <div key={chapter} className="space-y-3">
                      <h3 className="font-heading text-base font-bold text-navy-900">Chapter: {chapter}</h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {chMaterials.map((m) => (
                          <MaterialCard
                            key={m._id}
                            m={m}
                            onOpen={() => void openMaterial(m)}
                            onBookmark={() => void toggleBookmark(m)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {materials.map((m) => (
                    <MaterialCard
                      key={m._id}
                      m={m}
                      onOpen={() => void openMaterial(m)}
                      onBookmark={() => void toggleBookmark(m)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <MaterialPreviewDialog
        preview={preview}
        onClose={() => setPreview(null)}
        onVideoProgress={(action, watchProgressSeconds, durationSeconds) => {
          if (!activePreviewId) return;
          void apiFetch(`/api/student/materials/${activePreviewId}/access`, {
            method: "POST",
            json: { action, watchProgressSeconds, durationSeconds, batchId: selectedBatchId || activeBatch?._id || null },
          });
        }}
      />

      {/* Submit Assignment Answer Dialog */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(v) => !v && setSubmitTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Assignment Answer</DialogTitle>
            <DialogDescription>{submitTarget?.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitAnswer} className="space-y-4">
            <Field label="Upload PDF, DOCX, or Image Answer *">
              <Input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setAnswerFile(e.target.files?.[0] ?? null)}
                required
              />
              {answerFile && (
                <p className="mt-1 text-xs text-slate-600">
                  Selected: <strong>{answerFile.name}</strong> ({formatFileSize(answerFile.size)})
                </p>
              )}
            </Field>
            <Field label="Student Note (optional)">
              <Textarea
                rows={3}
                value={answerNote}
                onChange={(e) => setAnswerNote(e.target.value)}
                placeholder="Any remarks or notes for your faculty…"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSubmitTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={submitting}>
                {submitting && <LoaderCircle className="size-4 animate-spin" />}
                Submit Assignment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MaterialCard({
  m,
  onOpen,
  onBookmark,
}: {
  m: StudyMaterialDTO;
  onOpen: () => void;
  onBookmark: () => void;
}) {
  const subj = m.subjectId && typeof m.subjectId === "object" ? m.subjectId : null;
  const uploader = m.uploadedBy && typeof m.uploadedBy === "object" ? m.uploadedBy : null;

  return (
    <Card className="flex flex-col justify-between p-5 transition hover:border-royal-200 hover:shadow-soft">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {m.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.thumbnailUrl} alt={m.title} className="size-12 shrink-0 rounded-xl border object-cover" />
            ) : (
              <ContentTypeIcon type={m.contentType} />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-royal-600 uppercase">
                {m.contentType} {subj ? `· ${subj.subjectName}` : ""}
              </p>
              <h3 className="mt-0.5 line-clamp-2 font-heading text-base font-semibold text-navy-900">{m.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onBookmark}
            aria-label={m.isBookmarked ? "Remove bookmark" : "Save material"}
            className={cn(
              "rounded-lg p-1.5 transition",
              m.isBookmarked ? "bg-saffron-50 text-saffron-600" : "text-slate-400 hover:bg-surface hover:text-navy-900",
            )}
          >
            <Bookmark className={cn("size-4", m.isBookmarked && "fill-current")} />
          </button>
        </div>

        {m.description && <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">{m.description}</p>}

        <p className="mt-3 text-[11px] text-slate-500">
          Chapter: <strong>{m.chapter}</strong>
          {m.fileSize > 0 ? ` · ${formatFileSize(m.fileSize)}` : ""}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-400">
          By {uploader?.fullName ?? "Faculty"} · {formatDate(m.publicationDate)}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
        <Button size="sm" variant="default" onClick={onOpen}>
          <Eye className="size-3.5" /> View
        </Button>
        {m.allowDownload && m.storageProvider !== "external" && (
          <Button asChild size="sm" variant="outline">
            <a href={`/api/student/materials/${m._id}/download`}>
              <Download className="size-3.5" /> Download
            </a>
          </Button>
        )}
      </div>
    </Card>
  );
}
