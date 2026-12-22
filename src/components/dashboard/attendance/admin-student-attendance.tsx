"use client";

import { useEffect, useState } from "react";
import { History, LoaderCircle, Pencil, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatISTDateTime, formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { AttendanceAuditLogDTO, AttendanceStatus, BatchDTO } from "@/types";
import type { CourseRef } from "@/services/batch-page-data";

type StudentListRow = {
  _id: string;
  studentCode: string;
  fullName: string;
  phone: string;
  email: string;
  interestedCourse: { _id: string; code: string } | null;
};

type StudentAttendanceProfile = {
  student: { _id: string; fullName: string; studentCode: string; phone: string; email: string };
  totalScheduledClasses: number;
  conductedClasses: number;
  presentClasses: number;
  absentClasses: number;
  lateClasses: number;
  leaveClasses: number;
  attendancePercentage: number;
  minimumThreshold: number;
  belowThreshold: boolean;
  records: {
    _id: string;
    sessionId: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    sessionStatus: string;
    batchId: string;
    batchName: string;
    courseTitle: string;
    courseCode: string;
    facultyName: string;
    status: AttendanceStatus;
    remarks: string;
  }[];
  assignments: {
    courseId: { _id: string; title: string; code: string } | null;
    batchId: { _id: string; batchName: string } | null;
    assignmentStatus: string;
  }[];
  auditLogs: AttendanceAuditLogDTO[];
};

export function AdminStudentAttendance({
  courses,
  batches,
}: {
  courses: CourseRef[];
  batches: BatchDTO[];
}) {
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [students, setStudents] = useState<StudentListRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState("");
  const [profile, setProfile] = useState<StudentAttendanceProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Correction modal
  const [correcting, setCorrecting] = useState<StudentAttendanceProfile["records"][number] | null>(null);
  const [newStatus, setNewStatus] = useState<AttendanceStatus>("Present");
  const [newRemarks, setNewRemarks] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (batchFilter) {
        const res = await apiFetch<{ studentId: StudentListRow | null }[]>(
          `/api/admin/batch-assignments?batchId=${batchFilter}&limit=200`,
        );
        if (!active) return;
        if (res.success) {
          const uniq = new Map<string, StudentListRow>();
          for (const row of res.data) {
            if (row.studentId) uniq.set(row.studentId._id, row.studentId);
          }
          let list = Array.from(uniq.values());
          if (q.trim()) {
            const needle = q.trim().toLowerCase();
            list = list.filter(
              (s) =>
                s.fullName.toLowerCase().includes(needle) ||
                s.phone.includes(needle) ||
                s.studentCode.toLowerCase().includes(needle),
            );
          }
          setStudents(list);
        }
        setLoadingList(false);
        return;
      }

      const sp = new URLSearchParams({ limit: "100" });
      if (q.trim()) sp.set("q", q.trim());
      const res = await apiFetch<StudentListRow[]>(`/api/admin/students?${sp.toString()}`);
      if (!active) return;
      if (res.success) {
        const list = courseFilter
          ? res.data.filter((s) => s.interestedCourse?._id === courseFilter)
          : res.data;
        setStudents(list);
      }
      setLoadingList(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [q, courseFilter, batchFilter]);

  async function selectStudent(id: string) {
    setSelectedId(id);
    setLoadingProfile(true);
    const res = await apiFetch<StudentAttendanceProfile>(`/api/admin/attendance/students/${id}`);
    if (res.success) setProfile(res.data);
    else toast.error(res.error.message);
    setLoadingProfile(false);
  }

  function openCorrection(rec: StudentAttendanceProfile["records"][number]) {
    setCorrecting(rec);
    setNewStatus(rec.status);
    setNewRemarks(rec.remarks ?? "");
    setChangeReason("");
  }

  async function saveCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!correcting || !profile) return;
    setSavingCorrection(true);
    const res = await apiFetch(`/api/admin/attendance/${correcting.sessionId}/update`, {
      method: "PATCH",
      json: {
        records: [{ studentId: profile.student._id, status: newStatus, remarks: newRemarks }],
        changeReason,
      },
    });
    setSavingCorrection(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Attendance corrected & logged!");
    setCorrecting(null);
    selectStudent(profile.student._id);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Individual Student Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search students to inspect their complete attendance register and perform audited corrections.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Find Student</CardTitle>
            <CardDescription>Search by name, Student ID, mobile, course, or batch.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, ID, or mobile…"
                className="pl-10"
              />
            </div>
            <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchName}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>

            {loadingList ? (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading…
              </div>
            ) : students.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No matching students.</p>
            ) : (
              <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                {students.map((s) => (
                  <li key={s._id}>
                    <button
                      type="button"
                      onClick={() => selectStudent(s._id)}
                      className={cn(
                        "w-full rounded-xl border p-3 text-left transition",
                        selectedId === s._id
                          ? "border-royal-600 bg-royal-50 ring-2 ring-royal-100"
                          : "bg-white hover:border-navy-200",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-navy-900">{s.fullName}</span>
                        <span className="font-mono text-[11px] font-semibold text-royal-700">{s.studentCode}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">{s.phone}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-8">
          {!selectedId ? (
            <EmptyState
              icon={<UserRound />}
              title="Select a student"
              description="Choose a student from the left list to view their attendance summary, register, and correction history."
            />
          ) : loadingProfile ? (
            <Card>
              <CardContent className="flex items-center justify-center py-20 text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 size-5 animate-spin" /> Loading student attendance…
              </CardContent>
            </Card>
          ) : profile ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>
                        {profile.student.fullName}{" "}
                        <span className="font-mono text-sm font-medium text-royal-600">
                          ({profile.student.studentCode})
                        </span>
                      </CardTitle>
                      <CardDescription>
                        {profile.assignments
                          .map((a) => `${a.courseId?.code ?? "Course"}: ${a.batchId?.batchName ?? "Batch"} (${a.assignmentStatus})`)
                          .join(" · ") || "No batch assignments"}
                      </CardDescription>
                    </div>
                    <div className="text-right">
                      <p className="font-heading text-3xl font-extrabold text-navy-900">
                        {profile.attendancePercentage}%
                      </p>
                      <p className="text-xs text-muted-foreground">Threshold: {profile.minimumThreshold}%</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  {[
                    { label: "Scheduled", value: profile.totalScheduledClasses },
                    { label: "Conducted", value: profile.conductedClasses },
                    { label: "Present", value: profile.presentClasses },
                    { label: "Absent", value: profile.absentClasses },
                    { label: "Late", value: profile.lateClasses },
                    { label: "Leave", value: profile.leaveClasses },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-surface p-3 text-center">
                      <p className="font-heading text-xl font-bold text-navy-900">{s.value}</p>
                      <p className="text-[11px] text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Complete Attendance Register</CardTitle>
                  <CardDescription>Click Correct to update any non-locked attendance entry with an audit reason.</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {profile.records.length === 0 ? (
                    <p className="p-6 text-center text-sm text-muted-foreground">No attendance records yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b bg-surface text-xs font-semibold text-slate-600 uppercase">
                            <th className="p-3.5">Date</th>
                            <th className="p-3.5">Course / Batch</th>
                            <th className="p-3.5">Timing</th>
                            <th className="p-3.5">Status</th>
                            <th className="p-3.5 text-right">Correction</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {profile.records.map((r) => (
                            <tr key={r._id}>
                              <td className="p-3.5 font-medium text-navy-900">{formatDateLabelIST(r.sessionDate)}</td>
                              <td className="p-3.5">
                                <span className="font-semibold">{r.courseCode}</span> · {r.batchName}
                              </td>
                              <td className="p-3.5 text-xs text-slate-600">{formatTimeRange(r.startTime, r.endTime)}</td>
                              <td className="p-3.5">
                                <StatusBadge
                                  status={
                                    r.status === "Present"
                                      ? "approved"
                                      : r.status === "Absent"
                                        ? "rejected"
                                        : r.status === "Late"
                                          ? "pending"
                                          : "under-review"
                                  }
                                />
                              </td>
                              <td className="p-3.5 text-right">
                                <Button variant="ghost" size="sm" onClick={() => openCorrection(r)}>
                                  <Pencil /> Correct
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {profile.auditLogs.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <History className="size-4 text-royal-600" /> Correction History
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {profile.auditLogs.map((l) => {
                      const actor = typeof l.changedBy === "object" && l.changedBy ? l.changedBy : null;
                      return (
                        <div key={l._id} className="rounded-xl border bg-surface p-3 text-xs">
                          <span className="font-semibold text-navy-900">
                            {l.previousStatus} → {l.newStatus}
                          </span>
                          {l.changeReason && <span className="ml-2 text-slate-600">({l.changeReason})</span>}
                          <p className="mt-1 text-[11px] text-slate-400">
                            {actor?.fullName ?? "Admin"} · {formatISTDateTime(l.changedAt)}
                          </p>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              )}
            </>
          ) : null}
        </div>
      </div>

      <Dialog open={correcting !== null} onOpenChange={(o) => !o && setCorrecting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Correct Attendance Record</DialogTitle>
            <DialogDescription>
              {correcting ? `${formatDateLabelIST(correcting.sessionDate)} · ${correcting.batchName}` : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveCorrection} className="space-y-4">
            <Field label="New Attendance Status" htmlFor="cs-status">
              <NativeSelect
                id="cs-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as AttendanceStatus)}
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
                <option value="Leave">Leave</option>
              </NativeSelect>
            </Field>
            <Field label="Remarks (optional)" htmlFor="cs-rem">
              <Input id="cs-rem" value={newRemarks} onChange={(e) => setNewRemarks(e.target.value)} />
            </Field>
            <Field label="Reason for Correction" htmlFor="cs-reason" required>
              <Textarea
                id="cs-reason"
                required
                placeholder="e.g., Medical leave slip verified"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCorrecting(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingCorrection}>
                {savingCorrection && <LoaderCircle className="animate-spin" />}
                Save Correction
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
