"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { formatISTDateTime } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { ExaminationDTO } from "@/types";

type ExamMenu = "available" | "upcoming" | "ongoing" | "completed" | "results" | "practice";

type StudentExamRow = ExaminationDTO & {
  studentState: "upcoming" | "available" | "in_progress" | "completed" | "expired" | "paused";
  attemptsUsed: number;
  remainingAttempts: number;
  canStart: boolean;
  resultVisible: boolean;
  latestScore: {
    marksObtained: number;
    totalMarks: number;
    percentage: number;
    resultStatus: string;
  } | null;
};

type ExamHistoryRow = {
  _id: string;
  examinationId: string;
  title: string;
  testCategory: string;
  subjectName: string;
  dateLabel: string;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  resultStatus: "pass" | "fail";
  canReview: boolean;
};

export function StudentExamsView({
  initialMenu = "available",
  embedded = false,
}: {
  initialMenu?: ExamMenu;
  embedded?: boolean;
}) {
  const [menu, setMenu] = useState<ExamMenu>(initialMenu);
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<StudentExamRow[]>([]);
  const [history, setHistory] = useState<ExamHistoryRow[]>([]);
  const [summary, setSummary] = useState({ totalCompleted: 0, averagePercentage: 0, highestPercentage: 0, passed: 0 });

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ exams: StudentExamRow[] }>("/api/student/exams"),
      apiFetch<{ history: ExamHistoryRow[]; summary: typeof summary }>("/api/student/exam-history"),
    ]).then(([exRes, histRes]) => {
      if (!active) return;
      if (exRes.success) setExams(exRes.data.exams);
      if (histRes.success) {
        setHistory(histRes.data.history);
        setSummary(histRes.data.summary);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredExams = useMemo(() => {
    switch (menu) {
      case "available":
        return exams.filter((e) => e.studentState === "available" || e.studentState === "in_progress");
      case "upcoming":
        return exams.filter((e) => e.studentState === "upcoming");
      case "ongoing":
        return exams.filter((e) => e.studentState === "in_progress");
      case "completed":
        return exams.filter((e) => e.studentState === "completed" || e.studentState === "expired");
      case "practice":
        return exams.filter((e) => e.testCategory === "Practice Test");
      default:
        return exams;
    }
  }, [exams, menu]);

  const MENU_ITEMS: { key: ExamMenu; label: string; icon: typeof GraduationCap }[] = [
    { key: "available", label: "Available Tests", icon: PlayCircle },
    { key: "upcoming", label: "Upcoming Tests", icon: CalendarClock },
    { key: "ongoing", label: "Ongoing Tests", icon: Clock },
    { key: "completed", label: "Completed Tests", icon: CheckCircle2 },
    { key: "results", label: "My Results", icon: Award },
    { key: "practice", label: "Practice Tests", icon: Sparkles },
  ];

  return (
    <div className="space-y-6">
      {embedded ? (
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold tracking-wider text-royal-600 uppercase">Online Tests &amp; Exams</p>
              <h2 className="mt-1 font-heading text-xl font-bold text-navy-900">MCQ Examination Portal</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Start scheduled examinations, attempt practice tests, and review published scorecards.
              </p>
            </div>
            <div className="flex gap-3 text-xs">
              <div className="rounded-xl border bg-surface px-3.5 py-2">
                <p className="text-slate-500">Completed</p>
                <p className="font-heading text-lg font-bold text-navy-900">{summary.totalCompleted}</p>
              </div>
              <div className="rounded-xl border bg-surface px-3.5 py-2">
                <p className="text-slate-500">Avg Score</p>
                <p className="font-heading text-lg font-bold text-royal-600">{summary.averagePercentage}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-lift sm:p-8">
          <div className="bg-grid-light pointer-events-none absolute inset-0" />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-semibold tracking-widest text-saffron-400 uppercase">
                Online Tests &amp; Exams
              </p>
              <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Online MCQ Examinations &amp; Results
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-100">
                Attempt batch-scheduled examinations, track real-time server timers, and inspect your published performance history.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
                <p className="font-heading text-xl font-extrabold text-saffron-400">{summary.totalCompleted}</p>
                <p className="text-[11px] text-navy-100">Completed</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
                <p className="font-heading text-xl font-extrabold text-white">{summary.averagePercentage}%</p>
                <p className="text-[11px] text-navy-100">Avg %</p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
                <p className="font-heading text-xl font-extrabold text-green-400">{summary.passed}</p>
                <p className="text-[11px] text-navy-100">Passed</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <Card className="p-2">
            <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = menu === item.key;
                return (
                  <li key={item.key} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setMenu(item.key)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold whitespace-nowrap transition",
                        active ? "bg-navy-800 text-white shadow-xs" : "text-slate-600 hover:bg-surface hover:text-navy-900",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2].map((n) => (
                <div key={n} className="h-48 animate-pulse rounded-2xl border bg-white/70" />
              ))}
            </div>
          ) : menu === "results" ? (
            history.length === 0 ? (
              <EmptyState
                icon={<Award />}
                title="No Published Examination Results Yet"
                description="Once you complete an examination and its results are released, your scorecards and PDF downloads will appear here."
              />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Examination History &amp; Scorecards</CardTitle>
                  <CardDescription>All published online MCQ test results for your account.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                          <th className="p-3">Test</th>
                          <th className="p-3">Subject</th>
                          <th className="p-3">Date</th>
                          <th className="p-3">Marks</th>
                          <th className="p-3">Percentage</th>
                          <th className="p-3">Result</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {history.map((h) => (
                          <tr key={h._id}>
                            <td className="p-3 font-semibold text-navy-900">{h.title}</td>
                            <td className="p-3 text-slate-600">{h.subjectName}</td>
                            <td className="p-3 text-slate-600">{h.dateLabel}</td>
                            <td className="p-3 font-bold">
                              {h.marksObtained}/{h.totalMarks}
                            </td>
                            <td className="p-3 font-bold text-royal-600">{h.percentage}%</td>
                            <td className="p-3">
                              <StatusBadge status={h.resultStatus} />
                            </td>
                            <td className="p-3">
                              <div className="flex justify-end gap-2">
                                <Button asChild size="sm" variant="outline">
                                  <Link href={`/student/exams/${h.examinationId}/result`}>View Result</Link>
                                </Button>
                                <Button asChild size="icon-sm" variant="ghost" title="Download PDF">
                                  <a href={`/api/student/exams/${h.examinationId}/result?format=pdf`}>
                                    <Download className="size-4" />
                                  </a>
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )
          ) : filteredExams.length === 0 ? (
            <EmptyState
              icon={<BookOpen />}
              title={`No ${MENU_ITEMS.find((m) => m.key === menu)?.label ?? "Tests"}`}
              description="Check other categories or ask your faculty coordinator when your next batch test is scheduled."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredExams.map((ex) => {
                const c = ex.courseId && typeof ex.courseId === "object" ? ex.courseId : null;
                const s = ex.subjectId && typeof ex.subjectId === "object" ? ex.subjectId : null;
                const bLabels = (ex.batchIds ?? [])
                  .map((b) => (typeof b === "object" && b ? b.batchName : ""))
                  .filter(Boolean)
                  .join(", ");

                return (
                  <Card key={ex._id} className="flex flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-royal-600 uppercase">
                            {c?.code ?? "Course"} {s ? `· ${s.subjectName}` : ""} · {ex.testCategory}
                          </p>
                          <h3 className="mt-1 font-heading text-base font-bold text-navy-900">{ex.title}</h3>
                        </div>
                        <StatusBadge status={ex.studentState} />
                      </div>

                      {bLabels && <p className="mt-1.5 text-xs text-slate-500">Batch: {bLabels}</p>}

                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border bg-surface p-3 text-xs">
                        <div>
                          <span className="text-slate-500">Questions:</span>{" "}
                          <strong className="text-navy-900">{ex.totalQuestions}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Max Marks:</span>{" "}
                          <strong className="text-navy-900">{ex.totalMarks}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Duration:</span>{" "}
                          <strong className="text-navy-900">{ex.durationMinutes} min</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Passing:</span>{" "}
                          <strong className="text-navy-900">{ex.passingMarks} marks</strong>
                        </div>
                      </div>

                      <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                        <p>Starts: {formatISTDateTime(ex.startDateTime)} IST</p>
                        <p>Ends: {formatISTDateTime(ex.endDateTime)} IST</p>
                        <p>
                          Remaining Attempts: <strong className="text-navy-900">{ex.remainingAttempts}</strong> / {ex.maxAttempts}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      {ex.resultVisible && ex.latestScore && (
                        <span className="text-xs font-bold text-navy-900">
                          Latest: {ex.latestScore.marksObtained}/{ex.latestScore.totalMarks} ({ex.latestScore.percentage}%)
                        </span>
                      )}
                      <div className="ml-auto flex gap-2">
                        {ex.resultVisible && (
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/student/exams/${ex._id}/result`}>
                              <FileText className="size-3.5" /> Result
                            </Link>
                          </Button>
                        )}
                        {ex.studentState === "in_progress" ? (
                          <Button asChild size="sm" variant="accent">
                            <Link href={`/student/exams/${ex._id}/take`}>Resume Exam</Link>
                          </Button>
                        ) : ex.canStart ? (
                          <Button asChild size="sm" variant="accent">
                            <Link href={`/student/exams/${ex._id}`}>Start Test</Link>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
