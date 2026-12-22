import Link from "next/link";
import { Award, CalendarClock, CheckCircle2, ClipboardList, Database, FileText, Percent, PlayCircle, Plus } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatISTDateTime } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { getAdminExamDashboardData } from "@/services/exam-analytics";

export default async function AdminExamDashboardPage() {
  await connectDB();
  const data = await getAdminExamDashboardData();
  const { counts } = data;

  const kpis = [
    { label: "Total Examinations", value: counts.totalExams, icon: FileText, tone: "bg-navy-50 text-navy-700" },
    { label: "Upcoming Exams", value: counts.upcomingExams, icon: CalendarClock, tone: "bg-royal-50 text-royal-600" },
    { label: "Active Exams", value: counts.activeExams, icon: PlayCircle, tone: "bg-green-50 text-green-700" },
    { label: "Completed Exams", value: counts.completedExams, icon: CheckCircle2, tone: "bg-slate-100 text-slate-700" },
    { label: "MCQ Question Bank", value: counts.totalQuestions, icon: Database, tone: "bg-saffron-50 text-saffron-700" },
    { label: "Student Attempts", value: counts.totalAttempts, icon: ClipboardList, tone: "bg-indigo-50 text-indigo-700" },
    { label: "Avg Student Score", value: `${counts.averageScorePercentage}%`, icon: Award, tone: "bg-amber-50 text-amber-700" },
    { label: "Overall Pass Rate", value: `${counts.overallPassPercentage}%`, icon: Percent, tone: "bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Examination Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live MCQ Question Bank, scheduled online examinations, submissions, and batch performance overview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/exams/question-bank">Question Bank</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/exams/results">Results &amp; Reports</Link>
          </Button>
          <Button asChild variant="accent" size="sm">
            <Link href="/admin/exams/create">
              <Plus className="size-4" /> Create New Test
            </Link>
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
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{k.label}</p>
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

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent &amp; Active Examinations</CardTitle>
              <CardDescription>Latest tests published or drafted in MongoDB.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/exams/all">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentExams.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No examinations created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentExams.map((ex) => (
                  <div key={ex._id} className="flex items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{ex.title}</p>
                      <p className="text-slate-500">
                        {ex.courseId?.code ?? ""} · {ex.totalQuestions} Q · {ex.totalMarks} Marks
                      </p>
                    </div>
                    <StatusBadge status={ex.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Upcoming Examination Schedule</CardTitle>
            <CardDescription>Scheduled tests with IST start and end windows.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.upcomingSchedule.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No upcoming examinations scheduled.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingSchedule.map((ex) => (
                  <div key={ex._id} className="flex items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{ex.title}</p>
                      <p className="text-slate-500">
                        Starts: {formatISTDateTime(ex.startDateTime)} · {ex.durationMinutes} min
                      </p>
                    </div>
                    <StatusBadge status={ex.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Recent Student Submissions</CardTitle>
            <CardDescription>Auto-evaluated MCQ test scores.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentSubmissions.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No student submissions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                      <th className="p-2.5">Student</th>
                      <th className="p-2.5">Test</th>
                      <th className="p-2.5">Score</th>
                      <th className="p-2.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.recentSubmissions.map((s) => (
                      <tr key={s._id}>
                        <td className="p-2.5">
                          <p className="font-semibold text-navy-900">{s.studentName}</p>
                          <p className="text-[11px] text-royal-600">{s.studentCode}</p>
                        </td>
                        <td className="p-2.5 text-slate-700">{s.examinationTitle}</td>
                        <td className="p-2.5 font-bold">
                          {s.marksObtained}/{s.totalMarks} ({s.percentage}%)
                        </td>
                        <td className="p-2.5">
                          <StatusBadge status={s.resultStatus} />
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
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Batch-Wise Performance</CardTitle>
              <CardDescription>Average score and pass rates.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/exams/performance">Analytics</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.batchPerformance.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No batch result data yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.batchPerformance.map((b) => (
                  <li key={b.batchId} className="flex items-center justify-between gap-2 rounded-xl border bg-surface px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-navy-900">{b.batchName}</p>
                      <p className="text-slate-500">{b.attempts} attempt(s)</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-royal-600">Avg {b.avgPercentage}%</p>
                      <p className="text-[11px] text-green-700">Pass {b.passRate}%</p>
                    </div>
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
