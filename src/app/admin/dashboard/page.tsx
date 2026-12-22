import Link from "next/link";
import { ArrowRight, BookOpen, CalendarClock, Clock, GraduationCap, Inbox, Users } from "lucide-react";
import { AdminCharts } from "@/components/dashboard/admin-charts";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getAdminDashboardData } from "@/services/admin-dashboard";

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();
  const { counts } = data;

  const kpis = [
    {
      label: "Registered Students",
      value: counts.totalStudents,
      sub: `${counts.activeStudents} active accounts`,
      href: "/admin/students",
      icon: Users,
      tone: "bg-navy-50 text-navy-700",
    },
    {
      label: "Pending Applications",
      value: counts.pendingApplications,
      sub: `${counts.approvedApplications} approved · ${counts.totalApplications} total`,
      href: "/admin/students?tab=applications",
      icon: Clock,
      tone: "bg-amber-50 text-amber-700",
    },
    {
      label: "Total Enquiries",
      value: counts.totalEnquiries,
      sub: `${counts.pendingEnquiries} pending follow-up`,
      href: "/admin/enquiries",
      icon: Inbox,
      tone: "bg-royal-50 text-royal-600",
    },
    {
      label: "Total Courses",
      value: counts.totalCourses,
      sub: `${counts.publishedCourses} published on site`,
      href: "/admin/courses",
      icon: BookOpen,
      tone: "bg-green-50 text-green-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Institute Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time database summary across students, applications, enquiries, and training courses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/batches">
              <CalendarClock className="size-4" /> Batches ({counts.activeBatches})
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/students?tab=applications">Review Applications</Link>
          </Button>
          <Button asChild variant="accent" size="sm">
            <Link href="/admin/courses">Manage Courses</Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link key={k.label} href={k.href} className="group block">
              <Card className="h-full transition group-hover:-translate-y-0.5 group-hover:border-royal-200 group-hover:shadow-lift">
                <CardContent className="flex items-start justify-between gap-4 p-5">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{k.label}</p>
                    <p className="mt-2 font-heading text-3xl font-extrabold text-navy-900">{k.value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{k.sub}</p>
                  </div>
                  <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${k.tone}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Batch Management Quick Strip */}
      <Card className="border-navy-100 bg-white">
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-saffron-50 text-saffron-700">
              <CalendarClock className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-navy-900">
                Batch &amp; Hourly Timetable Management
              </h2>
              <p className="text-sm text-muted-foreground">
                {counts.activeBatches} active batch(es) ({counts.totalBatches} total) ·{" "}
                {counts.activeBatchAssignments} active student batch assignment(s)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/batches/timetable">Timetable</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/batches/assign">Assign Students</Link>
            </Button>
            <Button asChild variant="default" size="sm">
              <Link href="/admin/batches">Manage Batches</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <AdminCharts monthlyActivity={data.monthlyActivity} applicationsByStatus={data.applicationsByStatus} />

      {/* Recent Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Registrations</CardTitle>
              <CardDescription>Latest student accounts created online.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/students">
                All <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentStudents.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No student registrations yet.</p>
            ) : (
              <ul className="divide-y">
                {data.recentStudents.map((s) => (
                  <li key={s._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{s.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {s.phone} · {s.email}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status={s.status} />
                      <p className="mt-1 text-[11px] text-slate-400">{formatDate(s.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Enquiries</CardTitle>
              <CardDescription>Latest enquiries submitted on the website.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/enquiries">
                All <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentEnquiries.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No enquiries received yet.</p>
            ) : (
              <ul className="divide-y">
                {data.recentEnquiries.map((e) => (
                  <li key={e._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{e.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {e.phone} {e.courseInterested ? `· ${e.courseInterested}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status={e.status} />
                      <p className="mt-1 text-[11px] text-slate-400">{formatDate(e.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Applications & Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="size-5 text-royal-600" /> Recent Course Applications
              </CardTitle>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/students?tab=applications">
                Review <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentApplications.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No course applications submitted yet.</p>
            ) : (
              <ul className="divide-y">
                {data.recentApplications.map((a) => (
                  <li key={a._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">
                        {a.studentId?.fullName ?? "Student"} — {a.courseId?.code ?? "Course"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.selectedDuration} · {a.studentId?.phone}
                      </p>
                    </div>
                    <StatusBadge status={a.applicationStatus} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Admin Activity Log</CardTitle>
            <CardDescription>Audit trail of administrative changes.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No logged admin actions yet.</p>
            ) : (
              <ul className="divide-y">
                {data.recentActivity.map((log) => (
                  <li key={log._id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-navy-900">{log.details || `${log.action} ${log.entity}`}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">By {log.adminName || "Admin"}</p>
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
