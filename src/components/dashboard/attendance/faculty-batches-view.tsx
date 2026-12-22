"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, CalendarClock, ClipboardCheck, Clock, LoaderCircle, MapPin, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatISTDateTime, formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { BatchDTO } from "@/types";

type FacultyBatchRow = BatchDTO & {
  todayDate: string;
  todayStatus: string;
  todaySessionId: string | null;
  todaySummary: { total: number; present: number; absent: number; late: number; leave: number } | null;
};

type FacultyNotif = { _id: string; title: string; message: string; createdAt: string };

export function FacultyBatchesView() {
  const [batches, setBatches] = useState<FacultyBatchRow[]>([]);
  const [today, setToday] = useState("");
  const [holiday, setHoliday] = useState<{ title: string } | null>(null);
  const [notifications, setNotifications] = useState<FacultyNotif[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{
      batches: FacultyBatchRow[];
      today: string;
      holiday: { title: string } | null;
      notifications: FacultyNotif[];
    }>("/api/faculty/batches").then((res) => {
      if (!active) return;
      if (res.success) {
        setBatches(res.data.batches);
        setToday(res.data.today);
        setHoliday(res.data.holiday);
        setNotifications(res.data.notifications);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <LoaderCircle className="mr-2 size-5 animate-spin" /> Loading assigned batches…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">My Assigned Batches</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Today ({today ? formatDateLabelIST(today) : "IST"}){holiday ? ` — Institute Holiday: ${holiday.title}` : ""}
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/faculty/attendance">
            <ClipboardCheck /> Take Attendance
          </Link>
        </Button>
      </div>

      {batches.length === 0 ? (
        <EmptyState
          icon={<CalendarClock />}
          title="No batches assigned yet"
          description="Batches assigned to you by the institute administrator will appear here."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {batches.map((b) => {
            const c = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
            const statusKey =
              b.todayStatus === "Completed"
                ? "approved"
                : b.todayStatus === "Pending"
                  ? "pending"
                  : b.todayStatus === "Draft"
                    ? "under-review"
                    : "inactive";

            return (
              <Card key={b._id} className="flex flex-col">
                <CardHeader className="border-b bg-surface/60">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold tracking-wider text-royal-600 uppercase">
                        {c?.code ?? "Course"} · {b.batchCode}
                      </p>
                      <CardTitle className="mt-1">{b.batchName}</CardTitle>
                      <CardDescription className="mt-0.5">{c?.title ?? ""}</CardDescription>
                    </div>
                    <StatusBadge status={statusKey} />
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between space-y-4 p-5">
                  <div className="space-y-2 text-sm text-slate-600">
                    <p className="flex items-center gap-2 font-medium text-navy-900">
                      <Clock className="size-4 shrink-0 text-saffron-600" />
                      {formatTimeRange(b.startTime, b.endTime)}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-navy-600" />
                      {b.classroom}
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="size-4 shrink-0 text-royal-600" />
                      {b.assignedCount} assigned student(s)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Days: {b.daysOfWeek.map((d) => d.slice(0, 3)).join(", ")}
                    </p>
                    <div className="rounded-xl bg-surface p-3 text-xs">
                      <span className="font-semibold text-navy-900">Today&apos;s Attendance: </span>
                      <span>{b.todayStatus}</span>
                      {b.todaySummary && b.todaySummary.total > 0 && (
                        <span className="mt-1 block text-slate-600">
                          Present: {b.todaySummary.present} · Absent: {b.todaySummary.absent} · Late: {b.todaySummary.late} ·
                          Leave: {b.todaySummary.leave}
                        </span>
                      )}
                    </div>
                  </div>

                  <Button asChild variant="accent" className="w-full">
                    <Link
                      href={
                        b.todaySessionId
                          ? `/faculty/attendance?sessionId=${b.todaySessionId}`
                          : `/faculty/attendance?batchId=${b._id}&date=${b.todayDate}`
                      }
                    >
                      <ClipboardCheck /> {b.todaySessionId ? "View / Edit Today" : "Take Attendance"}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {notifications.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="size-4 text-saffron-600" /> Recent Faculty Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.slice(0, 6).map((n) => (
              <div key={n._id} className="rounded-xl border bg-surface p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900">{n.title}</span>
                  <span className="text-xs text-slate-400">{formatISTDateTime(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
