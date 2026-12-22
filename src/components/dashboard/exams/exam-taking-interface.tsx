"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  LoaderCircle,
  Send,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/http";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

type RunnerQuestion = {
  index: number;
  snapshotId: string;
  questionCode: string;
  questionText: string;
  questionImage: string;
  topic: string;
  difficulty: string;
  questionType: "single" | "multiple";
  marks: number;
  negativeMarks: number;
  options: { optionId: string; optionText: string; optionImage: string }[];
};

type AnswerState = {
  selectedOptionIds: string[];
  isMarkedForReview: boolean;
  visited: boolean;
};

type AttemptPayload = {
  active: boolean;
  expired?: boolean;
  attemptId?: string;
  expiresAt?: string;
  remainingSeconds?: number;
  warnOnTabSwitch?: boolean;
  examMeta?: {
    title: string;
    allowBackNavigation: boolean;
    course?: { code?: string; title?: string } | null;
  };
  questions?: RunnerQuestion[];
  answers?: { questionSnapshotId: string; selectedOptionIds: string[]; isMarkedForReview: boolean; visited: boolean }[];
};

function formatCountdown(secs: number) {
  const s = Math.max(0, Math.floor(secs));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function ExamTakingInterface({
  examId,
  studentName,
  studentCode,
}: {
  examId: string;
  studentName: string;
  studentCode: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [attemptId, setAttemptId] = useState("");
  const [expiresAtMs, setExpiresAtMs] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [questions, setQuestions] = useState<RunnerQuestion[]>([]);
  const [examTitle, setExamTitle] = useState("Online Examination");
  const [courseLabel, setCourseLabel] = useState("");
  const [allowBackNav, setAllowBackNav] = useState(true);
  const [warnOnTabSwitch, setWarnOnTabSwitch] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, AnswerState>>({});
  const [saveState, setSaveState] = useState<"saved" | "saving" | "offline">("saved");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const warned5Min = useRef(false);
  const warned1Min = useRef(false);
  const autoSubmittedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initial load or resume of active attempt from server
  useEffect(() => {
    let active = true;
    async function init() {
      const checkRes = await apiFetch<AttemptPayload>(`/api/student/exams/${examId}/attempt`);

      if (!active) return;

      if (checkRes.success && checkRes.data.expired) {
        router.replace(`/student/exams/${examId}/result`);
        return;
      }

      if (!checkRes.success || !checkRes.data.active || !checkRes.data.attemptId) {
        // Attempt not started yet -> call /start (or redirect to instructions)
        const startRes = await apiFetch<{
          attemptId: string;
          expiresAt: string;
          remainingSeconds: number;
          warnOnTabSwitch: boolean;
          questions: RunnerQuestion[];
          answers: { questionSnapshotId: string; selectedOptionIds: string[]; isMarkedForReview: boolean; visited: boolean }[];
        }>(`/api/student/exams/${examId}/start`, { method: "POST" });

        if (!active) return;
        if (!startRes.success) {
          toast.error(startRes.error.message);
          router.replace(`/student/exams/${examId}`);
          return;
        }
        // Reload meta cleanly via attempt endpoint
        const metaRes = await apiFetch<AttemptPayload>(`/api/student/exams/${examId}/attempt`);
        if (!active || !metaRes.success || !metaRes.data.active) return;
        hydrateFromPayload(metaRes.data);
        return;
      }

      hydrateFromPayload(checkRes.data);
    }

    function hydrateFromPayload(payload: {
      attemptId?: string;
      expiresAt?: string;
      remainingSeconds?: number;
      warnOnTabSwitch?: boolean;
      examMeta?: { title: string; allowBackNavigation: boolean; course?: { code?: string; title?: string } | null };
      questions?: RunnerQuestion[];
      answers?: { questionSnapshotId: string; selectedOptionIds: string[]; isMarkedForReview: boolean; visited: boolean }[];
    }) {
      const qs = payload.questions ?? [];
      setAttemptId(payload.attemptId ?? "");
      setExpiresAtMs(payload.expiresAt ? new Date(payload.expiresAt).getTime() : Date.now());
      setRemainingSeconds(payload.remainingSeconds ?? 0);
      setQuestions(qs);
      setExamTitle(payload.examMeta?.title ?? "Online Examination");
      setCourseLabel(
        payload.examMeta?.course ? `${payload.examMeta.course.code ?? ""} — ${payload.examMeta.course.title ?? ""}` : "",
      );
      setAllowBackNav(payload.examMeta?.allowBackNavigation ?? true);
      setWarnOnTabSwitch(payload.warnOnTabSwitch ?? true);

      const map: Record<string, AnswerState> = {};
      for (const a of payload.answers ?? []) {
        map[a.questionSnapshotId] = {
          selectedOptionIds: a.selectedOptionIds ?? [],
          isMarkedForReview: Boolean(a.isMarkedForReview),
          visited: Boolean(a.visited),
        };
      }
      if (qs[0] && !map[qs[0].snapshotId]) {
        map[qs[0].snapshotId] = { selectedOptionIds: [], isMarkedForReview: false, visited: true };
      }
      setAnswersMap(map);
      setLoading(false);
    }

    void init();
    return () => {
      active = false;
    };
  }, [examId, router]);

  const handleFinalize = useCallback(
    async (auto = false) => {
      if (autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      setSubmitting(true);
      const res = await apiFetch<{ redirectTo: string }>(`/api/student/exams/${examId}/submit`, {
        method: "POST",
        json: { attemptId },
      });
      setSubmitting(false);
      if (!res.success) {
        autoSubmittedRef.current = false;
        toast.error(res.error.message);
        return;
      }
      toast.success(auto ? "Time expired — examination submitted automatically." : "Examination submitted successfully!");
      router.replace(res.data.redirectTo || `/student/exams/${examId}/result`);
    },
    [examId, attemptId, router],
  );

  // Server-anchored countdown tick
  useEffect(() => {
    if (loading || !expiresAtMs) return;
    const interval = setInterval(() => {
      const rem = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(rem);

      if (rem <= 300 && rem > 60 && !warned5Min.current) {
        warned5Min.current = true;
        toast.warning("5 minutes remaining in your examination.");
      }
      if (rem <= 60 && rem > 0 && !warned1Min.current) {
        warned1Min.current = true;
        toast.error("1 minute remaining — please review and submit.");
      }
      if (rem <= 0 && !autoSubmittedRef.current) {
        void handleFinalize(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [loading, expiresAtMs, handleFinalize]);

  // Tab visibility warning + non-punitive audit event
  useEffect(() => {
    if (loading || !attemptId) return;
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        if (warnOnTabSwitch) {
          toast.warning("Tab switch detected — stay on the examination screen.");
        }
        void apiFetch(`/api/student/exams/${examId}/answer`, {
          method: "POST",
          json: { attemptId, tabSwitchEvent: true },
        });
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [loading, attemptId, examId, warnOnTabSwitch]);

  const persistAnswer = useCallback(
    async (questionSnapshotId: string, state: AnswerState) => {
      if (!attemptId) return;
      setSaveState("saving");
      const res = await apiFetch<{ expired?: boolean; remainingSeconds?: number }>(
        `/api/student/exams/${examId}/answer`,
        {
          method: "POST",
          json: {
            attemptId,
            questionSnapshotId,
            selectedOptionIds: state.selectedOptionIds,
            isMarkedForReview: state.isMarkedForReview,
            visited: true,
          },
        },
      );
      if (!res.success) {
        setSaveState("offline");
        return;
      }
      if (res.data.expired) {
        void handleFinalize(true);
        return;
      }
      if (typeof res.data.remainingSeconds === "number") {
        setRemainingSeconds(res.data.remainingSeconds);
      }
      setSaveState("saved");
    },
    [attemptId, examId, handleFinalize],
  );

  function updateAnswer(snapshotId: string, next: AnswerState, immediate = false) {
    setAnswersMap((prev) => ({ ...prev, [snapshotId]: next }));
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (immediate) {
      void persistAnswer(snapshotId, next);
    } else {
      setSaveState("saving");
      saveTimerRef.current = setTimeout(() => {
        void persistAnswer(snapshotId, next);
      }, 250);
    }
  }

  function goToQuestion(idx: number) {
    if (idx < 0 || idx >= questions.length) return;
    if (!allowBackNav && idx < currentIdx) {
      toast.info("Back navigation is disabled for this examination.");
      return;
    }
    const targetQ = questions[idx]!;
    const curState = answersMap[targetQ.snapshotId] ?? {
      selectedOptionIds: [],
      isMarkedForReview: false,
      visited: true,
    };
    if (!curState.visited) {
      updateAnswer(targetQ.snapshotId, { ...curState, visited: true }, true);
    }
    setCurrentIdx(idx);
  }

  const summary = useMemo(() => {
    let answered = 0;
    let marked = 0;
    for (const q of questions) {
      const st = answersMap[q.snapshotId];
      if (st?.selectedOptionIds?.length) answered += 1;
      if (st?.isMarkedForReview) marked += 1;
    }
    return {
      total: questions.length,
      answered,
      unanswered: questions.length - answered,
      marked,
    };
  }, [questions, answersMap]);

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle className="size-8 animate-spin text-royal-600" />
        Loading your examination session…
      </div>
    );
  }

  const currentQ = questions[currentIdx];
  if (!currentQ) return null;
  const curAns = answersMap[currentQ.snapshotId] ?? {
    selectedOptionIds: [],
    isMarkedForReview: false,
    visited: true,
  };

  function toggleOption(optionId: string) {
    if (!currentQ) return;
    const prevSel = curAns.selectedOptionIds;
    const nextSel =
      currentQ.questionType === "single"
        ? [optionId]
        : prevSel.includes(optionId)
          ? prevSel.filter((id) => id !== optionId)
          : [...prevSel, optionId];
    updateAnswer(currentQ.snapshotId, { ...curAns, selectedOptionIds: nextSel, visited: true });
  }

  return (
    <div className="space-y-5">
      {/* Examination Header */}
      <div className="rounded-2xl bg-navy-950 p-4 text-white shadow-lift sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <p className="text-[11px] font-bold tracking-widest text-saffron-400 uppercase">{SITE.name}</p>
            <h1 className="mt-0.5 text-lg font-bold text-white sm:text-xl">{examTitle}</h1>
            <p className="mt-1 text-xs text-navy-200">
              {studentName} ({studentCode}) {courseLabel ? `· ${courseLabel}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium">
              {saveState === "saving" ? (
                <>
                  <LoaderCircle className="size-3.5 animate-spin text-saffron-400" /> Saving…
                </>
              ) : saveState === "offline" ? (
                <>
                  <WifiOff className="size-3.5 text-red-400" /> Offline — Retrying
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 text-green-400" /> Auto-Saved
                </>
              )}
            </span>

            <div
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2 font-heading text-sm font-extrabold",
                remainingSeconds <= 60
                  ? "animate-pulse bg-red-600 text-white"
                  : remainingSeconds <= 300
                    ? "bg-amber-500 text-navy-950"
                    : "bg-white text-navy-950",
              )}
            >
              <Clock className="size-4" />
              <span>{formatCountdown(remainingSeconds)} Remaining</span>
            </div>

            <Button variant="accent" size="sm" onClick={() => setSubmitOpen(true)}>
              <Send className="size-3.5" /> Submit Examination
            </Button>
          </div>
        </div>
      </div>

      {/* Main Question & Palette Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardContent className="space-y-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-xs">
              <span className="font-heading text-sm font-bold text-navy-900">
                Question {String(currentIdx + 1).padStart(2, "0")} / {String(questions.length).padStart(2, "0")}
              </span>
              <div className="flex items-center gap-3 text-slate-600">
                <span>Topic: {currentQ.topic}</span>
                <span className="rounded-md bg-green-50 px-2 py-0.5 font-semibold text-green-700">
                  +{currentQ.marks} Mark(s)
                </span>
                {currentQ.negativeMarks > 0 && (
                  <span className="rounded-md bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                    -{currentQ.negativeMarks}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-base leading-relaxed font-semibold text-navy-900 sm:text-lg">{currentQ.questionText}</p>
              {currentQ.questionImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentQ.questionImage}
                  alt={`Diagram for ${currentQ.questionCode}`}
                  className="max-h-64 rounded-xl border object-contain"
                />
              )}

              <div className="space-y-2.5 pt-2">
                {currentQ.options.map((opt) => {
                  const selected = curAns.selectedOptionIds.includes(opt.optionId);
                  return (
                    <label
                      key={opt.optionId}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition",
                        selected
                          ? "border-royal-600 bg-royal-50/80 font-semibold text-navy-950 shadow-2xs"
                          : "border-slate-200 bg-white hover:border-royal-300 hover:bg-surface",
                      )}
                    >
                      <input
                        type={currentQ.questionType === "single" ? "radio" : "checkbox"}
                        name={`q_${currentQ.snapshotId}`}
                        checked={selected}
                        onChange={() => toggleOption(opt.optionId)}
                        className="mt-0.5 size-4 shrink-0 accent-royal-600"
                      />
                      <span>
                        <strong className="mr-1.5 text-royal-600">{opt.optionId}.</strong>
                        {opt.optionText}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={curAns.isMarkedForReview ? "accent" : "outline"}
                  size="sm"
                  onClick={() =>
                    updateAnswer(
                      currentQ.snapshotId,
                      { ...curAns, isMarkedForReview: !curAns.isMarkedForReview, visited: true },
                      true,
                    )
                  }
                >
                  <Bookmark className="size-3.5" />
                  {curAns.isMarkedForReview ? "Marked for Review" : "Mark for Review"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={curAns.selectedOptionIds.length === 0}
                  onClick={() =>
                    updateAnswer(currentQ.snapshotId, { ...curAns, selectedOptionIds: [], visited: true }, true)
                  }
                >
                  <Eraser className="size-3.5" /> Clear Answer
                </Button>
              </div>

              <div className="flex gap-2">
                {allowBackNav && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentIdx <= 0}
                    onClick={() => goToQuestion(currentIdx - 1)}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                )}
                {currentIdx < questions.length - 1 ? (
                  <Button type="button" variant="default" size="sm" onClick={() => goToQuestion(currentIdx + 1)}>
                    Next <ChevronRight className="size-4" />
                  </Button>
                ) : (
                  <Button type="button" variant="accent" size="sm" onClick={() => setSubmitOpen(true)}>
                    Finish &amp; Submit
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Question Palette */}
        <Card className="lg:col-span-4">
          <CardContent className="space-y-4 p-5">
            <h2 className="font-heading text-sm font-bold text-navy-900">Question Palette</h2>

            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5">
              {questions.map((q, idx) => {
                const st = answersMap[q.snapshotId];
                const answered = Boolean(st?.selectedOptionIds?.length);
                const review = Boolean(st?.isMarkedForReview);
                const visited = Boolean(st?.visited);

                let colorClass = "bg-slate-200 text-slate-700"; // Not visited (Grey)
                if (answered && review) colorClass = "bg-purple-600 text-white"; // Answered + Review (Purple)
                else if (review) colorClass = "bg-amber-500 text-navy-950"; // Marked for Review (Orange)
                else if (answered) colorClass = "bg-green-600 text-white"; // Answered (Green)
                else if (visited) colorClass = "bg-red-500 text-white"; // Visited but Not Answered (Red)

                return (
                  <button
                    key={q.snapshotId}
                    type="button"
                    onClick={() => goToQuestion(idx)}
                    className={cn(
                      "grid size-10 place-items-center rounded-xl font-heading text-xs font-bold transition",
                      colorClass,
                      idx === currentIdx && "ring-2 ring-navy-900 ring-offset-2",
                    )}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-slate-200" /> Not Visited
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-red-500" /> Visited Only
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-green-600" /> Answered ({summary.answered})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-amber-500" /> Review ({summary.marked})
              </span>
              <span className="col-span-2 flex items-center gap-1.5">
                <span className="size-3 rounded bg-purple-600" /> Answered &amp; Marked for Review
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Submit Confirmation Dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-saffron-600" />
              Are you sure you want to submit your examination?
            </DialogTitle>
            <DialogDescription>Once submitted, you cannot change your answers for this attempt.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 rounded-2xl border bg-surface p-4 text-xs">
            <div>
              <p className="text-slate-500">Total Questions</p>
              <p className="font-heading text-lg font-bold text-navy-900">{summary.total}</p>
            </div>
            <div>
              <p className="text-slate-500">Answered</p>
              <p className="font-heading text-lg font-bold text-green-700">{summary.answered}</p>
            </div>
            <div>
              <p className="text-slate-500">Unanswered</p>
              <p className="font-heading text-lg font-bold text-red-600">{summary.unanswered}</p>
            </div>
            <div>
              <p className="text-slate-500">Marked for Review</p>
              <p className="font-heading text-lg font-bold text-amber-600">{summary.marked}</p>
            </div>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>
              Continue Examination
            </Button>
            <Button type="button" variant="accent" disabled={submitting} onClick={() => void handleFinalize(false)}>
              {submitting && <LoaderCircle className="size-4 animate-spin" />}
              Confirm Final Submit
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
