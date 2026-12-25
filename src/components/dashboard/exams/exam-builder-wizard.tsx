"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Database,
  FileJson,
  History,
  LoaderCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { formatTimeRange } from "@/lib/batch-time";
import {
  EXAM_CATEGORIES,
  RESULT_RELEASE_MODES,
  type BatchDTO,
  type CourseDTO,
  type ExamCategory,
  type ExaminationDTO,
  type QuestionBankDTO,
  type ResultReleaseMode,
  type SubjectDTO,
} from "@/types";
import { QuestionEditorForm } from "./question-editor-form";
import { QuestionPickerModal } from "./question-picker-modal";
import { JsonQuestionImportDialog } from "./json-import-dialog";

type SelectedExamQuestion = {
  questionId: string;
  questionCode: string;
  questionText: string;
  topic: string;
  difficulty: QuestionBankDTO["difficulty"];
  marks: number;
  negativeMarks: number;
};

type StudentOption = { _id: string; fullName: string; studentCode: string };

function toISTInputValue(d: Date | string) {
  const dt = new Date(d);
  // Format in Asia/Kolkata as YYYY-MM-DDTHH:mm
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dt);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function ExamBuilderWizard({
  mode = "admin",
  courses,
  subjects,
  batches,
  students = [],
  canSchedule = true,
  initialExam,
  redirectPath,
}: {
  mode?: "admin" | "faculty";
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  subjects: SubjectDTO[];
  batches: BatchDTO[];
  students?: StudentOption[];
  canSchedule?: boolean;
  initialExam?: ExaminationDTO | null;
  redirectPath?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);

  const initCourseId =
    initialExam?.courseId && typeof initialExam.courseId === "object"
      ? initialExam.courseId._id
      : (initialExam?.courseId as string) || courses[0]?._id || "";
  const initSubjectId =
    initialExam?.subjectId && typeof initialExam.subjectId === "object"
      ? initialExam.subjectId._id
      : (initialExam?.subjectId as string) || "";

  // Step 1: Basic Info
  const [title, setTitle] = useState(initialExam?.title ?? "");
  const [description, setDescription] = useState(initialExam?.description ?? "");
  const [courseId, setCourseId] = useState(initCourseId);
  const [subjectId, setSubjectId] = useState(initSubjectId);
  const [topic, setTopic] = useState(initialExam?.topic ?? "");
  const [testCategory, setTestCategory] = useState<ExamCategory>(initialExam?.testCategory ?? "Monthly Test");
  const [instructions, setInstructions] = useState(
    initialExam?.instructions ??
      "1. Read each question carefully before selecting an answer.\n2. Your answers save automatically as you navigate.\n3. Do not refresh unnecessarily or switch browser tabs during a timed examination.",
  );

  // Step 2: Question Selection
  const [questions, setQuestions] = useState<SelectedExamQuestion[]>(
    initialExam?.questionSnapshots?.map((q) => ({
      questionId: String(q.sourceQuestionId),
      questionCode: q.questionCode,
      questionText: q.questionText,
      topic: q.topic,
      difficulty: q.difficulty,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
    })) ?? [],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<"bank" | "previous_test">("bank");
  const [newQOpen, setNewQOpen] = useState(false);

  // Step 3: Exam Settings
  const [nowDefaults] = useState(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
    return { start: toISTInputValue(start), end: toISTInputValue(end) };
  });
  const [durationMinutes, setDurationMinutes] = useState(initialExam?.durationMinutes ?? 30);
  const [passingMarks, setPassingMarks] = useState(initialExam?.passingMarks ?? 1);
  const [negativeMarkingEnabled, setNegativeMarkingEnabled] = useState(initialExam?.negativeMarkingEnabled ?? false);
  const [startDateTime, setStartDateTime] = useState(
    initialExam?.startDateTime ? toISTInputValue(initialExam.startDateTime) : nowDefaults.start,
  );
  const [endDateTime, setEndDateTime] = useState(
    initialExam?.endDateTime ? toISTInputValue(initialExam.endDateTime) : nowDefaults.end,
  );
  const [maxAttempts, setMaxAttempts] = useState(initialExam?.maxAttempts ?? 1);
  const [randomizeQuestions, setRandomizeQuestions] = useState(initialExam?.randomizeQuestions ?? false);
  const [randomizeOptions, setRandomizeOptions] = useState(initialExam?.randomizeOptions ?? false);
  const [allowBackNavigation, setAllowBackNavigation] = useState(initialExam?.allowBackNavigation ?? true);
  const [showOneQuestionAtATime, setShowOneQuestionAtATime] = useState(initialExam?.showOneQuestionAtATime ?? true);
  const [resultReleaseMode, setResultReleaseMode] = useState<ResultReleaseMode>(
    initialExam?.resultReleaseMode ?? "immediate",
  );
  const [showCorrectAnswersAfterSubmission, setShowCorrectAnswersAfterSubmission] = useState(
    initialExam?.showCorrectAnswersAfterSubmission ?? true,
  );
  const [allowResultReview, setAllowResultReview] = useState(initialExam?.allowResultReview ?? true);

  // Step 4: Batch & Student Assignment
  const [assignAllCourseBatches, setAssignAllCourseBatches] = useState(false);
  const [batchIds, setBatchIds] = useState<string[]>(
    initialExam?.batchIds?.map((b) => (typeof b === "object" ? b._id : String(b))) ?? [],
  );
  const [individualStudentIds, setIndividualStudentIds] = useState<string[]>(
    initialExam?.individualStudentIds?.map(String) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [importJsonOpen, setImportJsonOpen] = useState(false);

  const lockedAfterAttempts = Boolean((initialExam?.attemptCount ?? 0) > 0);

  const courseSubjects = useMemo(
    () =>
      subjects.filter((s) => {
        const cid = s.courseId && typeof s.courseId === "object" ? s.courseId._id : String(s.courseId ?? "");
        return cid === courseId;
      }),
    [subjects, courseId],
  );

  const courseBatches = useMemo(
    () =>
      batches.filter((b) => {
        const cid = typeof b.courseId === "object" && b.courseId ? b.courseId._id : String(b.courseId ?? "");
        return cid === courseId;
      }),
    [batches, courseId],
  );

  const selectedIdsSet = useMemo(() => new Set(questions.map((q) => q.questionId)), [questions]);
  const totalMarks = useMemo(() => Number(questions.reduce((s, q) => s + Number(q.marks || 0), 0).toFixed(2)), [questions]);
  const diffCounts = useMemo(
    () => ({
      easy: questions.filter((q) => q.difficulty === "easy").length,
      medium: questions.filter((q) => q.difficulty === "medium").length,
      hard: questions.filter((q) => q.difficulty === "hard").length,
    }),
    [questions],
  );

  function addBankQuestions(added: QuestionBankDTO[]) {
    setQuestions((prev) => {
      const existing = new Set(prev.map((p) => p.questionId));
      const fresh: SelectedExamQuestion[] = [];
      for (const q of added) {
        if (existing.has(q._id)) continue;
        fresh.push({
          questionId: q._id,
          questionCode: q.questionCode,
          questionText: q.questionText,
          topic: q.topic,
          difficulty: q.difficulty,
          marks: q.defaultMarks ?? 1,
          negativeMarks: q.defaultNegativeMarks ?? 0,
        });
      }
      return [...prev, ...fresh];
    });
    toast.success(`Added ${added.length} question(s) to examination.`);
  }

  function moveQuestion(idx: number, dir: -1 | 1) {
    setQuestions((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target]!, next[idx]!];
      return next;
    });
  }

  async function saveExam(publishAction: "draft" | "scheduled" | "published") {
    if (!title.trim()) {
      toast.error("Test title is required.");
      setStep(1);
      return;
    }
    if (questions.length === 0) {
      toast.error("Select or add at least one MCQ question.");
      setStep(2);
      return;
    }
    if (!assignAllCourseBatches && batchIds.length === 0 && individualStudentIds.length === 0) {
      toast.error("Assign this test to at least one batch or student.");
      setStep(4);
      return;
    }

    setSaving(true);
    const endpoint = initialExam
      ? mode === "faculty"
        ? `/api/faculty/exams/${initialExam._id}`
        : `/api/admin/exams/${initialExam._id}`
      : mode === "faculty"
        ? "/api/faculty/exams"
        : "/api/admin/exams";

    const payload = {
      title: title.trim(),
      description: description.trim(),
      instructions: instructions.trim(),
      testCategory,
      courseId,
      subjectId: subjectId || null,
      topic: topic.trim(),
      batchIds: assignAllCourseBatches ? [] : batchIds,
      assignAllCourseBatches,
      individualStudentIds,
      questions: questions.map((q, i) => ({
        questionId: q.questionId,
        marks: Number(q.marks) || 1,
        negativeMarks: Number(q.negativeMarks) || 0,
        order: i + 1,
      })),
      durationMinutes: Number(durationMinutes) || 30,
      passingMarks: Number(passingMarks) || 0,
      negativeMarkingEnabled,
      randomizeQuestions,
      randomizeOptions,
      allowBackNavigation,
      showOneQuestionAtATime,
      maxAttempts: Number(maxAttempts) || 1,
      startDateTime,
      endDateTime,
      resultReleaseMode,
      showCorrectAnswersAfterSubmission,
      allowResultReview,
      status: publishAction,
      allowSimilarConfirmed: true,
    };

    const res = await apiFetch<ExaminationDTO>(endpoint, {
      method: initialExam ? "PATCH" : "POST",
      json: payload,
    });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    toast.success(
      initialExam
        ? "Examination updated."
        : publishAction === "published"
          ? "Examination published & eligible students notified!"
          : publishAction === "scheduled"
            ? "Examination scheduled!"
            : "Examination saved as Draft.",
    );

    if (redirectPath) {
      router.push(redirectPath);
      router.refresh();
    }
  }

  const STEPS = [
    { num: 1, label: "Basic Info" },
    { num: 2, label: "Questions" },
    { num: 3, label: "Settings" },
    { num: 4, label: "Assign Batches" },
    { num: 5, label: "Preview & Publish" },
  ];

  return (
    <div className="space-y-6">
      {/* Stepper Header */}
      <Card>
        <CardContent className="flex gap-2 overflow-x-auto p-3">
          {STEPS.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                step === s.num
                  ? "bg-navy-900 text-white shadow-xs"
                  : step > s.num
                    ? "bg-green-50 text-green-800"
                    : "bg-surface text-slate-600 hover:bg-slate-200"
              }`}
            >
              <span className="grid size-5 place-items-center rounded-full bg-white/20 text-[11px] font-bold">
                {s.num}
              </span>
              <span>{s.label}</span>
            </button>
          ))}
        </CardContent>
      </Card>

      {lockedAfterAttempts && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          Students have already started attempting this examination ({initialExam?.attemptCount} attempt(s)). Questions and scoring settings are locked to protect result integrity.
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 1 — Basic Information</CardTitle>
            <CardDescription>Configure examination title, course, subject, category, and instructions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Test Title *">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., ADCA Monthly Test 01"
                  required
                />
              </Field>
              <Field label="Test Category *">
                <NativeSelect value={testCategory} onChange={(e) => setTestCategory(e.target.value as ExamCategory)}>
                  {EXAM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Course *">
                <NativeSelect
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    setSubjectId("");
                    setBatchIds([]);
                  }}
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Subject">
                <NativeSelect value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">All / Multiple Subjects</option>
                  {courseSubjects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.subjectName}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Topic">
                <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Optional focus topic" />
              </Field>
            </div>
            <Field label="Description">
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field label="Test Instructions (displayed to students before starting)">
              <Textarea rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
            </Field>
          </CardContent>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card>
          <CardHeader className="flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Step 2 — Question Selection &amp; Composition</CardTitle>
              <CardDescription>
                Combine questions from previous tests, the permanent Question Bank, and newly authored MCQs.
              </CardDescription>
            </div>
            {!lockedAfterAttempts && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPickerMode("bank");
                    setPickerOpen(true);
                  }}
                >
                  <Database className="size-4" /> Select Questions from Question Bank
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPickerMode("previous_test");
                    setPickerOpen(true);
                  }}
                >
                  <History className="size-4" /> Import Questions from Previous Test
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setImportJsonOpen(true)}>
                  <FileJson className="size-4" /> Import JSON
                </Button>
                <Button type="button" variant="accent" size="sm" onClick={() => setNewQOpen(true)}>
                  <Plus className="size-4" /> Create New Question
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 rounded-2xl border bg-surface p-4 text-xs sm:grid-cols-5">
              <div>
                <p className="text-slate-500 uppercase">Total Questions</p>
                <p className="font-heading text-xl font-bold text-navy-900">{questions.length}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase">Total Marks</p>
                <p className="font-heading text-xl font-bold text-royal-600">{totalMarks}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase">Easy</p>
                <p className="font-heading text-xl font-bold text-green-700">{diffCounts.easy}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase">Medium</p>
                <p className="font-heading text-xl font-bold text-amber-600">{diffCounts.medium}</p>
              </div>
              <div>
                <p className="text-slate-500 uppercase">Hard</p>
                <p className="font-heading text-xl font-bold text-red-600">{diffCounts.hard}</p>
              </div>
            </div>

            {questions.length === 0 ? (
              <p className="rounded-2xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                No questions selected yet. Use the buttons above to pick from the Question Bank, import from a previous test, or create a new MCQ.
              </p>
            ) : (
              <div className="space-y-2.5">
                {questions.map((q, idx) => (
                  <div
                    key={q.questionId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading font-bold text-navy-900">Q{idx + 1}.</span>
                        <span className="font-mono font-semibold text-royal-600">{q.questionCode}</span>
                        <StatusBadge status={q.difficulty} />
                        <span className="text-slate-500">{q.topic}</span>
                      </div>
                      <p className="mt-1 font-medium text-navy-900">{q.questionText}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Marks:</span>
                        <Input
                          type="number"
                          step="0.25"
                          min={0.25}
                          disabled={lockedAfterAttempts}
                          value={q.marks}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 1;
                            setQuestions((prev) => prev.map((x, i) => (i === idx ? { ...x, marks: val } : x)));
                          }}
                          className="h-8 w-16 px-2 text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">-ve:</span>
                        <Input
                          type="number"
                          step="0.25"
                          min={0}
                          disabled={lockedAfterAttempts}
                          value={q.negativeMarks}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setQuestions((prev) => prev.map((x, i) => (i === idx ? { ...x, negativeMarks: val } : x)));
                          }}
                          className="h-8 w-16 px-2 text-xs"
                        />
                      </label>
                      {!lockedAfterAttempts && (
                        <>
                          <Button size="icon-sm" variant="ghost" onClick={() => moveQuestion(idx, -1)} disabled={idx === 0}>
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => moveQuestion(idx, 1)}
                            disabled={idx === questions.length - 1}
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 3 — Examination &amp; Scoring Settings (IST)</CardTitle>
            <CardDescription>Configure duration, passing marks, negative marking, randomization, and result release.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Duration (Minutes) *">
                <Input
                  type="number"
                  min={1}
                  max={480}
                  disabled={lockedAfterAttempts}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                />
              </Field>
              <Field label={`Passing Marks (Total: ${totalMarks})`}>
                <Input
                  type="number"
                  step="0.25"
                  min={0}
                  max={Math.max(1, totalMarks)}
                  disabled={lockedAfterAttempts}
                  value={passingMarks}
                  onChange={(e) => setPassingMarks(Number(e.target.value) || 0)}
                />
              </Field>
              <Field label="Maximum Attempts">
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value) || 1)}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Start Date & Time (IST) *">
                <Input type="datetime-local" value={startDateTime} onChange={(e) => setStartDateTime(e.target.value)} />
              </Field>
              <Field label="End Date & Time (IST) *">
                <Input type="datetime-local" value={endDateTime} onChange={(e) => setEndDateTime(e.target.value)} />
              </Field>
              <Field label="Result Release Mode">
                <NativeSelect
                  value={resultReleaseMode}
                  onChange={(e) => setResultReleaseMode(e.target.value as ResultReleaseMode)}
                >
                  {RESULT_RELEASE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m === "immediate"
                        ? "Immediately After Submission"
                        : m === "after_end"
                          ? "After Examination Window Ends"
                          : m === "manual"
                            ? "After Admin Publishes Results"
                            : "Never (Admin Internal Only)"}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Enable Negative Marking", checked: negativeMarkingEnabled, onChange: setNegativeMarkingEnabled, disabled: lockedAfterAttempts },
                { label: "Randomize Question Order", checked: randomizeQuestions, onChange: setRandomizeQuestions },
                { label: "Randomize Option Order", checked: randomizeOptions, onChange: setRandomizeOptions },
                { label: "Allow Back Navigation", checked: allowBackNavigation, onChange: setAllowBackNavigation },
                { label: "Show One Question at a Time", checked: showOneQuestionAtATime, onChange: setShowOneQuestionAtATime },
                { label: "Show Correct Answers After Release", checked: showCorrectAnswersAfterSubmission, onChange: setShowCorrectAnswersAfterSubmission },
                { label: "Allow Student Result Review", checked: allowResultReview, onChange: setAllowResultReview },
              ].map((item) => (
                <label key={item.label} className="flex items-center justify-between rounded-xl border bg-surface px-4 py-2.5 text-sm">
                  <span className="font-medium text-navy-900">{item.label}</span>
                  <Switch checked={item.checked} disabled={item.disabled} onCheckedChange={(v) => item.onChange(Boolean(v))} />
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 4 — Assign Batches &amp; Students</CardTitle>
            <CardDescription>Select one batch, multiple batches, all active course batches, or individual students.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <label className="flex items-center justify-between rounded-xl border bg-surface px-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-navy-900">Assign to All Active Batches of Course</p>
                <p className="text-xs text-muted-foreground">Includes all active batches linked to the selected course</p>
              </div>
              <Switch
                checked={assignAllCourseBatches}
                onCheckedChange={(v) => setAssignAllCourseBatches(Boolean(v))}
              />
            </label>

            {!assignAllCourseBatches && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 uppercase">Select Batches *</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {courseBatches.map((b) => {
                    const checked = batchIds.includes(b._id);
                    return (
                      <label
                        key={b._id}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-3 text-xs transition ${
                          checked ? "border-royal-500 bg-royal-50" : "bg-white hover:bg-surface"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-semibold text-navy-900">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setBatchIds((prev) =>
                                prev.includes(b._id) ? prev.filter((x) => x !== b._id) : [...prev, b._id],
                              )
                            }
                            className="size-4 accent-royal-600"
                          />
                          {b.batchName} ({b.batchCode})
                        </span>
                        <span className="text-slate-500">{formatTimeRange(b.startTime, b.endTime)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === "admin" && students.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 uppercase">
                  Additional Individual Students (optional)
                </p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border p-3">
                  {students.map((st) => {
                    const checked = individualStudentIds.includes(st._id);
                    return (
                      <label key={st._id} className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setIndividualStudentIds((prev) =>
                              prev.includes(st._id) ? prev.filter((x) => x !== st._id) : [...prev, st._id],
                            )
                          }
                          className="size-4 accent-royal-600"
                        />
                        <span>
                          {st.fullName} ({st.studentCode})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 5 */}
      {step === 5 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 5 — Preview &amp; Publish Examination</CardTitle>
            <CardDescription>Verify questions, timing, batches, and scoring rules before saving or publishing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 rounded-2xl border bg-surface p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500 uppercase">Examination Title</p>
                <p className="mt-1 font-bold text-navy-900">{title || "Untitled Test"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase">Category &amp; Duration</p>
                <p className="mt-1 font-bold text-navy-900">
                  {testCategory} · {durationMinutes} mins
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase">Questions &amp; Marks</p>
                <p className="mt-1 font-bold text-royal-600">
                  {questions.length} Q · {totalMarks} Marks (Pass: {passingMarks})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase">Schedule Window (IST)</p>
                <p className="mt-1 text-xs font-semibold text-navy-900">
                  {startDateTime.replace("T", " ")} → {endDateTime.replace("T", " ")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" disabled={saving} onClick={() => void saveExam("draft")}>
                {saving && <LoaderCircle className="size-4 animate-spin" />}
                Save as Draft
              </Button>
              {(mode === "admin" || canSchedule || testCategory === "Practice Test") && (
                <>
                  <Button type="button" variant="default" disabled={saving} onClick={() => void saveExam("scheduled")}>
                    Schedule Test
                  </Button>
                  <Button type="button" variant="accent" disabled={saving} onClick={() => void saveExam("published")}>
                    <Send className="size-4" /> Publish Test
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Footer Stepper Controls */}
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" disabled={step <= 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>
          Previous Step
        </Button>
        {step < 5 ? (
          <Button type="button" variant="default" onClick={() => setStep((s) => Math.min(5, s + 1))}>
            Next Step
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
            <CheckCircle2 className="size-4" /> Ready to save or publish
          </span>
        )}
      </div>

      <QuestionPickerModal
        open={pickerOpen}
        initialMode={pickerMode}
        onOpenChange={setPickerOpen}
        courses={courses}
        subjects={subjects}
        alreadySelectedIds={selectedIdsSet}
        onAddQuestions={addBankQuestions}
      />

      <Dialog open={newQOpen} onOpenChange={setNewQOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create New MCQ &amp; Add to Test</DialogTitle>
            <DialogDescription>
              Saved permanently to Question Bank and immediately added to this test.
            </DialogDescription>
          </DialogHeader>
          <QuestionEditorForm
            compact
            mode={mode}
            courses={courses}
            subjects={subjects}
            defaultCourseId={courseId}
            defaultSubjectId={subjectId}
            onSaved={(created) => {
              addBankQuestions([created]);
              setNewQOpen(false);
            }}
            onCancel={() => setNewQOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <JsonQuestionImportDialog
        open={importJsonOpen}
        onOpenChange={setImportJsonOpen}
        mode={mode}
        courses={courses}
        subjects={subjects}
        defaultCourseId={courseId}
        defaultSubjectId={subjectId}
        onImported={(imported) => {
          addBankQuestions(imported);
        }}
      />
    </div>
  );
}
