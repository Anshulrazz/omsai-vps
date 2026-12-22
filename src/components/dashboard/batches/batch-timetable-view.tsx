"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, Clock, MapPin, RotateCcw, UserCheck, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import {
  courseColorPalette,
  DAYS_OF_WEEK,
  formatTime12h,
  formatTimeRange,
  getBatchAvailability,
} from "@/lib/batch-time";
import { cn } from "@/lib/utils";
import type { BatchConfigDTO, BatchDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

type ViewMode = "daily" | "weekly" | "monthly";

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const totalDays = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday = 0
  return { totalDays, leadingBlanks };
}

export function BatchTimetableView({
  batches,
  courses,
  faculty,
  batchConfig,
}: {
  batches: BatchDTO[];
  courses: CourseRef[];
  faculty: FacultyRef[];
  batchConfig: BatchConfigDTO;
}) {
  const [view, setView] = useState<ViewMode>("weekly");
  const [selectedDay, setSelectedDay] = useState<string>("Monday");
  const [courseFilter, setCourseFilter] = useState("");
  const [facultyFilter, setFacultyFilter] = useState("");
  const [slotFilter, setSlotFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [activeBatch, setActiveBatch] = useState<BatchDTO | null>(null);

  const classrooms = useMemo(
    () => Array.from(new Set(batches.map((b) => b.classroom).filter(Boolean))).sort(),
    [batches],
  );

  const filtered = useMemo(() => {
    return batches.filter((b) => {
      const cId = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
      const fId = typeof b.facultyId === "object" && b.facultyId ? b.facultyId._id : String(b.facultyId ?? "");
      if (courseFilter && cId !== courseFilter) return false;
      if (facultyFilter && fId !== facultyFilter) return false;
      if (slotFilter && `${b.startTime}-${b.endTime}` !== slotFilter) return false;
      if (batchFilter && b._id !== batchFilter) return false;
      if (roomFilter && b.classroom !== roomFilter) return false;
      return true;
    });
  }, [batches, courseFilter, facultyFilter, slotFilter, batchFilter, roomFilter]);

  const uniqueTimeRows = useMemo(() => {
    const map = new Map<string, { startTime: string; endTime: string; label?: string }>();
    for (const s of batchConfig.defaultSlots) {
      map.set(`${s.startTime}-${s.endTime}`, s);
    }
    for (const b of filtered) {
      const key = `${b.startTime}-${b.endTime}`;
      if (!map.has(key)) map.set(key, { startTime: b.startTime, endTime: b.endTime });
    }
    return Array.from(map.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [batchConfig.defaultSlots, filtered]);

  const now = new Date();
  const monthYear = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthLabel = now.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "long", year: "numeric" });
  const { totalDays, leadingBlanks } = getMonthDays(monthYear, monthIdx);

  const hasFilters = Boolean(courseFilter || facultyFilter || slotFilter || batchFilter || roomFilter);

  function resetFilters() {
    setCourseFilter("");
    setFacultyFilter("");
    setSlotFilter("");
    setBatchFilter("");
    setRoomFilter("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Batch Timetable (IST)</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Interactive daily, weekly, and monthly schedule across classrooms, faculty, and hourly slots.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border bg-white p-1 shadow-xs">
          {(["daily", "weekly", "monthly"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "rounded-lg px-4 py-2 text-xs font-semibold capitalize transition sm:text-sm",
                view === v ? "bg-navy-800 text-white" : "text-slate-600 hover:bg-navy-50",
              )}
            >
              {v} View
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <NativeSelect value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Filter by course">
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect value={facultyFilter} onChange={(e) => setFacultyFilter(e.target.value)} aria-label="Filter by faculty">
              <option value="">All Faculty</option>
              {faculty.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)} aria-label="Filter by time slot">
              <option value="">All Time Slots</option>
              {uniqueTimeRows.map((s) => (
                <option key={`${s.startTime}-${s.endTime}`} value={`${s.startTime}-${s.endTime}`}>
                  {formatTimeRange(s.startTime, s.endTime)}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} aria-label="Filter by batch">
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchCode} — {b.batchName}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} aria-label="Filter by classroom">
              <option value="">All Classrooms</option>
              {classrooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing <strong className="text-navy-900">{filtered.length}</strong> batch(es)
            </span>
            {hasFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="size-3.5" /> Reset filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarDays />}
          title="No batches match your timetable filters"
          description="Clear filters or create batches to populate the timetable."
        />
      ) : view === "daily" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DAYS_OF_WEEK.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={cn(
                  "rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm",
                  selectedDay === d ? "border-royal-600 bg-royal-600 text-white" : "bg-white text-slate-700 hover:bg-navy-50",
                )}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {uniqueTimeRows.map((slot) => {
              const slotBatches = filtered.filter(
                (b) => b.daysOfWeek.includes(selectedDay) && b.startTime === slot.startTime && b.endTime === slot.endTime,
              );
              if (slotBatches.length === 0) return null;
              return (
                <Card key={`${slot.startTime}-${slot.endTime}`}>
                  <CardContent className="p-4 sm:p-5">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900">
                      <Clock className="size-4 text-saffron-600" />
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {slotBatches.map((b) => {
                        const course = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
                        const fac = typeof b.facultyId === "object" && b.facultyId ? b.facultyId : null;
                        const colors = courseColorPalette(course?.code ?? b.batchCode);
                        return (
                          <button
                            type="button"
                            key={b._id}
                            onClick={() => setActiveBatch(b)}
                            className={cn(
                              "rounded-xl border p-4 text-left transition hover:shadow-soft",
                              colors.bg,
                              colors.border,
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", colors.pill)}>
                                {course?.code ?? "Course"}
                              </span>
                              <span className="text-xs font-semibold text-navy-900">
                                {b.assignedCount}/{b.capacity} students
                              </span>
                            </div>
                            <p className={cn("mt-2 font-heading text-sm font-bold", colors.text)}>{b.batchName}</p>
                            <p className="mt-1 text-xs text-slate-600">
                              {b.classroom} · {fac ? fac.name : "No Faculty"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : view === "weekly" ? (
        <div className="overflow-x-auto rounded-2xl border bg-white shadow-soft">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-navy-900 text-white">
                <th className="w-36 p-3.5 font-heading font-semibold">Time Slot (IST)</th>
                {DAYS_OF_WEEK.map((day) => (
                  <th key={day} className="border-l border-white/10 p-3.5 font-heading font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {uniqueTimeRows.map((slot) => (
                <tr key={`${slot.startTime}-${slot.endTime}`} className="align-top">
                  <td className="bg-surface p-3 font-semibold whitespace-nowrap text-navy-900">
                    <div>{formatTime12h(slot.startTime)}</div>
                    <div className="text-[11px] font-normal text-muted-foreground">to {formatTime12h(slot.endTime)}</div>
                  </td>
                  {DAYS_OF_WEEK.map((day) => {
                    const cellBatches = filtered.filter(
                      (b) => b.daysOfWeek.includes(day) && b.startTime === slot.startTime && b.endTime === slot.endTime,
                    );
                    return (
                      <td key={day} className="border-l p-2">
                        <div className="space-y-1.5">
                          {cellBatches.map((b) => {
                            const course = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
                            const fac = typeof b.facultyId === "object" && b.facultyId ? b.facultyId : null;
                            const colors = courseColorPalette(course?.code ?? b.batchCode);
                            return (
                              <button
                                type="button"
                                key={b._id}
                                onClick={() => setActiveBatch(b)}
                                className={cn(
                                  "block w-full rounded-lg border p-2 text-left transition hover:shadow-xs",
                                  colors.bg,
                                  colors.border,
                                  b.status === "inactive" && "opacity-60",
                                )}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className={cn("font-heading text-[11px] font-bold", colors.text)}>
                                    {course?.code ?? b.batchCode}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-600">
                                    {b.assignedCount}/{b.capacity}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate font-medium text-navy-900">{b.batchName}</p>
                                <p className="truncate text-[10px] text-slate-600">
                                  {b.classroom}
                                  {fac ? ` · ${fac.name}` : ""}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="font-heading text-lg font-bold text-navy-900">{monthLabel}</h2>
          <div className="overflow-x-auto rounded-2xl border bg-white shadow-soft">
            <div className="grid min-w-[760px] grid-cols-7 border-b bg-navy-900 text-xs font-semibold text-white">
              {DAYS_OF_WEEK.map((d) => (
                <div key={d} className="border-l border-white/10 p-3 first:border-l-0">
                  {d.slice(0, 3)}
                </div>
              ))}
            </div>
            <div className="grid min-w-[760px] grid-cols-7 divide-x divide-y">
              {Array.from({ length: leadingBlanks }).map((_, i) => (
                <div key={`blank-${i}`} className="min-h-28 bg-slate-50/70 p-2" />
              ))}
              {Array.from({ length: totalDays }).map((_, i) => {
                const dayNum = i + 1;
                const dateObj = new Date(monthYear, monthIdx, dayNum);
                const weekdayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });
                const dayBatches = filtered.filter((b) => b.daysOfWeek.includes(weekdayName));
                return (
                  <div key={dayNum} className="min-h-28 p-2">
                    <p className="text-xs font-bold text-navy-900">{dayNum}</p>
                    <div className="mt-1.5 space-y-1">
                      {dayBatches.slice(0, 3).map((b) => {
                        const course = typeof b.courseId === "object" && b.courseId ? b.courseId : null;
                        const colors = courseColorPalette(course?.code ?? b.batchCode);
                        return (
                          <button
                            type="button"
                            key={b._id}
                            onClick={() => setActiveBatch(b)}
                            className={cn(
                              "block w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-semibold",
                              colors.bg,
                              colors.border,
                              colors.text,
                            )}
                          >
                            {formatTime12h(b.startTime)} {course?.code ?? b.batchCode}
                          </button>
                        );
                      })}
                      {dayBatches.length > 3 && (
                        <p className="text-[10px] font-medium text-royal-600">+{dayBatches.length - 3} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Batch Detail Modal */}
      <Dialog open={activeBatch !== null} onOpenChange={(o) => !o && setActiveBatch(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeBatch?.batchName}</DialogTitle>
            <DialogDescription>
              {activeBatch?.batchCode} ·{" "}
              {activeBatch && typeof activeBatch.courseId === "object" && activeBatch.courseId
                ? activeBatch.courseId.title
                : ""}
            </DialogDescription>
          </DialogHeader>
          {activeBatch && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge
                  status={
                    getBatchAvailability({
                      status: activeBatch.status,
                      capacity: activeBatch.capacity,
                      assignedCount: activeBatch.assignedCount,
                    }).availabilityStatus
                  }
                />
                <span className="font-semibold text-navy-900">
                  {activeBatch.assignedCount} / {activeBatch.capacity} Students
                </span>
              </div>
              <div className="space-y-2 rounded-xl bg-surface p-4">
                <p className="flex items-center gap-2">
                  <Clock className="size-4 text-saffron-600" />
                  <strong>Timing:</strong> {formatTimeRange(activeBatch.startTime, activeBatch.endTime)}
                </p>
                <p className="flex items-center gap-2">
                  <UserCheck className="size-4 text-royal-600" />
                  <strong>Faculty:</strong>{" "}
                  {typeof activeBatch.facultyId === "object" && activeBatch.facultyId
                    ? activeBatch.facultyId.name
                    : "Not Assigned"}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 text-navy-600" />
                  <strong>Classroom:</strong> {activeBatch.classroom}
                </p>
                <p className="flex items-center gap-2">
                  <Users className="size-4 text-navy-600" />
                  <strong>Days:</strong> {activeBatch.daysOfWeek.join(", ")}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild variant="outline">
                  <Link href={`/admin/batches/records?batchId=${activeBatch._id}`}>Student Records</Link>
                </Button>
                <Button asChild variant="accent">
                  <Link href={`/admin/batches/assign?batchId=${activeBatch._id}`}>Assign Students</Link>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
