"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, History, LoaderCircle, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { BatchDTO } from "@/types";

type HistorySession = {
  _id: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionStatus: string;
  batchId: { _id: string; batchName: string; batchCode: string; classroom: string } | null;
  courseId: { title: string; code: string } | null;
  summary: { total: number; present: number; absent: number; late: number; leave: number };
};

type StudentStat = {
  studentId: string;
  studentCode: string;
  fullName: string;
  phone: string;
  batchName: string;
  courseCode: string;
  conducted: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
  percentage: number;
};

export function FacultyHistoryView() {
  const [tab, setTab] = useState<"sessions" | "students">("sessions");
  const [batches, setBatches] = useState<BatchDTO[]>([]);
  const [batchFilter, setBatchFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sessions, setSessions] = useState<HistorySession[]>([]);
  const [studentStats, setStudentStats] = useState<StudentStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ batches: BatchDTO[] }>("/api/faculty/batches").then((res) => {
      if (active && res.success) setBatches(res.data.batches);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams();
    if (batchFilter) sp.set("batchId", batchFilter);
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    apiFetch<{ sessions: HistorySession[]; studentStats: StudentStat[] }>(
      `/api/faculty/attendance/history?${sp.toString()}`,
    ).then((res) => {
      if (!active) return;
      if (res.success) {
        setSessions(res.data.sessions);
        setStudentStats(res.data.studentStats);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [batchFilter, from, to]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Batch Attendance History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review past attendance sessions and student attendance percentages for your assigned batches.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <NativeSelect value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} aria-label="Filter batch">
            <option value="">All Assigned Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.batchName} ({b.batchCode})
              </option>
            ))}
          </NativeSelect>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("sessions")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition",
            tab === "sessions" ? "bg-navy-800 text-white" : "bg-white text-slate-600",
          )}
        >
          <History className="size-4" /> Class Sessions ({sessions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("students")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition",
            tab === "students" ? "bg-navy-800 text-white" : "bg-white text-slate-600",
          )}
        >
          <Users className="size-4" /> Student Percentages ({studentStats.length})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading history…
        </div>
      ) : tab === "sessions" ? (
        sessions.length === 0 ? (
          <EmptyState icon={<History />} title="No attendance sessions yet" description="Sessions you mark will appear here." />
        ) : (
          <div className="grid gap-3">
            {sessions.map((s) => (
              <Card key={s._id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-bold text-navy-900">
                        {formatDateLabelIST(s.sessionDate)} — {s.batchId?.batchName ?? "Batch"}
                      </span>
                      <StatusBadge
                        status={
                          s.sessionStatus === "Submitted"
                            ? "approved"
                            : s.sessionStatus === "Locked"
                              ? "under-review"
                              : s.sessionStatus === "Cancelled"
                                ? "rejected"
                                : "pending"
                        }
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.courseId?.code} · {formatTimeRange(s.startTime, s.endTime)} · {s.batchId?.classroom}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-slate-700">
                      Present: {s.summary.present} · Absent: {s.summary.absent} · Late: {s.summary.late} · Leave:{" "}
                      {s.summary.leave}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/faculty/attendance?sessionId=${s._id}`}>
                      <Eye /> Open Register
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Student Attendance Percentages</CardTitle>
            <CardDescription>Computed across submitted and locked sessions in your assigned batches.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-surface text-xs font-semibold text-slate-600 uppercase">
                    <th className="p-3.5">Student ID</th>
                    <th className="p-3.5">Name</th>
                    <th className="p-3.5">Batch</th>
                    <th className="p-3.5">Conducted</th>
                    <th className="p-3.5">Present</th>
                    <th className="p-3.5">Absent</th>
                    <th className="p-3.5">Late</th>
                    <th className="p-3.5">Leave</th>
                    <th className="p-3.5">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {studentStats.map((st) => (
                    <tr key={`${st.studentId}-${st.batchName}`}>
                      <td className="p-3.5 font-mono text-xs font-semibold text-royal-700">{st.studentCode}</td>
                      <td className="p-3.5 font-semibold text-navy-900">{st.fullName}</td>
                      <td className="p-3.5 text-slate-600">{st.batchName}</td>
                      <td className="p-3.5">{st.conducted}</td>
                      <td className="p-3.5 font-semibold text-green-700">{st.present}</td>
                      <td className="p-3.5 font-semibold text-red-700">{st.absent}</td>
                      <td className="p-3.5 text-amber-700">{st.late}</td>
                      <td className="p-3.5 text-royal-700">{st.leave}</td>
                      <td className="p-3.5 font-bold text-navy-900">{st.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
