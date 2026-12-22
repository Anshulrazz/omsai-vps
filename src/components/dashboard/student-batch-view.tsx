"use client";

import { useState } from "react";
import {
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  Clock,
  History,
  MapPin,
  UserCheck,
  UserRound,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import {
  courseColorPalette,
  DAYS_OF_WEEK,
  formatISTDate,
  formatISTDateTime,
  formatTime12h,
  formatTimeRange,
} from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { BatchAssignmentDTO, BatchHistoryDTO, BatchNotificationDTO } from "@/types";

export function StudentBatchView({
  studentName,
  studentCode,
  assignments,
  history,
  notifications: initialNotifications,
  onNotificationsChange,
}: {
  studentName: string;
  studentCode: string;
  assignments: BatchAssignmentDTO[];
  history: BatchHistoryDTO[];
  notifications: BatchNotificationDTO[];
  onNotificationsChange: (items: BatchNotificationDTO[]) => void;
}) {
  const [markingAll, setMarkingAll] = useState(false);

  const activeAssignments = assignments.filter((a) => a.assignmentStatus === "active");
  const unreadCount = initialNotifications.filter((n) => !n.isRead).length;

  // Build weekly timetable strictly from active assigned batches
  const hasSunday = activeAssignments.some((a) => {
    const b = typeof a.batchId === "object" && a.batchId ? a.batchId : null;
    return b?.daysOfWeek?.includes("Sunday");
  });
  const displayDays = hasSunday ? DAYS_OF_WEEK : DAYS_OF_WEEK.slice(0, 6);

  const weeklyRows = displayDays.map((day) => {
    const dayBatches = activeAssignments
      .map((a) => {
        const b = typeof a.batchId === "object" && a.batchId ? a.batchId : null;
        const c = typeof a.courseId === "object" && a.courseId ? a.courseId : null;
        if (!b || b.status !== "active" || !b.daysOfWeek?.includes(day)) return null;
        const fac = typeof b.facultyId === "object" && b.facultyId ? b.facultyId.name : "Not Assigned";
        return {
          assignmentId: a._id,
          batchName: b.batchName,
          batchCode: b.batchCode,
          courseTitle: c?.title ?? "Course",
          courseCode: c?.code ?? "",
          startTime: b.startTime,
          endTime: b.endTime,
          classroom: b.classroom,
          facultyName: fac,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((x, y) => x.startTime.localeCompare(y.startTime));

    return { day, slots: dayBatches };
  });

  async function markRead(id?: string) {
    if (!id) setMarkingAll(true);
    const res = await apiFetch("/api/student/batch-notifications", {
      method: "PATCH",
      json: id ? { id } : { all: true },
    });
    setMarkingAll(false);
    if (!res.success) return;
    onNotificationsChange(
      initialNotifications.map((n) => (!id || n._id === id ? { ...n, isRead: true } : n)),
    );
  }

  return (
    <div className="space-y-8">
      {/* Assigned Batch Cards */}
      <div className="space-y-4">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy-900">Assigned Training Batch</h2>
          <p className="text-sm text-muted-foreground">
            Your official batch schedule assigned by the institute administration (read-only).
          </p>
        </div>

        {assignments.length === 0 ? (
          <EmptyState
            icon={<CalendarClock />}
            title="No batch assigned yet"
            description="Once the institute confirms your admission and assigns a batch slot, your batch card, room, faculty, and weekly timetable will appear here."
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {assignments.map((a) => {
              const b = typeof a.batchId === "object" && a.batchId ? a.batchId : null;
              const c = typeof a.courseId === "object" && a.courseId ? a.courseId : null;
              const fac = b && typeof b.facultyId === "object" && b.facultyId ? b.facultyId : null;
              return (
                <Card key={a._id} className="overflow-hidden border-navy-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-navy-900 px-5 py-4 text-white">
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider text-saffron-400 uppercase">
                        {c?.code ?? "Course"} · {b?.batchCode ?? "BATCH"}
                      </p>
                      <h3 className="mt-0.5 font-heading text-lg font-bold text-white">
                        {b?.batchName ?? "Assigned Batch"}
                      </h3>
                    </div>
                    <StatusBadge status={a.assignmentStatus} />
                  </div>
                  <CardContent className="space-y-4 p-5">
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                          <UserRound className="size-3.5" /> Student Name &amp; ID
                        </dt>
                        <dd className="mt-1 font-semibold text-navy-900">
                          {studentName}
                          <span className="block font-mono text-xs font-medium text-royal-600">{studentCode}</span>
                        </dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                          <CalendarDays className="size-3.5" /> Course
                        </dt>
                        <dd className="mt-1 font-semibold text-navy-900">{c?.title ?? "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Clock className="size-3.5" /> Batch Timing (IST)
                        </dt>
                        <dd className="mt-1 font-semibold text-royal-700">
                          {b ? `${formatTime12h(b.startTime)} – ${formatTime12h(b.endTime)}` : "—"}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                          <MapPin className="size-3.5" /> Classroom / Lab
                        </dt>
                        <dd className="mt-1 font-semibold text-navy-900">{b?.classroom ?? "—"}</dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                          <UserCheck className="size-3.5" /> Assigned Faculty
                        </dt>
                        <dd className="mt-1 font-semibold text-navy-900">
                          {fac ? `${fac.name}${fac.designation ? ` (${fac.designation})` : ""}` : "Not Assigned"}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <dt className="text-xs text-slate-500">Joining Date &amp; Days</dt>
                        <dd className="mt-1 font-semibold text-navy-900">
                          {formatISTDate(a.joiningDate)}
                          {b?.daysOfWeek?.length ? (
                            <span className="block text-xs font-normal text-muted-foreground">
                              {b.daysOfWeek.map((d) => d.slice(0, 3)).join(", ")}
                            </span>
                          ) : null}
                        </dd>
                      </div>
                    </dl>
                    {a.adminRemarks && (
                      <p className="rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs text-navy-900">
                        <strong>Institute Remarks:</strong> {a.adminRemarks}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Weekly Timetable */}
      {activeAssignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-5 text-royal-600" /> Weekly Batch Timetable (Asia/Kolkata)
            </CardTitle>
            <CardDescription>Live weekly class schedule generated from your active batch assignment(s).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-surface text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <th className="p-3.5">Day</th>
                    <th className="p-3.5">Course</th>
                    <th className="p-3.5">Batch Timing</th>
                    <th className="p-3.5">Batch &amp; Classroom</th>
                    <th className="p-3.5">Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {weeklyRows.map((row) =>
                    row.slots.length === 0 ? (
                      <tr key={row.day} className="text-muted-foreground">
                        <td className="p-3.5 font-semibold text-navy-900">{row.day}</td>
                        <td colSpan={4} className="p-3.5 text-xs italic">
                          No batch scheduled
                        </td>
                      </tr>
                    ) : (
                      row.slots.map((slot, idx) => {
                        const colors = courseColorPalette(slot.courseCode || slot.batchCode);
                        return (
                          <tr key={`${row.day}-${slot.assignmentId}`}>
                            <td className="p-3.5 font-semibold text-navy-900">{idx === 0 ? row.day : ""}</td>
                            <td className="p-3.5">
                              <span
                                className={cn(
                                  "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold",
                                  colors.bg,
                                  colors.border,
                                  colors.text,
                                )}
                              >
                                {slot.courseCode || slot.courseTitle}
                              </span>
                            </td>
                            <td className="p-3.5 font-semibold whitespace-nowrap text-royal-700">
                              {formatTimeRange(slot.startTime, slot.endTime)}
                            </td>
                            <td className="p-3.5 text-slate-700">
                              {slot.batchName} · <span className="text-xs text-muted-foreground">{slot.classroom}</span>
                            </td>
                            <td className="p-3.5 text-slate-600">{slot.facultyName}</td>
                          </tr>
                        );
                      })
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batch Notifications & History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="size-5 text-saffron-600" /> Batch Update Notifications
              </CardTitle>
              <CardDescription>Alerts for assignments, transfers, timings, faculty, or classroom changes.</CardDescription>
            </div>
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={() => markRead()} disabled={markingAll}>
                <CheckCheck className="size-4" /> Mark all read
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {initialNotifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No batch notifications yet.</p>
            ) : (
              <ul className="space-y-3">
                {initialNotifications.map((n) => (
                  <li
                    key={n._id}
                    className={cn(
                      "rounded-xl border p-3.5 text-sm",
                      !n.isRead ? "border-royal-200 bg-royal-50/40" : "bg-surface",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-heading font-semibold text-navy-900">{n.title}</p>
                      {!n.isRead && (
                        <Button variant="ghost" size="sm" onClick={() => markRead(n._id)}>
                          Mark read
                        </Button>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">{formatISTDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="size-5 text-royal-600" /> Batch History
            </CardTitle>
            <CardDescription>Historical log of all batch assignments and transfers.</CardDescription>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No batch history recorded yet.</p>
            ) : (
              <ol className="space-y-3">
                {history.map((h) => {
                  const prevB = typeof h.previousBatchId === "object" && h.previousBatchId ? h.previousBatchId : null;
                  const newB = typeof h.newBatchId === "object" && h.newBatchId ? h.newBatchId : null;
                  return (
                    <li key={h._id} className="rounded-xl border bg-surface p-3.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading font-semibold text-navy-900 capitalize">
                          {h.actionType.replace("_", " ")}
                        </span>
                        <span className="text-[11px] text-slate-400">{formatISTDateTime(h.changedAt)}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">
                        {prevB ? `${prevB.batchName} → ` : ""}
                        {newB ? `${newB.batchName} (${formatTimeRange(h.newStartTime, h.newEndTime)})` : "Removed"}
                      </p>
                      {h.changeReason && <p className="mt-1 text-xs text-muted-foreground">{h.changeReason}</p>}
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
