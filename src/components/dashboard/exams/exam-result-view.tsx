"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Download, MinusCircle, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/field";
import { formatDate } from "@/lib/utils";

type ReviewItem = {
  index: number;
  snapshotId: string;
  questionCode: string;
  questionText: string;
  questionImage: string;
  topic: string;
  options: { optionId: string; optionText: string }[];
  selectedOptionIds: string[];
  correctAnswers: string[];
  explanation: string;
  marks: number;
  negativeMarks: number;
  isCorrect: boolean;
  isUnanswered: boolean;
};

export function ExamResultView({
  data,
}: {
  data: {
    hasResult: boolean;
    resultReleased: boolean;
    releaseMode?: string;
    examTitle?: string;
    showAnswers?: boolean;
    studentName?: string;
    studentCode?: string;
    exam?: {
      _id: string;
      title: string;
      testCategory: string;
      passingMarks: number;
      negativeMarkingEnabled: boolean;
    };
    result?: {
      totalMarks: number;
      marksObtained: number;
      percentage: number;
      correctAnswers: number;
      incorrectAnswers: number;
      unansweredQuestions: number;
      resultStatus: "pass" | "fail";
      createdAt: string;
    };
    attemptNumber?: number;
    answerReview?: ReviewItem[];
  };
}) {
  if (!data.hasResult) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link href="/student/exams">
            <ArrowLeft className="size-4" /> Back to Online Tests
          </Link>
        </Button>
        <EmptyState
          icon={<Clock />}
          title="No Completed Attempt Found"
          description="You have not completed this examination yet."
        />
      </div>
    );
  }

  if (!data.resultReleased || !data.result || !data.exam) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link href="/student/exams">
            <ArrowLeft className="size-4" /> Back to Online Tests
          </Link>
        </Button>
        <EmptyState
          icon={<Clock />}
          title="Result Pending Publication"
          description={
            data.releaseMode === "after_end"
              ? "Your submission is saved. Results will become visible automatically after the examination window closes."
              : "Your submission is saved and will appear once released by the institute administrator."
          }
        />
      </div>
    );
  }

  const { result, exam } = data;
  const pct = Math.max(0, Math.min(100, result.percentage));
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/student/exams">
            <ArrowLeft className="size-4" /> Back to Online Tests
          </Link>
        </Button>
        <Button asChild variant="accent" size="sm">
          <a href={`/api/student/exams/${exam._id}/result?format=pdf`}>
            <Download className="size-4" /> Download Result PDF
          </a>
        </Button>
      </div>

      {/* Main Result Card */}
      <Card>
        <CardContent className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={result.resultStatus} />
              <span className="text-xs font-semibold text-slate-500">
                Attempt #{data.attemptNumber} · {formatDate(result.createdAt)}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-navy-900">{exam.title}</h1>
            <p className="text-sm text-slate-600">
              {data.studentName} ({data.studentCode}) · Passing Marks: {exam.passingMarks}
            </p>
            <p className="font-heading text-xl font-extrabold text-royal-600">
              Score: {result.marksObtained} / {result.totalMarks} Marks
            </p>
          </div>

          <div className="relative grid size-28 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="size-28 -rotate-90">
              <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="9" />
              <circle
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={result.resultStatus === "pass" ? "#16a34a" : "#dc2626"}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
              />
            </svg>
            <div className="absolute text-center">
              <span className="font-heading text-xl font-extrabold text-navy-900">{pct}%</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Breakdown Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-green-50 text-green-700">
              <CheckCircle2 className="size-5" />
            </span>
            <div>
              <p className="text-xs text-slate-500 uppercase">Correct</p>
              <p className="font-heading text-2xl font-bold text-navy-900">{result.correctAnswers}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-red-50 text-red-700">
              <XCircle className="size-5" />
            </span>
            <div>
              <p className="text-xs text-slate-500 uppercase">Incorrect</p>
              <p className="font-heading text-2xl font-bold text-navy-900">{result.incorrectAnswers}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600">
              <MinusCircle className="size-5" />
            </span>
            <div>
              <p className="text-xs text-slate-500 uppercase">Unanswered</p>
              <p className="font-heading text-2xl font-bold text-navy-900">{result.unansweredQuestions}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Answer Key Review */}
      {data.showAnswers && data.answerReview && data.answerReview.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Question &amp; Answer Review</CardTitle>
            <CardDescription>Review your responses, correct answers, and explanations.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.answerReview.map((q) => (
              <div key={q.snapshotId} className="rounded-2xl border bg-surface p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-heading text-sm font-bold text-navy-900">
                    Q{q.index}. {q.questionCode} ({q.topic})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600">+{q.marks} Marks</span>
                    <StatusBadge status={q.isUnanswered ? "pending" : q.isCorrect ? "pass" : "fail"} />
                  </div>
                </div>
                <p className="mt-2 text-sm font-medium text-navy-900">{q.questionText}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((o) => {
                    const isRight = q.correctAnswers.includes(o.optionId);
                    const isMine = q.selectedOptionIds.includes(o.optionId);
                    return (
                      <div
                        key={o.optionId}
                        className={`rounded-xl border px-3 py-2 ${
                          isRight
                            ? "border-green-500 bg-green-50 font-semibold text-green-900"
                            : isMine
                              ? "border-red-400 bg-red-50 text-red-900"
                              : "bg-white text-slate-700"
                        }`}
                      >
                        <strong>{o.optionId}.</strong> {o.optionText}
                        {isRight ? " ✓ Correct" : isMine ? " ✗ Your Answer" : ""}
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <p className="mt-3 rounded-xl border bg-white p-3 text-slate-700">
                    <strong>Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
