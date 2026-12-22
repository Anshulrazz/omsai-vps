import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isValidObjectId } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { getExamAnalytics } from "@/services/exam-analytics";

export default async function AdminSingleExamAnalyticsPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  let data;
  try {
    data = await getExamAnalytics(id);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{data.exam.title} — Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.exam.totalQuestions} Questions · {data.exam.totalMarks} Marks (Pass: {data.exam.passingMarks})
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/exams/all">
            <ArrowLeft className="size-4" /> Back to Examinations
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Attempts", value: data.summary.totalAttempts },
          { label: "Avg Score %", value: `${data.summary.averagePercentage}%` },
          { label: "Highest Marks", value: data.summary.highestMarks },
          { label: "Lowest Marks", value: data.summary.lowestMarks },
          { label: "Pass Rate", value: `${data.summary.passRate}%` },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">{k.label}</p>
              <p className="mt-1 font-heading text-2xl font-extrabold text-navy-900">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Batch-Wise Breakdown</CardTitle>
          <CardDescription>Attempted vs not-attempted, highest/lowest marks, and pass/fail rates per batch.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.batchBreakdown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No batch breakdown available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                    <th className="p-3">Batch</th>
                    <th className="p-3">Total Students</th>
                    <th className="p-3">Attempted</th>
                    <th className="p-3">Not Attempted</th>
                    <th className="p-3">Avg Marks</th>
                    <th className="p-3">High / Low</th>
                    <th className="p-3">Pass / Fail %</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.batchBreakdown.map((b) => (
                    <tr key={b.batchId}>
                      <td className="p-3 font-semibold text-navy-900">
                        {b.batchName} ({b.batchCode})
                      </td>
                      <td className="p-3">{b.totalStudents}</td>
                      <td className="p-3 font-semibold text-royal-600">{b.studentsAttempted}</td>
                      <td className="p-3 text-slate-500">{b.studentsNotAttempted}</td>
                      <td className="p-3 font-bold">{b.averageMarks}</td>
                      <td className="p-3">
                        {b.highestMarks} / {b.lowestMarks}
                      </td>
                      <td className="p-3">
                        <span className="font-semibold text-green-700">{b.passPercentage}%</span> /{" "}
                        <span className="text-red-600">{b.failPercentage}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Most Frequently Missed Questions</CardTitle>
            <CardDescription>Questions with the highest error rates.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {data.mostMissed.map((q) => (
              <div key={q.snapshotId} className="rounded-xl border bg-surface p-3">
                <div className="flex justify-between font-bold text-navy-900">
                  <span>{q.questionCode} ({q.topic})</span>
                  <span className="text-red-600">{q.failureRate}% incorrect</span>
                </div>
                <p className="mt-1 text-slate-600">{q.questionText}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Topic-Wise Accuracy</CardTitle>
            <CardDescription>Student performance grouped by topic.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {data.topicPerformance.map((t) => (
              <div key={t.topic} className="flex items-center justify-between rounded-xl border bg-surface px-3.5 py-2.5">
                <span className="font-semibold text-navy-900">{t.topic}</span>
                <span className="font-bold text-royal-600">
                  {t.accuracy}% ({t.correct}/{t.answered})
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
