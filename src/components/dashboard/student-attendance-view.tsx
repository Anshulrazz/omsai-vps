"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  LoaderCircle,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatDateLabelIST, todayIST } from "@/lib/attendance-time";
import { DAYS_OF_WEEK, formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/types";

export type StudentAttendanceData = {
  totalScheduledClasses: number;
  conductedClasses: number;
  presentClasses: number;
  absentClasses: number;
  lateClasses: number;
  leaveClasses: number;
  attendancePercentage: number;
  minimumThreshold: number;
  belowThreshold: boolean;
  calculationPolicy: string;
  records: {
    _id: string;
    sessionId: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    sessionStatus: string;
    batchId: string;
    batchName: string;
    batchCode: string;
    classroom: string;
    courseTitle: string;
    courseCode: string;
    facultyName: string;
    status: AttendanceStatus;
    remarks: string;
    markedAt: string;
  }[];
};

type CalendarDay = {
  date: string;
  dayNumber: number;
  weekday: string;
  indicator: "Present" | "Absent" | "Late" | "Leave" | "Holiday" | "Unmarked" | "NoClass";
  holidayTitle: string | null;
  records: StudentAttendanceData["records"];
  scheduledBatches: { batchName: string; courseName: string; timing: string }[];
};

const INDICATOR_STYLES: Record<CalendarDay["indicator"], string> = {
  Present: "border-green-300 bg-green-100 text-green-900",
  Absent: "border-red-300 bg-red-100 text-red-900",
  Late: "border-amber-300 bg-amber-100 text-amber-900",
  Leave: "border-royal-300 bg-royal-100 text-royal-900",
  Holiday: "border-slate-200 bg-slate-100 text-slate-500",
  NoClass: "border-slate-200 bg-slate-50 text-slate-400",
  Unmarked: "border-navy-100 bg-white text-navy-800",
};

const INDICATOR_DOT: Record<CalendarDay["indicator"], string> = {
  Present: "bg-green-600",
  Absent: "bg-red-600",
  Late: "bg-amber-500",
  Leave: "bg-royal-600",
  Holiday: "bg-slate-400",
  NoClass: "bg-slate-300",
  Unmarked: "bg-slate-400",
};

function CircularProgress({ percentage, below }: { percentage: number; below: boolean }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative grid size-28 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="size-28 -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={below ? "#d97706" : "#16a34a"}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute text-center">
        <span className="font-heading text-xl font-extrabold text-navy-900">{clamped}%</span>
      </div>
    </div>
  );
}

