import Link from "next/link";
import { CalendarCheck, CheckCircle2, ClipboardCheck, Layers, Percent, Users, XCircle } from "lucide-react";
import { AdminAttendanceCharts } from "@/components/dashboard/attendance/admin-attendance-charts";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatISTDateTime } from "@/lib/batch-time";
import { getAdminAttendanceOverviewData } from "@/services/attendance-admin";

export default async function AdminAttendanceOverviewPage() {
  const data = await getAdminAttendanceOverviewData();
  const { counts } = data;

  const kpis = [
    { label: "Total Active Students", value: counts.totalActiveStudents, icon: Users, tone: "bg-navy-50 text-navy-700" },
    { label: "Total Active Batches", value: counts.totalActiveBatches, icon: Layers, tone: "bg-royal-50 text-royal-600" },
    { label: "Today's Scheduled Classes", value: counts.todaysClasses, icon: CalendarCheck, tone: "bg-saffron-50 text-saffron-700" },
    { label: "Students Present Today", value: counts.presentToday, icon: CheckCircle2, tone: "bg-green-50 text-green-700" },
    { label: "Students Absent Today", value: counts.absentToday, icon: XCircle, tone: "bg-red-50 text-red-700" },
    { label: "On Leave Today", value: counts.leaveToday, icon: ClipboardCheck, tone: "bg-indigo-50 text-indigo-700" },
    { label: "Overall Attendance %", value: `${counts.overallPercentage}%`, icon: Percent, tone: "bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Attendance Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live attendance telemetry for {formatDateLabelIST(data.today)} (Asia/Kolkata)
            {data.holiday ? ` · Holiday: ${data.holiday.title}` : ""}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/attendance/batches">All Batch Attendance</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/attendance/reports">Reports</Link>
          </Button>
          <Button asChild variant="accent" size="sm">
            <Link href="/admin/attendance/take">Take Attendance</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{k.label}</p>
                  <p className="mt-2 font-heading text-3xl font-extrabold text-navy-900">{k.value}</p>
                </div>
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${k.tone}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AdminAttendanceCharts batchChart={data.batchChart} monthlyTrend={data.monthlyTrend} />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Today&apos;s Batch Attendance</CardTitle>
              <CardDescription>Status of active batches for {formatDateLabelIST(data.today)}.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/attendance/batches">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.todayOverview.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No active batches found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                      <th className="p-3">Batch</th>
                      <th className="p-3">Faculty</th>
                      <th className="p-3">Timing</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.todayOverview.map((row: {
                      batchId: string;
                      sessionId: string | null;
                      batchName: string;
                      courseCode: string;
                      facultyName: string;
                      timing: string;
                      attendanceState: string;
                    }) => (
                      <tr key={row.batchId}>
                        <td className="p-3 font-semibold text-navy-900">
                          {row.batchName} <span className="text-royal-600">({row.courseCode})</span>
                        </td>
                        <td className="p-3 text-slate-600">{row.facultyName}</td>
                        <td className="p-3 whitespace-nowrap">{row.timing}</td>
                        <td className="p-3">
                          <StatusBadge
                            status={
                              row.attendanceState === "Completed"
                                ? "approved"
                                : row.attendanceState === "Pending"
                                  ? "pending"
                                  : row.attendanceState === "Locked"
                                    ? "under-review"
                                    : "inactive"
                            }
                          />
                        </td>
                        <td className="p-3 text-right">
                          <Link
                            href={
                              row.sessionId
                                ? `/admin/attendance/take?sessionId=${row.sessionId}`
                                : `/admin/attendance/take?batchId=${row.batchId}&date=${data.today}`
                            }
                            className="font-semibold text-royal-600 hover:underline"
                          >
                            {row.sessionId ? "Open" : "Take"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recent Attendance Corrections</CardTitle>
            <CardDescription>Audit log of attendance edits and corrections.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentLogs.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No attendance edits recorded yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.recentLogs.map((log: {
                  _id: string;
                  studentId: { fullName: string } | null;
                  previousStatus: string;
                  newStatus: string;
                  changeReason: string;
                  changedBy: { fullName: string } | null;
                  changedAt: string;
                }) => (
                  <li key={log._id} className="rounded-xl border bg-surface p-3 text-xs">
                    <p className="font-semibold text-navy-900">
                      {log.studentId?.fullName ?? "Student"}: {log.previousStatus} → {log.newStatus}
                    </p>
                    {log.changeReason && <p className="mt-0.5 text-slate-600">{log.changeReason}</p>}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {log.changedBy?.fullName ?? "Admin"} · {formatISTDateTime(log.changedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
