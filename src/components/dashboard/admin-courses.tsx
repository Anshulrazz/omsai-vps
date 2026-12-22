"use client";

import { useState } from "react";
import { BookOpen, LoaderCircle, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { COURSE_ICONS, CourseIcon } from "@/components/courses/course-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { durationLabel, feeRange, slugify } from "@/lib/utils";
import type { CourseDTO } from "@/types";
import { ImageUploadField } from "./image-upload-field";

type DraftCourse = {
  title: string;
  slug: string;
  code: string;
  shortDescription: string;
  description: string;
  category: string;
  learningAreas: string[];
  durationOptions: { label: string; months: number; fee: number }[];
  syllabus: { title: string; topicsText: string }[];
  learningOutcomesText: string;
  highlightsText: string;
  eligibility: string;
  thumbnail: string;
  icon: string;
  featured: boolean;
  order: number;
  isPublished: boolean;
};

function emptyDraft(defaultCategory: string): DraftCourse {
  return {
    title: "",
    slug: "",
    code: "",
    shortDescription: "",
    description: "",
    category: defaultCategory,
    learningAreas: [defaultCategory],
    durationOptions: [{ label: "6 Months", months: 6, fee: 2400 }],
    syllabus: [{ title: "Module 1", topicsText: "" }],
    learningOutcomesText: "",
    highlightsText: "",
    eligibility: "",
    thumbnail: "",
    icon: "monitor",
    featured: false,
    order: 50,
    isPublished: true,
  };
}

function toDraft(c: CourseDTO): DraftCourse {
  return {
    title: c.title,
    slug: c.slug,
    code: c.code,
    shortDescription: c.shortDescription,
    description: c.description,
    category: c.category,
    learningAreas: c.learningAreas ?? [c.category],
    durationOptions: c.durationOptions.map((d) => ({ ...d })),
    syllabus: (c.syllabus ?? []).map((m) => ({ title: m.title, topicsText: (m.topics ?? []).join("\n") })),
    learningOutcomesText: (c.learningOutcomes ?? []).join("\n"),
    highlightsText: (c.highlights ?? []).join("\n"),
    eligibility: c.eligibility ?? "",
    thumbnail: c.thumbnail ?? "",
    icon: c.icon ?? "monitor",
    featured: Boolean(c.featured),
    order: c.order ?? 100,
    isPublished: Boolean(c.isPublished),
  };
}

function lines(text: string) {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AdminCoursesManager({
  initialCourses,
  categories,
}: {
  initialCourses: CourseDTO[];
  categories: string[];
}) {
  const [courses, setCourses] = useState(initialCourses);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftCourse>(() => emptyDraft(categories[0] ?? "Computer Applications"));
  const [saving, setSaving] = useState(false);

  const visible = courses.filter((c) => {
    const needle = search.trim().toLowerCase();
    if (needle && !c.title.toLowerCase().includes(needle) && !c.code.toLowerCase().includes(needle)) return false;
    if (catFilter && c.category !== catFilter) return false;
    return true;
  });

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft(categories[0] ?? "Computer Applications"));
    setOpen(true);
  }

  function openEdit(c: CourseDTO) {
    setEditingId(c._id);
    setDraft(toDraft(c));
    setOpen(true);
  }

  async function saveCourse(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: draft.title,
      slug: draft.slug || slugify(draft.code || draft.title),
      code: draft.code,
      shortDescription: draft.shortDescription,
      description: draft.description,
      category: draft.category,
      learningAreas: draft.learningAreas.length ? draft.learningAreas : [draft.category],
      durationOptions: draft.durationOptions,
      syllabus: draft.syllabus
        .filter((m) => m.title.trim())
        .map((m) => ({ title: m.title.trim(), topics: lines(m.topicsText) })),
      learningOutcomes: lines(draft.learningOutcomesText),
      highlights: lines(draft.highlightsText),
      eligibility: draft.eligibility,
      thumbnail: draft.thumbnail,
      icon: draft.icon,
      featured: draft.featured,
      order: Number(draft.order) || 100,
      isPublished: draft.isPublished,
    };

    const res = editingId
      ? await apiFetch<CourseDTO>(`/api/admin/courses/${editingId}`, { method: "PATCH", json: payload })
      : await apiFetch<CourseDTO>("/api/admin/courses", { method: "POST", json: payload });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    if (editingId) {
      setCourses((prev) => prev.map((c) => (c._id === editingId ? res.data : c)));
      toast.success("Course updated");
    } else {
      setCourses((prev) => [...prev, res.data]);
      toast.success("Course created");
    }
    setOpen(false);
  }

  async function togglePublish(course: CourseDTO, next: boolean) {
    const res = await apiFetch<CourseDTO>(`/api/admin/courses/${course._id}`, {
      method: "PATCH",
      json: { isPublished: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setCourses((prev) => prev.map((c) => (c._id === course._id ? res.data : c)));
    toast.success(next ? `${course.code} published` : `${course.code} unpublished`);
  }

  async function deleteCourse(id: string) {
    const res = await apiFetch(`/api/admin/courses/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setCourses((prev) => prev.filter((c) => c._id !== id));
    toast.success("Course deleted");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Course Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage published courses, durations, fees, syllabi, and categories.
          </p>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus /> Add Course
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by course title or code…"
              className="pl-10"
            />
          </div>
          <div className="sm:col-span-5">
            <NativeSelect value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="No courses match"
          description="Adjust your search filter or add a new training programme."
        />
      ) : (
        <div className="grid gap-4">
          {visible.map((course) => (
            <Card key={course._id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <CourseIcon icon={course.icon} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent">{course.code}</Badge>
                      <Badge variant="default">{course.category}</Badge>
                      {course.featured && <Badge variant="royal">Popular</Badge>}
                    </div>
                    <h2 className="mt-1.5 font-heading text-lg font-bold text-navy-900">{course.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {durationLabel(course.durationOptions)} · <strong>{feeRange(course.durationOptions)}</strong> ·{" "}
                      {course.syllabus.length} syllabus module(s)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 self-end lg:self-center">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Switch checked={course.isPublished} onCheckedChange={(v) => togglePublish(course, v)} />
                    {course.isPublished ? "Published" : "Draft"}
                  </label>
                  <Button variant="outline" size="sm" onClick={() => openEdit(course)}>
                    <Pencil /> Edit
                  </Button>
                  <ConfirmDialog
                    title={`Delete ${course.code}?`}
                    description={`This will permanently remove "${course.title}" from the course directory.`}
                    onConfirm={() => deleteCourse(course._id)}
                    trigger={
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${course.code}`}>
                        <Trash2 className="size-4 text-red-600" />
                      </Button>
                    }
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingId ? `Edit ${draft.code}` : "Add New Course"}</DialogTitle>
            <DialogDescription>Configure course metadata, duration/fee options, and syllabus modules.</DialogDescription>
          </DialogHeader>

          <form onSubmit={saveCourse} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Course Title" htmlFor="c-title" required className="sm:col-span-2">
                <Input
                  id="c-title"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </Field>
              <Field label="Course Code" htmlFor="c-code" required>
                <Input
                  id="c-code"
                  required
                  value={draft.code}
                  onChange={(e) => {
                    const code = e.target.value;
                    setDraft((d) => ({ ...d, code, slug: editingId ? d.slug : slugify(code) }));
                  }}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="URL Slug" htmlFor="c-slug" required>
                <Input
                  id="c-slug"
                  required
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: slugify(e.target.value) })}
                />
              </Field>
              <Field label="Category" htmlFor="c-cat" required>
                <NativeSelect
                  id="c-cat"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Icon" htmlFor="c-icon">
                <NativeSelect
                  id="c-icon"
                  value={draft.icon}
                  onChange={(e) => setDraft({ ...draft, icon: e.target.value })}
                >
                  {Object.keys(COURSE_ICONS).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <Field label="Short Description" htmlFor="c-short" required>
              <Input
                id="c-short"
                required
                value={draft.shortDescription}
                onChange={(e) => setDraft({ ...draft, shortDescription: e.target.value })}
              />
            </Field>

            <Field label="Full Description" htmlFor="c-desc" required>
              <Textarea
                id="c-desc"
                required
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>

            {/* Duration & Fee Options */}
            <div className="space-y-3 rounded-xl border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-semibold text-navy-900">Duration &amp; Fee Options</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      durationOptions: [...d.durationOptions, { label: "1 Year", months: 12, fee: 4800 }],
                    }))
                  }
                >
                  <Plus /> Add Option
                </Button>
              </div>
              {draft.durationOptions.map((opt, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12">
                  <Input
                    className="sm:col-span-5"
                    placeholder="Label (e.g. 6 Months)"
                    value={opt.label}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        durationOptions: d.durationOptions.map((o, i) => (i === idx ? { ...o, label: e.target.value } : o)),
                      }))
                    }
                  />
                  <Input
                    className="sm:col-span-3"
                    type="number"
                    min={1}
                    placeholder="Months"
                    value={opt.months}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        durationOptions: d.durationOptions.map((o, i) =>
                          i === idx ? { ...o, months: Number(e.target.value) || 1 } : o,
                        ),
                      }))
                    }
                  />
                  <Input
                    className="sm:col-span-3"
                    type="number"
                    min={0}
                    placeholder="Fee (INR)"
                    value={opt.fee}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        durationOptions: d.durationOptions.map((o, i) =>
                          i === idx ? { ...o, fee: Number(e.target.value) || 0 } : o,
                        ),
                      }))
                    }
                  />
                  {draft.durationOptions.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="sm:col-span-1"
                      onClick={() =>
                        setDraft((d) => ({ ...d, durationOptions: d.durationOptions.filter((_, i) => i !== idx) }))
                      }
                    >
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {/* Syllabus Modules */}
            <div className="space-y-3 rounded-xl border bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-semibold text-navy-900">Syllabus Modules</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      syllabus: [...d.syllabus, { title: "", topicsText: "" }],
                    }))
                  }
                >
                  <Plus /> Add Module
                </Button>
              </div>
              {draft.syllabus.map((mod, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border bg-white p-3">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Module title (e.g. Tally)"
                      value={mod.title}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          syllabus: d.syllabus.map((m, i) => (i === idx ? { ...m, title: e.target.value } : m)),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDraft((d) => ({ ...d, syllabus: d.syllabus.filter((_, i) => i !== idx) }))}
                    >
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  </div>
                  <Textarea
                    className="min-h-20"
                    placeholder="Topics (one per line)"
                    value={mod.topicsText}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        syllabus: d.syllabus.map((m, i) => (i === idx ? { ...m, topicsText: e.target.value } : m)),
                      }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="What You Will Learn (one per line)" htmlFor="c-out">
                <Textarea
                  id="c-out"
                  value={draft.learningOutcomesText}
                  onChange={(e) => setDraft({ ...draft, learningOutcomesText: e.target.value })}
                />
              </Field>
              <Field label="Course Highlights (one per line)" htmlFor="c-high">
                <Textarea
                  id="c-high"
                  value={draft.highlightsText}
                  onChange={(e) => setDraft({ ...draft, highlightsText: e.target.value })}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Verified Eligibility (leave blank if not specified)" htmlFor="c-elig">
                <Input
                  id="c-elig"
                  value={draft.eligibility}
                  onChange={(e) => setDraft({ ...draft, eligibility: e.target.value })}
                />
              </Field>
              <Field label="Course Thumbnail (optional)" htmlFor="c-thumb">
                <ImageUploadField
                  folder="courses"
                  value={draft.thumbnail}
                  onUploaded={(a) => setDraft({ ...draft, thumbnail: a.url })}
                  onClear={() => setDraft({ ...draft, thumbnail: "" })}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-6 border-t pt-4">
              <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                <Switch checked={draft.isPublished} onCheckedChange={(v) => setDraft({ ...draft, isPublished: v })} />
                Published
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                <Switch checked={draft.featured} onCheckedChange={(v) => setDraft({ ...draft, featured: v })} />
                Show in Popular Courses
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-navy-900">Display Order</span>
                <Input
                  type="number"
                  className="w-24"
                  value={draft.order}
                  onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" />}
                {editingId ? "Save Changes" : "Create Course"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