export function StudentAttendanceView({ initialData }: { initialData: StudentAttendanceData }) {
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [loadingCal, setLoadingCal] = useState(true);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  // History filters & pagination
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    apiFetch<{ days: CalendarDay[] }>(`/api/student/attendance/calendar?month=${month}`).then((res) => {
      if (!active) return;
      if (res.success) {
        setCalendarDays(res.data.days);
        setSelectedDay(res.data.days.find((d) => d.date === todayIST()) ?? res.data.days[0] ?? null);
      }
      setLoadingCal(false);
    });
    return () => {
      active = false;
    };
  }, [month]);

  const filteredHistory = useMemo(() => {
    return initialData.records.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (fromDate && r.sessionDate < fromDate) return false;
      if (toDate && r.sessionDate > toDate) return false;
      return true;
    });
  }, [initialData.records, statusFilter, fromDate, toDate]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const pagedHistory = filteredHistory.slice((page - 1) * pageSize, page * pageSize);

  // Leading blanks for Monday-first grid
  const firstDayOfWeek = calendarDays[0]?.weekday ?? "Monday";
  const leadingBlanks = Math.max(0, DAYS_OF_WEEK.indexOf(firstDayOfWeek as (typeof DAYS_OF_WEEK)[number]));

  const remainingScheduled = Math.max(0, initialData.totalScheduledClasses - initialData.conductedClasses);

  return (
    <div className="space-y-8">
      {/* Header & PDF Download */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy-900 sm:text-2xl">My Attendance</h2>
          <p className="text-sm text-muted-foreground">
            Read-only attendance summary, monthly calendar, and downloadable report (Asia/Kolkata).
          </p>
        </div>
        <Button asChild variant="accent">
          <a href={`/api/student/attendance/report?format=pdf&month=${month}`} download="my-attendance-report.pdf">
            <FileText /> Download PDF Report
          </a>
        </Button>
      </div>

      {/* Low-Attendance Warning */}
      {initialData.belowThreshold && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Attendance Below Institute Target ({initialData.attendancePercentage}% / {initialData.minimumThreshold}%)
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              Your current attendance percentage is below the institute&apos;s configured {initialData.minimumThreshold}%
              tracking threshold. Please attend upcoming scheduled classes regularly.
            </p>
          </div>
        </div>
      )}

      {/* 4 Major Cards + Circular Progress */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                <CalendarDays className="size-6" />
              </span>
              <div>
                <p className="font-heading text-2xl font-extrabold text-navy-900">{initialData.conductedClasses}</p>
                <p className="text-xs font-medium text-muted-foreground">Total Conducted Classes</p>
                <p className="text-[11px] text-slate-500">
                  {initialData.totalScheduledClasses} scheduled · {remainingScheduled} unmarked
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-green-50 text-green-700">
                <CheckCircle2 className="size-6" />
              </span>
              <div>
                <p className="font-heading text-2xl font-extrabold text-green-700">{initialData.presentClasses}</p>
                <p className="text-xs font-medium text-muted-foreground">Present Classes</p>
                <p className="text-[11px] text-slate-500">Late: {initialData.lateClasses} (tracked separately)</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700">
                <XCircle className="size-6" />
              </span>
              <div>
                <p className="font-heading text-2xl font-extrabold text-red-700">{initialData.absentClasses}</p>
                <p className="text-xs font-medium text-muted-foreground">Absent Classes</p>
                <p className="text-[11px] text-slate-500">Approved Leave: {initialData.leaveClasses}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-4">
          <CardContent className="flex items-center gap-5 p-5">
            <CircularProgress percentage={initialData.attendancePercentage} below={initialData.belowThreshold} />
            <div>
              <p className="font-heading text-base font-bold text-navy-900">Attendance Percentage</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Target threshold: <strong>{initialData.minimumThreshold}%</strong>
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {initialData.presentClasses} Present / {initialData.conductedClasses} Conducted
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Calculation Policy */}
      <div className="flex items-start gap-3 rounded-2xl border bg-white p-4 text-xs leading-relaxed text-slate-600 shadow-xs">
        <Info className="mt-0.5 size-4 shrink-0 text-royal-600" />
        <div>
          <strong className="text-navy-900">Attendance Calculation Policy: </strong>
          {initialData.calculationPolicy}
        </div>
      </div>

      {/* Monthly Interactive Calendar + Selected Day Details */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Monthly Attendance Calendar</CardTitle>
              <CardDescription>Click any date to view class and attendance details.</CardDescription>
            </div>
            <Input
              type="month"
              value={month}
              onChange={(e) => {
                setLoadingCal(true);
                setMonth(e.target.value);
              }}
              className="w-full sm:w-44"
              aria-label="Select month"
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 text-xs">
              {[
                { label: "Present", dot: "bg-green-600" },
                { label: "Absent", dot: "bg-red-600" },
                { label: "Late", dot: "bg-amber-500" },
                { label: "Approved Leave", dot: "bg-royal-600" },
                { label: "No Class / Holiday", dot: "bg-slate-400" },
                { label: "Not Recorded", dot: "border border-slate-400 bg-white" },
              ].map((leg) => (
                <span key={leg.label} className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className={cn("size-2.5 rounded-full", leg.dot)} aria-hidden />
                  {leg.label}
                </span>
              ))}
            </div>

            {loadingCal ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading calendar…
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {DAYS_OF_WEEK.map((d) => (
                  <div key={d} className="pb-1 text-center text-[11px] font-bold text-slate-500 uppercase">
                    {d.slice(0, 3)}
                  </div>
                ))}
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <div key={`b-${i}`} />
                ))}
                {calendarDays.map((day) => {
                  const selected = selectedDay?.date === day.date;
                  return (
                    <button
                      type="button"
                      key={day.date}
                      onClick={() => setSelectedDay(day)}
                      className={cn(
                        "flex min-h-12 flex-col items-center justify-center rounded-xl border p-1.5 text-xs font-bold transition sm:min-h-14",
                        INDICATOR_STYLES[day.indicator],
                        selected && "ring-2 ring-navy-800 ring-offset-1",
                      )}
                    >
                      <span>{day.dayNumber}</span>
                      <span className={cn("mt-1 size-1.5 rounded-full", INDICATOR_DOT[day.indicator])} />
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>{selectedDay ? formatDateLabelIST(selectedDay.date) : "Date Details"}</CardTitle>
            <CardDescription>{selectedDay?.weekday ?? "Select a day on the calendar"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!selectedDay ? (
              <p className="text-muted-foreground">Click any calendar day to inspect details.</p>
            ) : selectedDay.holidayTitle ? (
              <div className="rounded-xl border bg-surface p-4">
                <p className="font-semibold text-navy-900">Institute Holiday</p>
                <p className="mt-1 text-xs text-muted-foreground">{selectedDay.holidayTitle}</p>
              </div>
            ) : selectedDay.records.length > 0 ? (
              selectedDay.records.map((rec) => (
                <div key={rec._id} className="space-y-2 rounded-xl border bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-navy-900">{rec.courseCode || rec.courseTitle}</span>
                    <StatusBadge
                      status={
                        rec.status === "Present"
                          ? "approved"
                          : rec.status === "Absent"
                            ? "rejected"
                            : rec.status === "Late"
                              ? "pending"
                              : "under-review"
                      }
                    />
                  </div>
                  <p className="text-xs font-medium text-slate-700">{rec.batchName}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3.5" /> {formatTimeRange(rec.startTime, rec.endTime)}
                  </p>
                  <p className="text-xs text-muted-foreground">Faculty: {rec.facultyName}</p>
                  {rec.remarks && <p className="text-xs text-navy-800">Remarks: {rec.remarks}</p>}
                </div>
              ))
            ) : selectedDay.scheduledBatches.length > 0 ? (
              <div className="space-y-2">
                {selectedDay.scheduledBatches.map((sb, i) => (
                  <div key={i} className="rounded-xl border bg-surface p-3.5 text-xs">
                    <p className="font-semibold text-navy-900">
                      {sb.courseName} — {sb.batchName}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{sb.timing} · Attendance not yet recorded</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">
                No class scheduled on this day.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Attendance History Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <CardTitle>Attendance History</CardTitle>
              <CardDescription>All conducted classes across your current and previous batches.</CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <NativeSelect
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
                <option value="Leave">Leave</option>
              </NativeSelect>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                aria-label="From date"
              />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                aria-label="To date"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {pagedHistory.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CalendarDays />}
                title="No attendance history found"
                description="Conducted class records matching your filters will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-surface text-xs font-semibold text-slate-600 uppercase">
                    <th className="p-3.5">Date</th>
                    <th className="p-3.5">Course</th>
                    <th className="p-3.5">Batch</th>
                    <th className="p-3.5">Class Time</th>
                    <th className="p-3.5">Faculty</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {pagedHistory.map((r) => (
                    <tr key={r._id}>
                      <td className="p-3.5 font-medium text-navy-900">{formatDateLabelIST(r.sessionDate)}</td>
                      <td className="p-3.5 font-semibold text-royal-700">{r.courseCode || r.courseTitle}</td>
                      <td className="p-3.5 text-slate-700">{r.batchName}</td>
                      <td className="p-3.5 whitespace-nowrap text-slate-600">
                        {formatTimeRange(r.startTime, r.endTime)}
                      </td>
                      <td className="p-3.5 text-slate-600">{r.facultyName}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-muted-foreground">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
