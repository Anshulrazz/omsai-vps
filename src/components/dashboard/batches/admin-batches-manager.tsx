"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CalendarClock,
  Clock,
  Layers,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DAYS_OF_WEEK,
  formatISTDate,
  formatStudentCode,
  formatTime12h,
  formatTimeRange,
  getBatchAvailability,
} from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { BatchAssignmentDTO, BatchConfigDTO, BatchDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

export function AdminBatchesManager({
  initialBatches,
  courses,
  faculty,
  initialConfig,
}: {
  initialBatches: BatchDTO[];
  courses: CourseRef[];
  faculty: FacultyRef[];
  initialConfig: BatchConfigDTO;
}) {
  const [batches, setBatches] = useState<BatchDTO[]>(initialBatches);
  const [config, setConfig] = useState<BatchConfigDTO>(initialConfig);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Edit batch modal
  const [editing, setEditing] = useState<BatchDTO | null>(null);
  const [editDraft, setEditDraft] = useState({
    batchName: "",
    batchCode: "",
    courseId: "",
    startTime: "08:00",
    endTime: "09:00",
    facultyId: "",
    classroom: "",
    capacity: 20,
    daysOfWeek: [] as string[],
    status: "active" as "active" | "inactive",
    changeReason: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Batch students modal
  const [viewStudentsBatch, setViewStudentsBatch] = useState<BatchDTO | null>(null);
  const [batchStudents, setBatchStudents] = useState<BatchAssignmentDTO[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Customize default slots modal
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [slotsDraft, setSlotsDraft] = useState<BatchConfigDTO>(initialConfig);
  const [savingSlots, setSavingSlots] = useState(false);

  const visible = batches.filter((b) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !b.batchName.toLowerCase().includes(q) &&
      !b.batchCode.toLowerCase().includes(q) &&
      !b.classroom.toLowerCase().includes(q)
    ) {
      return false;
    }
    const cId = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
    if (courseFilter && cId !== courseFilter) return false;
    if (statusFilter && b.status !== statusFilter) return false;
    return true;
  });

  const activeBatchesCount = batches.filter((b) => b.status === "active").length;
  const totalCapacity = batches.reduce((acc, b) => acc + (b.status === "active" ? b.capacity : 0), 0);
  const totalAssigned = batches.reduce((acc, b) => acc + (b.status === "active" ? b.assignedCount : 0), 0);
  const fullBatchesCount = batches.filter((b) => b.status === "active" && b.assignedCount >= b.capacity).length;

  function openEdit(b: BatchDTO) {
    setEditing(b);
    setEditDraft({
      batchName: b.batchName,
      batchCode: b.batchCode,
      courseId: typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? ""),
      startTime: b.startTime,
      endTime: b.endTime,
      facultyId: typeof b.facultyId === "object" && b.facultyId ? b.facultyId._id : String(b.facultyId ?? ""),
      classroom: b.classroom,
      capacity: b.capacity,
      daysOfWeek: [...b.daysOfWeek],
      status: b.status,
      changeReason: "",
    });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    const res = await apiFetch<BatchDTO>(`/api/admin/batches/${editing._id}`, {
      method: "PATCH",
      json: {
        ...editDraft,
        facultyId: editDraft.facultyId || null,
      },
    });
    setSavingEdit(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setBatches((prev) => prev.map((b) => (b._id === editing._id ? res.data : b)));
    setEditing(null);
    toast.success("Batch updated");
  }

  async function deleteBatch(id: string) {
    const res = await apiFetch(`/api/admin/batches/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setBatches((prev) => prev.filter((b) => b._id !== id));
    toast.success("Batch deleted");
  }

  async function openStudentsModal(b: BatchDTO) {
    setViewStudentsBatch(b);
    setLoadingStudents(true);
    const res = await apiFetch<BatchAssignmentDTO[]>(`/api/admin/batches/${b._id}/students`);
    if (res.success) setBatchStudents(res.data);
    else toast.error(res.error.message);
    setLoadingStudents(false);
  }

  async function saveSlots(e: React.FormEvent) {
    e.preventDefault();
    setSavingSlots(true);
    const res = await apiFetch<BatchConfigDTO>("/api/admin/batch-slots", {
      method: "PUT",
      json: slotsDraft,
    });
    setSavingSlots(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setConfig(res.data);
    setSlotsDraft(res.data);
    setSlotsOpen(false);
    toast.success("Default hourly batch timings updated");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">All Training Batches</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Operating hours: {formatTime12h(config.openingTime)} – {formatTime12h(config.closingTime)} IST ·{" "}
            {config.defaultSlots.length} configured hourly slots.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setSlotsDraft(config);
              setSlotsOpen(true);
            }}
          >
            <Settings2 /> Customize Timings
          </Button>
          <Button asChild variant="outline">
            <Link href="/admin/batches/timetable">
              <CalendarClock /> Timetable
            </Link>
          </Button>
          <Button asChild variant="accent">
            <Link href="/admin/batches/create">
              <Plus /> Create Batch
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Batches", value: batches.length, sub: `${activeBatchesCount} active`, icon: Layers, tone: "bg-navy-50 text-navy-700" },
          { label: "Assigned Seats", value: totalAssigned, sub: `${Math.max(0, totalCapacity - totalAssigned)} seats available`, icon: Users, tone: "bg-royal-50 text-royal-600" },
          { label: "Total Active Capacity", value: totalCapacity, sub: "Across active batches", icon: Clock, tone: "bg-green-50 text-green-700" },
          { label: "Batches at Full Capacity", value: fullBatchesCount, sub: "Cannot accept more students", icon: UserCheck, tone: "bg-amber-50 text-amber-700" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{kpi.label}</p>
                  <p className="mt-1.5 font-heading text-2xl font-extrabold text-navy-900">{kpi.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
                </div>
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", kpi.tone)}>
                  <Icon className="size-5" aria-hidden />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch name, code, or lab/room…"
              className="pl-10"
            />
          </div>
          <div className="sm:col-span-4">
            <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="sm:col-span-3">
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {/* Batch Cards */}
      {visible.length === 0 ? (
        <EmptyState
          icon={<CalendarClock />}
          title="No batches found"
          description="Create a custom batch or generate all 10 default hourly slots (08:00 AM – 06:00 PM)."
          action={
            <Button asChild variant="accent">
              <Link href="/admin/batches/create">
                <Plus /> Create Batch
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((b) => {
            const avail = getBatchAvailability({
              status: b.status,
              capacity: b.capacity,
              assignedCount: b.assignedCount,
            });
            const course = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
            const fac = typeof b.facultyId === "object" && b.facultyId ? b.facultyId : null;
            return (
              <Card key={b._id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold tracking-wider text-royal-600 uppercase">
                        {course?.code ?? "Course"} · {b.batchCode}
                      </span>
                      <h2 className="mt-1 font-heading text-lg font-bold text-navy-900">{b.batchName}</h2>
                    </div>
                    <StatusBadge status={avail.availabilityStatus} />
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
                    <p className="flex items-center gap-2 font-medium text-navy-900">
                      <Clock className="size-4 shrink-0 text-saffron-600" />
                      {formatTimeRange(b.startTime, b.endTime)}
                    </p>
                    <p className="flex items-center gap-2">
                      <UserCheck className="size-4 shrink-0 text-royal-600" />
                      {fac ? fac.name : "Faculty Not Assigned"}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-navy-600" />
                      {b.classroom}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Days: {b.daysOfWeek.map((d) => d.slice(0, 3)).join(", ")}
                    </p>
                  </div>

                  {/* Capacity progress */}
                  <div className="mt-5 rounded-xl bg-surface p-3.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-navy-900">
                        {b.assignedCount} / {b.capacity} Students
                      </span>
                      <span className="text-muted-foreground">{avail.availableSeats} seat(s) left</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          avail.availabilityStatus === "full"
                            ? "bg-red-600"
                            : avail.availabilityStatus === "almost-full"
                              ? "bg-amber-500"
                              : avail.availabilityStatus === "inactive"
                                ? "bg-slate-400"
                                : "bg-green-600",
                        )}
                        style={{ width: `${avail.occupancyPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                    <div className="flex gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openStudentsModal(b)}>
                        <Users /> Students
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/admin/batches/assign?batchId=${b._id}`}>
                          <UserPlus /> Assign
                        </Link>
                      </Button>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(b)} aria-label={`Edit ${b.batchName}`}>
                        <Pencil className="size-4" />
                      </Button>
                      <ConfirmDialog
                        title={`Delete ${b.batchName}?`}
                        description="Batches with active assigned students cannot be deleted until students are transferred or removed."
                        onConfirm={() => deleteBatch(b._id)}
                        trigger={
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${b.batchName}`}>
                            <Trash2 className="size-4 text-red-600" />
                          </Button>
                        }
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Batch Dialog */}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Batch: {editing?.batchCode}</DialogTitle>
            <DialogDescription>
              Changing timing, faculty, or classroom automatically logs history and notifies assigned students.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Batch Name" htmlFor="eb-name" required>
                <Input
                  id="eb-name"
                  required
                  value={editDraft.batchName}
                  onChange={(e) => setEditDraft({ ...editDraft, batchName: e.target.value })}
                />
              </Field>
              <Field label="Batch Code" htmlFor="eb-code" required>
                <Input
                  id="eb-code"
                  required
                  value={editDraft.batchCode}
                  onChange={(e) => setEditDraft({ ...editDraft, batchCode: e.target.value.toUpperCase() })}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Course" htmlFor="eb-course" required>
                <NativeSelect
                  id="eb-course"
                  value={editDraft.courseId}
                  onChange={(e) => setEditDraft({ ...editDraft, courseId: e.target.value })}
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Faculty / Instructor" htmlFor="eb-fac">
                <NativeSelect
                  id="eb-fac"
                  value={editDraft.facultyId}
                  onChange={(e) => setEditDraft({ ...editDraft, facultyId: e.target.value })}
                >
                  <option value="">Not Assigned</option>
                  {faculty.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Start Time" htmlFor="eb-start" required>
                <Input
                  id="eb-start"
                  type="time"
                  required
                  value={editDraft.startTime}
                  onChange={(e) => setEditDraft({ ...editDraft, startTime: e.target.value })}
                />
              </Field>
              <Field label="End Time" htmlFor="eb-end" required>
                <Input
                  id="eb-end"
                  type="time"
                  required
                  value={editDraft.endTime}
                  onChange={(e) => setEditDraft({ ...editDraft, endTime: e.target.value })}
                />
              </Field>
              <Field label="Classroom / Lab" htmlFor="eb-room" required>
                <Input
                  id="eb-room"
                  required
                  value={editDraft.classroom}
                  onChange={(e) => setEditDraft({ ...editDraft, classroom: e.target.value })}
                />
              </Field>
              <Field label="Max Capacity" htmlFor="eb-cap" required>
                <Input
                  id="eb-cap"
                  type="number"
                  min={Math.max(1, editing?.assignedCount ?? 1)}
                  required
                  value={editDraft.capacity}
                  onChange={(e) => setEditDraft({ ...editDraft, capacity: Number(e.target.value) || 1 })}
                />
              </Field>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-navy-800">Batch Days</p>
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const active = editDraft.daysOfWeek.includes(day);
                  return (
                    <button
                      type="button"
                      key={day}
                      onClick={() =>
                        setEditDraft((d) => ({
                          ...d,
                          daysOfWeek: active ? d.daysOfWeek.filter((x) => x !== day) : [...d.daysOfWeek, day],
                        }))
                      }
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                        active ? "border-navy-800 bg-navy-800 text-white" : "bg-white text-slate-600",
                      )}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Reason for Update (notified to students)" htmlFor="eb-reason">
                <Input
                  id="eb-reason"
                  placeholder="Optional note for student notification"
                  value={editDraft.changeReason}
                  onChange={(e) => setEditDraft({ ...editDraft, changeReason: e.target.value })}
                />
              </Field>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                  <Switch
                    checked={editDraft.status === "active"}
                    onCheckedChange={(v) => setEditDraft({ ...editDraft, status: v ? "active" : "inactive" })}
                  />
                  Batch Active
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingEdit}>
                {savingEdit && <LoaderCircle className="animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Batch Students Dialog */}
      <Dialog open={viewStudentsBatch !== null} onOpenChange={(o) => !o && setViewStudentsBatch(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewStudentsBatch?.batchName} — Assigned Students</DialogTitle>
            <DialogDescription>
              {viewStudentsBatch ? formatTimeRange(viewStudentsBatch.startTime, viewStudentsBatch.endTime) : ""} ·{" "}
              {viewStudentsBatch?.classroom}
            </DialogDescription>
          </DialogHeader>
          {loadingStudents ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading students…
            </div>
          ) : batchStudents.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title="No students assigned yet"
              description="Assign eligible students to this batch from the Assign Students workspace."
              action={
                viewStudentsBatch && (
                  <Button asChild variant="accent">
                    <Link href={`/admin/batches/assign?batchId=${viewStudentsBatch._id}`}>Assign Students</Link>
                  </Button>
                )
              }
            />
          ) : (
            <div className="space-y-2.5">
              {batchStudents.map((a) => {
                const stu = typeof a.studentId === "object" && a.studentId ? a.studentId : null;
                return (
                  <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-surface p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-navy-900">
                        {stu?.fullName ?? "Student"}{" "}
                        <span className="ml-1 text-xs font-normal text-royal-600">
                          ({stu ? formatStudentCode(stu) : ""})
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {stu?.phone} · Joined {formatISTDate(a.joiningDate)}
                      </p>
                    </div>
                    <StatusBadge status={a.assignmentStatus} />
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Customize Default Hourly Slots Dialog */}
      <Dialog open={slotsOpen} onOpenChange={setSlotsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Default Operating Hours &amp; Hourly Slots</DialogTitle>
            <DialogDescription>
              Modify default institute opening/closing hours and slot presets used when creating batches.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveSlots} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Opening Time" htmlFor="sl-open" required>
                <Input
                  id="sl-open"
                  type="time"
                  required
                  value={slotsDraft.openingTime}
                  onChange={(e) => setSlotsDraft({ ...slotsDraft, openingTime: e.target.value })}
                />
              </Field>
              <Field label="Closing Time" htmlFor="sl-close" required>
                <Input
                  id="sl-close"
                  type="time"
                  required
                  value={slotsDraft.closingTime}
                  onChange={(e) => setSlotsDraft({ ...slotsDraft, closingTime: e.target.value })}
                />
              </Field>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-navy-900">Configured Time Slots</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSlotsDraft((d) => ({
                      ...d,
                      defaultSlots: [
                        ...d.defaultSlots,
                        { label: `Batch ${d.defaultSlots.length + 1}`, startTime: "18:00", endTime: "19:00" },
                      ],
                    }))
                  }
                >
                  <Plus /> Add Slot
                </Button>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {slotsDraft.defaultSlots.map((slot, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <Input
                      className="sm:col-span-5"
                      value={slot.label}
                      onChange={(e) =>
                        setSlotsDraft((d) => ({
                          ...d,
                          defaultSlots: d.defaultSlots.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)),
                        }))
                      }
                    />
                    <Input
                      type="time"
                      className="sm:col-span-3"
                      value={slot.startTime}
                      onChange={(e) =>
                        setSlotsDraft((d) => ({
                          ...d,
                          defaultSlots: d.defaultSlots.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s)),
                        }))
                      }
                    />
                    <Input
                      type="time"
                      className="sm:col-span-3"
                      value={slot.endTime}
                      onChange={(e) =>
                        setSlotsDraft((d) => ({
                          ...d,
                          defaultSlots: d.defaultSlots.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s)),
                        }))
                      }
                    />
                    {slotsDraft.defaultSlots.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="sm:col-span-1"
                        onClick={() =>
                          setSlotsDraft((d) => ({
                            ...d,
                            defaultSlots: d.defaultSlots.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2 className="size-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setSlotsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingSlots}>
                {savingSlots && <LoaderCircle className="animate-spin" />}
                Save Timings
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
