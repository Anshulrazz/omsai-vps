"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, FileText, LoaderCircle, PlayCircle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatISTDateTime } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { ExaminationDTO } from "@/types";

export function ExamInstructionsClient({
  exam,
  inProgressAttemptId,
  attemptsUsed,
  remainingAttempts,
  canStart,
  resultAvailable,
}: {
  exam: ExaminationDTO;
  inProgressAttemptId: string | null;
  attemptsUsed: number;
  remainingAttempts: number;
  canStart: boolean;
  resultAvailable: boolean;
}) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(Boolean(inProgressAttemptId));
  const [starting, setStarting] = useState(false);

  const course = exam.courseId && typeof exam.courseId === "object" ? exam.courseId : null;
  const subject = exam.subjectId && typeof exam.subjectId === "object" ? exam.subjectId : null;

  async function handleStart() {
    if (!confirmed) {
      toast.error("Please confirm that you have read the examination instructions.");
      return;
    }
    setStarting(true);
    const res = await apiFetch(`/api/student/exams/${exam._id}/start`, { method: "POST" });
    setStarting(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    router.push(`/student/exams/${exam._id}/take`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/student/exams">
            <ArrowLeft className="size-4" /> Back to Tests
          </Link>
        </Button>
        {resultAvailable && (
          <Button asChild variant="default" size="sm">
            <Link href={`/student/exams/${exam._id}/result`}>
              <FileText className="size-4" /> View My Result
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-royal-600 uppercase">
                {course?.code ?? "Course"} {subject ? `· ${subject.subjectName}` : ""} · {exam.testCategory}
              </p>
              <CardTitle className="mt-1 text-2xl">{exam.title}</CardTitle>
              {exam.description && <CardDescription className="mt-1.5">{exam.description}</CardDescription>}
            </div>
            <StatusBadge status={inProgressAttemptId ? "in_progress" : exam.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-surface p-3.5 text-xs">
              <p className="text-slate-500 uppercase">Questions</p>
              <p className="mt-1 font-heading text-xl font-bold text-navy-900">{exam.totalQuestions}</p>
            </div>
            <div className="rounded-xl border bg-surface p-3.5 text-xs">
              <p className="text-slate-500 uppercase">Total / Pass Marks</p>
              <p className="mt-1 font-heading text-xl font-bold text-navy-900">
                {exam.totalMarks} <span className="text-sm font-medium text-slate-500">/ {exam.passingMarks}</span>
              </p>
            </div>
            <div className="rounded-xl border bg-surface p-3.5 text-xs">
              <p className="text-slate-500 uppercase">Duration</p>
              <p className="mt-1 flex items-center gap-1 font-heading text-xl font-bold text-royal-600">
                <Clock className="size-4" /> {exam.durationMinutes} min
              </p>
            </div>
            <div className="rounded-xl border bg-surface p-3.5 text-xs">
              <p className="text-slate-500 uppercase">Negative Marking</p>
              <p className="mt-1 font-heading text-base font-bold text-navy-900">
                {exam.negativeMarkingEnabled ? "Enabled" : "No Negative Marks"}
              </p>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border bg-surface p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-slate-500">Starts (IST):</span>{" "}
              <strong className="text-navy-900">{formatISTDateTime(exam.startDateTime)}</strong>
            </div>
            <div>
              <span className="text-slate-500">Ends (IST):</span>{" "}
              <strong className="text-navy-900">{formatISTDateTime(exam.endDateTime)}</strong>
            </div>
            <div>
              <span className="text-slate-500">Attempts Used:</span>{" "}
              <strong className="text-navy-900">
                {attemptsUsed} / {exam.maxAttempts}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Remaining Attempts:</span>{" "}
              <strong className="text-royal-600">{remainingAttempts}</strong>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border bg-white p-4">
            <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-navy-900">
              <ShieldAlert className="size-4 text-saffron-600" /> Important Examination Instructions
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-slate-600">
              {exam.instructions ||
                "1. Your timer is controlled by the institute server.\n2. Every answer you select is automatically saved.\n3. When the countdown ends, your examination will be submitted automatically."}
            </p>
          </div>

          {canStart ? (
            <div className="space-y-4 border-t pt-4">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-royal-50/50 p-3.5 text-sm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 accent-royal-600"
                />
                <span className="font-medium text-navy-900">
                  I have read all examination rules, timing, and marking guidelines, and I am ready to begin.
                </span>
              </label>

              <Button
                type="button"
                variant="accent"
                size="lg"
                className="w-full sm:w-auto"
                disabled={starting || !confirmed}
                onClick={() => void handleStart()}
              >
                {starting ? <LoaderCircle className="size-4 animate-spin" /> : <PlayCircle className="size-4" />}
                {inProgressAttemptId ? "Resume Examination" : "Start Examination"}
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertCircle className="size-4 shrink-0 text-amber-600" />
              <span>
                {remainingAttempts === 0
                  ? "You have used all allowed attempts for this examination."
                  : "This examination is not currently within its active attempt window."}
              </span>
            </div>
          )}

          {resultAvailable && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
              <CheckCircle2 className="size-4" /> Your previous submission result is available to view.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
