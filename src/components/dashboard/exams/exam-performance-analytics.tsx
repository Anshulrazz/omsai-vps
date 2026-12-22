"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, LoaderCircle, Search, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";

type StudentOpt = { _id: string; fullName: string; studentCode: string; phone: string };

type StudentPerfPayload = {
  student: { _id: string; fullName: string; studentCode: string; phone: string; email: string };
  summary: {
    totalAttempts: number;
    averagePercentage: number;
    highestScore: number;
    lowestScore: number;
    passed: number;
    failed: number;
  };
  subjectPerformance: { subject: string; attempts: number; avgPercentage: number }[];
  strongTopics: { topic: string; answered: number; accuracy: number }[];
  weakTopics: { topic: string; answered: number; accuracy: number }[];
  history: {
    attemptId: string;
    title: string;
    subject: string;
    date: string;
    marksObtained: number;
    maximumMarks: number;
    percentage: number;
    resultStatus: string;
  }[];
};

export function ExamPerformanceAnalytics({
  batchPerformance,
  students,
}: {
  batchPerformance: {
    batchId: string;
    batchName: string;
    batchCode: string;
    attempts: number;
    avgPercentage: number;
    passRate: number;
  }[];
  students: StudentOpt[];
}) {
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentData, setStudentData] = useState<StudentPerfPayload | null>(null);
  const [loadingStudent, setLoadingStudent] = useState(false);

  async function loadStudent(id: string) {
    setSelectedStudentId(id);
    if (!id) {
      setStudentData(null);
      return;
    }
    setLoadingStudent(true);
    const res = await apiFetch<StudentPerfPayload>(`/api/admin/exam-performance?studentId=${id}`);
    setLoadingStudent(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setStudentData(res.data);
  }

  return (
    <div className="space-y-8">
      {/* Batch-Wise Performance Chart & Table */}
      <Card>
        <CardHeader>
          <CardTitle>Batch-Wise Examination Performance</CardTitle>
          <CardDescription>Average score and pass percentage across training batches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {batchPerformance.length === 0 ? (
            <div className="grid h-64 place-items-center rounded-xl border border-dashed bg-surface text-sm text-muted-foreground">
              No completed batch examination results yet.
            </div>
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={batchPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="batchCode" tick={{ fontSize: 11, fill: "#5b6578" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#5b6578" }} />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 13 }} />
                    <Bar dataKey="avgPercentage" name="Avg Score %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="passRate" name="Pass Rate %" fill="#16A34A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                      <th className="p-3">Batch</th>
                      <th className="p-3">Evaluated Attempts</th>
                      <th className="p-3">Average %</th>
                      <th className="p-3">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {batchPerformance.map((b) => (
                      <tr key={b.batchId}>
                        <td className="p-3 font-semibold text-navy-900">
                          {b.batchName} <span className="text-royal-600">({b.batchCode})</span>
                        </td>
                        <td className="p-3">{b.attempts}</td>
                        <td className="p-3 font-bold text-navy-900">{b.avgPercentage}%</td>
                        <td className="p-3 font-semibold text-green-700">{b.passRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Individual Student Performance Lookup */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="size-5 text-royal-600" /> Individual Student Performance Analytics
          </CardTitle>
          <CardDescription>
            Select a student to inspect test history, subject performance, strong topics, and weak topics.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <NativeSelect
            value={selectedStudentId}
            onChange={(e) => void loadStudent(e.target.value)}
            className="w-full sm:max-w-md"
          >
            <option value="">Choose a student…</option>
            {students.map((st) => (
              <option key={st._id} value={st._id}>
                {st.fullName} ({st.studentCode}) — {st.phone}
              </option>
            ))}
          </NativeSelect>

          {loadingStudent && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> Loading student performance…
            </div>
          )}

          {studentData && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border bg-surface p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Attempts</p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-navy-900">
                    {studentData.summary.totalAttempts}
                  </p>
                </div>
                <div className="rounded-2xl border bg-surface p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Average Score</p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-royal-600">
                    {studentData.summary.averagePercentage}%
                  </p>
                </div>
                <div className="rounded-2xl border bg-surface p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Highest Score</p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-green-700">
                    {studentData.summary.highestScore}%
                  </p>
                </div>
                <div className="rounded-2xl border bg-surface p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Lowest Score</p>
                  <p className="mt-1 font-heading text-2xl font-extrabold text-amber-600">
                    {studentData.summary.lowestScore}%
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border p-4">
                  <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-green-700">
                    <TrendingUp className="size-4" /> Strong Topics (≥ 70%)
                  </h3>
                  {studentData.strongTopics.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">Not enough topic data yet.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-xs">
                      {studentData.strongTopics.map((t) => (
                        <li key={t.topic} className="flex justify-between rounded-lg bg-green-50 px-3 py-2 font-medium text-green-900">
                          <span>{t.topic}</span>
                          <span>{t.accuracy}%</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border p-4">
                  <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-red-700">
                    <TrendingDown className="size-4" /> Topics Needing Practice (&lt; 60%)
                  </h3>
                  {studentData.weakTopics.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">No weak topics identified.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-xs">
                      {studentData.weakTopics.map((t) => (
                        <li key={t.topic} className="flex justify-between rounded-lg bg-red-50 px-3 py-2 font-medium text-red-900">
                          <span>{t.topic}</span>
                          <span>{t.accuracy}%</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {studentData.history.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                        <th className="p-3">Test</th>
                        <th className="p-3">Subject</th>
                        <th className="p-3">Date</th>
                        <th className="p-3">Marks</th>
                        <th className="p-3">Percentage</th>
                        <th className="p-3">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {studentData.history.map((h) => (
                        <tr key={h.attemptId}>
                          <td className="p-3 font-semibold text-navy-900">{h.title}</td>
                          <td className="p-3 text-slate-600">{h.subject}</td>
                          <td className="p-3 text-slate-600">{h.date}</td>
                          <td className="p-3">
                            {h.marksObtained}/{h.maximumMarks}
                          </td>
                          <td className="p-3 font-bold text-royal-600">{h.percentage}%</td>
                          <td className="p-3">
                            <StatusBadge status={h.resultStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!studentData && !loadingStudent && (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed bg-surface p-6 text-xs text-muted-foreground">
              <Award className="size-5 text-saffron-600" /> Select any student above to view individual examination metrics.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
