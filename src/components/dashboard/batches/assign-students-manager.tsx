"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, LoaderCircle, Search, UserCheck, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { BatchDTO } from "@/types";
import type { CourseRef } from "@/services/batch-page-data";

type StudentWithApps = {
  _id: string;
  studentCode: string;
  fullName: string;
  phone: string;
  email: string;
  status: "active" | "inactive";
  applications: {
    _id: string;
    applicationStatus: string;
    courseId: { _id: string; title: string; code: string } | null;
  }[];
};

type AvailabilityBatch = BatchDTO & {
  availabilityLabel: string;
  hasConflict: boolean;
  conflictReason: string;
};

export function AssignStudentsManager({
  courses,
  batches,
  initialBatchId = "",
}: {
  courses: CourseRef[];
  batches: BatchDTO[];
  initialBatchId?: string;
}) {
  const [tab, setTab] = useState<"single" | "bulk">("single");
  const [students, setStudents] = useState<StudentWithApps[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentQuery, setStudentQuery] = useState("");

  // Single assignment state
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState(initialBatchId);
  const [availability, setAvailability] = useState<AvailabilityBatch[]>([]);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [joiningDate, setJoiningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignmentStatus, setAssignmentStatus] = useState<"active" | "suspended">("active");
  const [adminRemarks, setAdminRemarks] = useState("");
  const [overrideConflict, setOverrideConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Bulk assignment state
  const [bulkCourseId, setBulkCourseId] = useState(() => {
    const b = batches.find((x) => x._id === initialBatchId);
    if (b && typeof b.courseId === "object" && b.courseId) return b.courseId._id;
    return courses[0]?._id ?? "";
  });
  const [bulkBatchId, setBulkBatchId] = useState(initialBatchId);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkJoiningDate, setBulkJoiningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bulkRemarks, setBulkRemarks] = useState("");
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ assignedCount: number; failed: { studentId: string; reason: string }[] } | null>(null);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ limit: "200", status: "active", includeApplications: "true" });
    if (studentQuery.trim()) sp.set("q", studentQuery.trim());
    apiFetch<StudentWithApps[]>(`/api/admin/students?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setStudents(res.data);
      setLoadingStudents(false);
    });
    return () => {
      active = false;
    };
  }, [studentQuery]);

  const selectedStudent = students.find((s) => s._id === selectedStudentId) ?? null;

  const eligibleCourses = useMemo(() => {
    if (!selectedStudent) return [];
    const seen = new Set<string>();
    const list: { _id: string; title: string; code: string; status: string }[] = [];
    for (const app of selectedStudent.applications ?? []) {
      if (app.courseId && !seen.has(app.courseId._id)) {
        seen.add(app.courseId._id);
        list.push({ ...app.courseId, status: app.applicationStatus });
      }
    }
    return list;
  }, [selectedStudent]);

  // Fetch real-time availability + schedule conflicts for selected student & course
  useEffect(() => {
    if (!selectedCourseId) {
      return;
    }
    let active = true;
    const sp = new URLSearchParams({ courseId: selectedCourseId });
    if (selectedStudentId) sp.set("studentId", selectedStudentId);
    apiFetch<AvailabilityBatch[]>(`/api/admin/batches/availability?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setAvailability(res.data);
      setLoadingAvail(false);
    });
    return () => {
      active = false;
    };
  }, [selectedCourseId, selectedStudentId]);

  function chooseStudent(s: StudentWithApps) {
    setSelectedStudentId(s._id);
    const firstCourse = s.applications?.[0]?.courseId?._id ?? "";
    setSelectedCourseId(firstCourse);
    setSelectedBatchId("");
    setOverrideConflict(false);
    if (firstCourse) setLoadingAvail(true);
    else setAvailability([]);
  }

  const chosenBatch = availability.find((b) => b._id === selectedBatchId) ?? null;

  async function submitSingle(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId || !selectedCourseId || !selectedBatchId) {
      toast.error("Select a student, course, and batch.");
      return;
    }
    setSubmitting(true);
    const res = await apiFetch("/api/admin/batches/assign", {
      method: "POST",
      json: {
        studentId: selectedStudentId,
        courseId: selectedCourseId,
        batchId: selectedBatchId,
        joiningDate,
        assignmentStatus,
        adminRemarks,
        overrideConflict,
      },
    });
    setSubmitting(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Student assigned to batch!");
    setAdminRemarks("");
    setOverrideConflict(false);
    setLoadingAvail(true);
    const sp = new URLSearchParams({ courseId: selectedCourseId, studentId: selectedStudentId });
    const availRes = await apiFetch<AvailabilityBatch[]>(`/api/admin/batches/availability?${sp.toString()}`);
    if (availRes.success) setAvailability(availRes.data);
    setLoadingAvail(false);
  }

  // Bulk eligible students for bulkCourseId
  const bulkEligibleStudents = useMemo(() => {
    return students.filter((s) => s.applications?.some((a) => a.courseId?._id === bulkCourseId));
  }, [students, bulkCourseId]);

  const bulkCourseBatches = useMemo(() => {
    return batches.filter((b) => {
      const cId = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
      return cId === bulkCourseId && b.status === "active";
    });
  }, [batches, bulkCourseId]);

  async function submitBulk(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkBatchId || bulkSelectedIds.length === 0) {
      toast.error("Select a batch and at least one student.");
      return;
    }
    setBulkSubmitting(true);
    const res = await apiFetch<{ assigned: unknown[]; failed: { studentId: string; reason: string }[] }>(
      "/api/admin/batches/assign",
      {
        method: "POST",
        json: {
          studentIds: bulkSelectedIds,
          courseId: bulkCourseId,
          batchId: bulkBatchId,
          joiningDate: bulkJoiningDate,
          assignmentStatus: "active",
          adminRemarks: bulkRemarks,
        },
      },
    );
    setBulkSubmitting(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setBulkResult({ assignedCount: res.data.assigned.length, failed: res.data.failed });
    toast.success(res.message || "Bulk assignment complete");
    setBulkSelectedIds([]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Assign Students to Batches</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Assign individual students or multiple eligible students at once with live capacity and conflict checks.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/admin/batches/records">View Student Batch Directory</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("single")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            tab === "single" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <UserPlus className="size-4" /> Individual Assignment
        </button>
        <button
          type="button"
          onClick={() => setTab("bulk")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            tab === "bulk" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <Users className="size-4" /> Bulk Assignment
        </button>
      </div>

      {tab === "single" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Step 1: Search & Select Student */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>1. Select Student</CardTitle>
              <CardDescription>Search by name, mobile number, or Student ID.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Name, 10-digit mobile, or OMS-2026-..."
                  className="pl-10"
                />
              </div>

              {loadingStudents ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading students…
                </div>
              ) : students.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No matching active students found.</p>
              ) : (
                <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {students.map((s) => {
                    const active = s._id === selectedStudentId;
                    return (
                      <li key={s._id}>
                        <button
                          type="button"
                          onClick={() => chooseStudent(s)}
                          className={cn(
                            "w-full rounded-xl border p-3.5 text-left transition",
                            active
                              ? "border-royal-600 bg-royal-50/70 ring-2 ring-royal-100"
                              : "bg-white hover:border-navy-200",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading text-sm font-bold text-navy-900">{s.fullName}</span>
                            <span className="text-[11px] font-semibold text-royal-700">{s.studentCode}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {s.phone} · {s.email}
                          </p>
                          <p className="mt-1.5 text-[11px] font-medium text-slate-600">
                            {s.applications?.length
                              ? `Eligible courses: ${s.applications.map((a) => a.courseId?.code).filter(Boolean).join(", ")}`
                              : "No active course application yet"}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Step 2: Choose Course, Available Batch & Save */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>2. Course, Batch &amp; Joining Details</CardTitle>
              <CardDescription>
                {selectedStudent
                  ? `Assigning batch for ${selectedStudent.fullName} (${selectedStudent.studentCode})`
                  : "Select a student from the left panel first."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedStudent ? (
                <EmptyState
                  icon={<UserCheck />}
                  title="Select a student to assign"
                  description="Choose an active student with an applied or confirmed course to see available batches."
                />
              ) : eligibleCourses.length === 0 ? (
                <EmptyState
                  icon={<AlertTriangle />}
                  title="No eligible course application"
                  description="A student must have an active course application or confirmed admission before they can be assigned to a batch."
                  action={
                    <Button asChild variant="outline">
                      <Link href="/admin/students?tab=applications">Review Course Applications</Link>
                    </Button>
                  }
                />
              ) : (
                <form onSubmit={submitSingle} className="space-y-5">
                  <Field label="Enrolled / Applied Course" htmlFor="as-course" required>
                    <NativeSelect
                      id="as-course"
                      value={selectedCourseId}
                      onChange={(e) => {
                        setSelectedCourseId(e.target.value);
                        setSelectedBatchId("");
                        setLoadingAvail(true);
                      }}
                    >
                      {eligibleCourses.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.code} — {c.title} ({c.status})
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>

                  <div>
                    <p className="mb-2 text-sm font-medium text-navy-800">Select Available Batch</p>
                    {loadingAvail ? (
                      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" /> Checking batch availability &amp; conflicts…
                      </div>
                    ) : availability.length === 0 ? (
                      <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                        No batches exist for this course yet.{" "}
                        <Link href="/admin/batches/create" className="font-semibold text-royal-600 hover:underline">
                          Create a batch →
                        </Link>
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {availability.map((b) => {
                          const disabled = b.status !== "active" || (b.availableSeats ?? 0) <= 0;
                          const active = b._id === selectedBatchId;
                          const fac = typeof b.facultyId === "object" && b.facultyId ? b.facultyId.name : "Not Assigned";
                          return (
                            <button
                              type="button"
                              key={b._id}
                              disabled={disabled}
                              onClick={() => {
                                setSelectedBatchId(b._id);
                                setOverrideConflict(false);
                              }}
                              className={cn(
                                "rounded-xl border p-3.5 text-left transition",
                                active
                                  ? "border-royal-600 bg-royal-50 ring-2 ring-royal-100"
                                  : "bg-white hover:border-navy-200",
                                disabled && "cursor-not-allowed opacity-55",
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-heading text-sm font-bold text-navy-900">{b.batchName}</span>
                                <StatusBadge status={b.availabilityStatus ?? "available"} />
                              </div>
                              <p className="mt-1 text-xs font-medium text-royal-700">
                                {formatTimeRange(b.startTime, b.endTime)}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {b.classroom} · {fac}
                              </p>
                              <p className="mt-1 text-xs font-semibold text-navy-800">
                                {b.assignedCount} / {b.capacity} ({b.availableSeats} seats left)
                              </p>
                              {b.hasConflict && (
                                <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                                  <AlertTriangle className="size-3.5 shrink-0" /> {b.conflictReason}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {chosenBatch?.hasConflict && (
                    <label className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
                      <input
                        type="checkbox"
                        className="mt-1 size-4"
                        checked={overrideConflict}
                        onChange={(e) => setOverrideConflict(e.target.checked)}
                      />
                      <span>
                        <strong>Schedule Overlap Detected:</strong> {chosenBatch.conflictReason}. Check to explicitly
                        authorize this overlapping assignment.
                      </span>
                    </label>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Joining Date" htmlFor="as-date" required>
                      <Input
                        id="as-date"
                        type="date"
                        required
                        value={joiningDate}
                        onChange={(e) => setJoiningDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Assignment Status" htmlFor="as-status">
                      <NativeSelect
                        id="as-status"
                        value={assignmentStatus}
                        onChange={(e) => setAssignmentStatus(e.target.value as "active" | "suspended")}
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </NativeSelect>
                    </Field>
                  </div>

                  <Field label="Admin Remarks (optional)" htmlFor="as-remarks">
                    <Textarea
                      id="as-remarks"
                      value={adminRemarks}
                      onChange={(e) => setAdminRemarks(e.target.value)}
                      placeholder="Seat allotment note or batch instruction…"
                    />
                  </Field>

                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    disabled={submitting || !selectedBatchId || (chosenBatch?.hasConflict && !overrideConflict)}
                  >
                    {submitting && <LoaderCircle className="animate-spin" />}
                    Save Batch Assignment
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Bulk Assign Students to a Batch</CardTitle>
            <CardDescription>
              Select a course and target batch, then select multiple eligible students to assign together.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitBulk} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Course" htmlFor="bk-course" required>
                  <NativeSelect
                    id="bk-course"
                    value={bulkCourseId}
                    onChange={(e) => {
                      setBulkCourseId(e.target.value);
                      setBulkBatchId("");
                      setBulkSelectedIds([]);
                    }}
                  >
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Target Active Batch" htmlFor="bk-batch" required>
                  <NativeSelect id="bk-batch" value={bulkBatchId} onChange={(e) => setBulkBatchId(e.target.value)}>
                    <option value="">Select batch…</option>
                    {bulkCourseBatches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.batchName} ({formatTimeRange(b.startTime, b.endTime)}) — {b.capacity - b.assignedCount} left
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Joining Date" htmlFor="bk-date" required>
                  <Input
                    id="bk-date"
                    type="date"
                    required
                    value={bulkJoiningDate}
                    onChange={(e) => setBulkJoiningDate(e.target.value)}
                  />
                </Field>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-navy-900">
                    Eligible Students ({bulkEligibleStudents.length}) · Selected: {bulkSelectedIds.length}
                  </p>
                  {bulkEligibleStudents.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setBulkSelectedIds(
                          bulkSelectedIds.length === bulkEligibleStudents.length
                            ? []
                            : bulkEligibleStudents.map((s) => s._id),
                        )
                      }
                    >
                      {bulkSelectedIds.length === bulkEligibleStudents.length ? "Clear all" : "Select all"}
                    </Button>
                  )}
                </div>
                {bulkEligibleStudents.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                    No active students have applied for this course yet.
                  </p>
                ) : (
                  <div className="grid max-h-72 gap-2 overflow-y-auto rounded-xl border bg-surface p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {bulkEligibleStudents.map((s) => {
                      const checked = bulkSelectedIds.includes(s._id);
                      return (
                        <label
                          key={s._id}
                          className={cn(
                            "flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 text-sm transition",
                            checked && "border-royal-600 bg-royal-50/70",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 size-4"
                            checked={checked}
                            onChange={(e) =>
                              setBulkSelectedIds((prev) =>
                                e.target.checked ? [...prev, s._id] : prev.filter((id) => id !== s._id),
                              )
                            }
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy-900">{s.fullName}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {s.studentCode} · {s.phone}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <Field label="Admin Remarks (optional)" htmlFor="bk-remarks">
                <Input
                  id="bk-remarks"
                  value={bulkRemarks}
                  onChange={(e) => setBulkRemarks(e.target.value)}
                  placeholder="Bulk batch allotment"
                />
              </Field>

              {bulkResult && (
                <div className="rounded-xl border bg-surface p-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-green-700">
                    <CheckCircle2 className="size-4" /> Assigned {bulkResult.assignedCount} student(s).
                  </p>
                  {bulkResult.failed.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-amber-800">
                      {bulkResult.failed.map((f, i) => (
                        <li key={i}>{f.reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <Button type="submit" variant="accent" size="lg" disabled={bulkSubmitting || bulkSelectedIds.length === 0}>
                {bulkSubmitting && <LoaderCircle className="animate-spin" />}
                Assign Selected ({bulkSelectedIds.length})
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
