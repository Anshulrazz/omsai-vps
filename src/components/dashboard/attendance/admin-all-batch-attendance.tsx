"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Ban, ClipboardCheck, LoaderCircle, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatDateLabelIST, todayIST } from "@/lib/attendance-time";
import { apiFetch } from "@/lib/http";
import type { BatchDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

type BatchAttendanceRow = {
  batchId: string;
  sessionId: string | null;
  sessionDate: string;
  batchName: string;
  batchCode: string;
  courseCode: string;
  facultyName: string;
  classroom: string;
  timing: string;
  totalStudents: number;
  attendanceStatus: string;
  sessionStatus: string | null;
  summary: { total: number; present: number; absent: number; late: number; leave: number } | null;
};

export function AdminAllBatchAttendance({
  courses,
  faculty,
  batches,
}: {
  courses: CourseRef[];
  faculty: FacultyRef[];
  batches: BatchDTO[];
}) {
  const [date, setDate] = useState(todayIST());
  const [courseId, setCourseId] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [rows, setRows] = useState<BatchAttendanceRow[]>([]);
  const [holiday, setHoliday] = useState<{ title: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sp = new URLSearchParams({ date });
    if (courseId) sp.set("courseId", courseId);
    if (facultyId) sp.set("facultyId", facultyId);
    if (batchId) sp.set("batchId", batchId);
    if (statusFilter) sp.set("status", statusFilter);
    const res = await apiFetch<{ date: string; holiday: { title: string } | null; rows: BatchAttendanceRow[] }>(
      `/api/admin/attendance?${sp.toString()}`,
    );
    if (res.success) {
      setRows(res.data.rows);
      setHoliday(res.data.holiday);
    }
    setLoading(false);
  }, [date, courseId, facultyId, batchId, statusFilter]);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ date });
    if (courseId) sp.set("courseId", courseId);
    if (facultyId) sp.set("facultyId", facultyId);
    if (batchId) sp.set("batchId", batchId);
    if (statusFilter) sp.set("status", statusFilter);
    apiFetch<{ date: string; holiday: { title: string } | null; rows: BatchAttendanceRow[] }>(
      `/api/admin/attendance?${sp.toString()}`,
    ).then((res) => {
      if (!active) return;
      if (res.success) {
        setRows(res.data.rows);
        setHoliday(res.data.holiday);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [date, courseId, facultyId, batchId, statusFilter]);

  async function lockAction(sessionId: string, action: "lock" | "unlock" | "cancel") {
    const res = await apiFetch(`/api/admin/attendance/${sessionId}/lock`, {
      method: "POST",
      json: { action, reason: action === "cancel" ? "Class cancelled by administrator" : "" },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Session ${action}ed`);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">All Batch Attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateLabelIST(date)}
            {holiday ? ` · Holiday: ${holiday.title}` : ""}
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href={`/admin/attendance/take?date=${date}`}>
            <ClipboardCheck /> Take Attendance
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Input type="date" max={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          <NativeSelect value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.code}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch">
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.batchName}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={facultyId} onChange={(e) => setFacultyId(e.target.value)} aria-label="Faculty">
            <option value="">All Faculty</option>
            {faculty.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status">
            <option value="">All Attendance Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Draft">Draft</option>
            <option value="Locked">Locked</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Off-Day">Off-Day</option>
          </NativeSelect>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading batch attendance…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck />}
          title="No matching batches"
          description="Try clearing filters or selecting another date."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-white shadow-soft">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b bg-surface text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <th className="p-3.5">Batch</th>
                <th className="p-3.5">Course</th>
                <th className="p-3.5">Faculty</th>
                <th className="p-3.5">Timing</th>
                <th className="p-3.5">Total Students</th>
                <th className="p-3.5">Attendance</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.batchId} className="hover:bg-surface/60">
                  <td className="p-3.5">
                    <p className="font-semibold text-navy-900">{r.batchName}</p>
                    <p className="text-xs text-muted-foreground">{r.classroom}</p>
                  </td>
                  <td className="p-3.5 font-semibold text-royal-700">{r.courseCode}</td>
                  <td className="p-3.5 text-slate-600">{r.facultyName}</td>
                  <td className="p-3.5 whitespace-nowrap">{r.timing}</td>
                  <td className="p-3.5">
                    <span className="font-semibold text-navy-900">{r.totalStudents}</span>
                    {r.summary && r.summary.total > 0 && (
                      <span className="block text-[11px] text-muted-foreground">
                        P:{r.summary.present} A:{r.summary.absent} L:{r.summary.late} Lv:{r.summary.leave}
                      </span>
                    )}
                  </td>
                  <td className="p-3.5">
                    <StatusBadge
                      status={
                        r.attendanceStatus === "Completed"
                          ? "approved"
                          : r.attendanceStatus === "Pending"
                            ? "pending"
                            : r.attendanceStatus === "Locked"
                              ? "under-review"
                              : r.attendanceStatus === "Cancelled"
                                ? "rejected"
                                : "inactive"
                      }
                    />
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={
                            r.sessionId
                              ? `/admin/attendance/take?sessionId=${r.sessionId}`
                              : `/admin/attendance/take?batchId=${r.batchId}&date=${date}`
                          }
                        >
                          {r.sessionId ? "View / Edit" : "Take"}
                        </Link>
                      </Button>
                      {r.sessionId && r.sessionStatus !== "Locked" && r.sessionStatus !== "Cancelled" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Lock session"
                            onClick={() => lockAction(r.sessionId!, "lock")}
                          >
                            <Lock className="size-4 text-amber-600" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Cancel class"
                            onClick={() => lockAction(r.sessionId!, "cancel")}
                          >
                            <Ban className="size-4 text-red-600" />
                          </Button>
                        </>
                      )}
                      {r.sessionId && r.sessionStatus === "Locked" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Unlock session"
                          onClick={() => lockAction(r.sessionId!, "unlock")}
                        >
                          <Unlock className="size-4 text-royal-600" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
