"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { ImageUploadField } from "@/components/dashboard/image-upload-field";
import { apiFetch } from "@/lib/http";
import {
  QUESTION_DIFFICULTIES,
  QUESTION_TYPES,
  type CourseDTO,
  type QuestionBankDTO,
  type QuestionDifficulty,
  type QuestionOptionDTO,
  type QuestionType,
  type SubjectDTO,
} from "@/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

function defaultOptions(): QuestionOptionDTO[] {
  return [
    { optionId: "A", optionText: "", optionImage: "" },
    { optionId: "B", optionText: "", optionImage: "" },
    { optionId: "C", optionText: "", optionImage: "" },
    { optionId: "D", optionText: "", optionImage: "" },
  ];
}

export function QuestionEditorForm({
  mode = "admin",
  courses,
  subjects,
  initialQuestion,
  defaultCourseId,
  defaultSubjectId,
  compact = false,
  onSaved,
  onCancel,
}: {
  mode?: "admin" | "faculty";
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  subjects: SubjectDTO[];
  initialQuestion?: QuestionBankDTO | null;
  defaultCourseId?: string;
  defaultSubjectId?: string;
  compact?: boolean;
  onSaved?: (q: QuestionBankDTO) => void;
  onCancel?: () => void;
}) {
  const initCourse =
    initialQuestion?.courseId && typeof initialQuestion.courseId === "object"
      ? initialQuestion.courseId._id
      : (initialQuestion?.courseId as string) || defaultCourseId || courses[0]?._id || "";
  const initSubj =
    initialQuestion?.subjectId && typeof initialQuestion.subjectId === "object"
      ? initialQuestion.subjectId._id
      : (initialQuestion?.subjectId as string) || defaultSubjectId || "";

  const [questionText, setQuestionText] = useState(initialQuestion?.questionText ?? "");
  const [questionImage, setQuestionImage] = useState(initialQuestion?.questionImage ?? "");
  const [courseId, setCourseId] = useState(initCourse);
  const [subjectId, setSubjectId] = useState(initSubj);
  const [topic, setTopic] = useState(initialQuestion?.topic ?? "General");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(initialQuestion?.difficulty ?? "medium");
  const [questionType, setQuestionType] = useState<QuestionType>(initialQuestion?.questionType ?? "single");
  const [options, setOptions] = useState<QuestionOptionDTO[]>(
    initialQuestion?.options?.length ? initialQuestion.options : defaultOptions(),
  );
  const [correctAnswers, setCorrectAnswers] = useState<string[]>(initialQuestion?.correctAnswers ?? ["A"]);
  const [explanation, setExplanation] = useState(initialQuestion?.explanation ?? "");
  const [defaultMarks, setDefaultMarks] = useState(initialQuestion?.defaultMarks ?? 1);
  const [defaultNegativeMarks, setDefaultNegativeMarks] = useState(initialQuestion?.defaultNegativeMarks ?? 0);
  const [status, setStatus] = useState<"active" | "archived">(initialQuestion?.status ?? "active");
  const [similarQuestions, setSimilarQuestions] = useState<
    { _id: string; questionCode: string; questionText: string }[]
  >([]);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);

  const courseSubjects = useMemo(
    () =>
      subjects.filter((s) => {
        const cid = s.courseId && typeof s.courseId === "object" ? s.courseId._id : String(s.courseId ?? "");
        return cid === courseId;
      }),
    [subjects, courseId],
  );

  // Live debounced duplicate check against permanent Question Bank
  useEffect(() => {
    const trimmed = questionText.trim();
    if (trimmed.length < 8 || initialQuestion) {
      return;
    }
    const timer = setTimeout(async () => {
      const qs = new URLSearchParams({ checkText: trimmed });
      if (courseId) qs.set("courseId", courseId);
      const res = await apiFetch<{ similar: { _id: string; questionCode: string; questionText: string }[] }>(
        `/api/admin/question-bank/search?${qs.toString()}`,
      );
      if (res.success) {
        setSimilarQuestions(res.data.similar);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [questionText, courseId, initialQuestion]);

  function toggleCorrect(optionId: string) {
    if (questionType === "single") {
      setCorrectAnswers([optionId]);
    } else {
      setCorrectAnswers((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
    }
  }

  function addOption() {
    if (options.length >= 6) return;
    const nextLetter = LETTERS[options.length] ?? `OPT${options.length + 1}`;
    setOptions((prev) => [...prev, { optionId: nextLetter, optionText: "", optionImage: "" }]);
  }

  function removeOption(idx: number) {
    if (options.length <= 2) return;
    const removedId = options[idx]!.optionId;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
    setCorrectAnswers((prev) => prev.filter((id) => id !== removedId));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId) {
      toast.error("Please select a course.");
      return;
    }
    const cleanOptions = options.map((o) => ({ ...o, optionText: o.optionText.trim() }));
    if (cleanOptions.some((o) => !o.optionText)) {
      toast.error("Fill text for all options.");
      return;
    }
    if (correctAnswers.length === 0) {
      toast.error("Select at least one correct answer.");
      return;
    }
    if (similarQuestions.length > 0 && !confirmDuplicate && !initialQuestion) {
      toast.error("Duplicate question warning detected — check the confirmation box if you still wish to save it.");
      return;
    }

    setSaving(true);
    const endpoint = initialQuestion
      ? `/api/admin/question-bank/${initialQuestion._id}`
      : mode === "faculty"
        ? "/api/faculty/question-bank"
        : "/api/admin/question-bank";
    const res = await apiFetch<QuestionBankDTO>(endpoint, {
      method: initialQuestion ? "PATCH" : "POST",
      json: {
        questionText: questionText.trim(),
        questionImage: questionImage.trim(),
        courseId,
        subjectId: subjectId || null,
        topic: topic.trim() || "General",
        difficulty,
        questionType,
        options: cleanOptions,
        correctAnswers: questionType === "single" ? [correctAnswers[0]!] : correctAnswers,
        explanation: explanation.trim(),
        defaultMarks: Number(defaultMarks) || 1,
        defaultNegativeMarks: Number(defaultNegativeMarks) || 0,
        status,
        confirmDuplicate,
      },
    });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    toast.success(initialQuestion ? "Question updated in Question Bank." : "Question saved to permanent Question Bank.");
    if (!initialQuestion) {
      setQuestionText("");
      setQuestionImage("");
      setOptions(defaultOptions());
      setCorrectAnswers(["A"]);
      setExplanation("");
      setSimilarQuestions([]);
      setConfirmDuplicate(false);
    }
    onSaved?.(res.data);
  }

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Course *">
          <NativeSelect
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setSubjectId("");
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
            <option value="">General / All Subjects</option>
            {courseSubjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.subjectName} ({s.subjectCode})
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Topic / Chapter *">
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Computer Hardware" required />
        </Field>
      </div>

      <Field label="Question Text *">
        <Textarea
          rows={3}
          value={questionText}
          onChange={(e) => {
            setQuestionText(e.target.value);
            if (e.target.value.trim().length < 8) setSimilarQuestions([]);
          }}
          placeholder="e.g., Which of the following is known as the brain of a computer?"
          required
        />
      </Field>

      {similarQuestions.length > 0 && !initialQuestion && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-4 text-amber-600" />
            Potential Duplicate Question Detected ({similarQuestions.map((s) => s.questionCode).join(", ")})
          </p>
          <p className="mt-1 text-amber-800">{similarQuestions[0]!.questionText}</p>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={confirmDuplicate}
              onChange={(e) => setConfirmDuplicate(e.target.checked)}
              className="size-4 accent-amber-600"
            />
            I confirm this is a distinct question and want to save it anyway.
          </label>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Difficulty">
          <NativeSelect value={difficulty} onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}>
            {QUESTION_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d[0]!.toUpperCase() + d.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Question Type">
          <NativeSelect
            value={questionType}
            onChange={(e) => {
              const next = e.target.value as QuestionType;
              setQuestionType(next);
              if (next === "single" && correctAnswers.length > 1) {
                setCorrectAnswers([correctAnswers[0]!]);
              }
            }}
          >
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "single" ? "Single Correct Answer" : "Multiple Correct Answers"}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Default Marks">
          <Input
            type="number"
            step="0.25"
            min={0.25}
            max={100}
            value={defaultMarks}
            onChange={(e) => setDefaultMarks(Number(e.target.value) || 1)}
          />
        </Field>
        <Field label="Negative Marks">
          <Input
            type="number"
            step="0.25"
            min={0}
            max={50}
            value={defaultNegativeMarks}
            onChange={(e) => setDefaultNegativeMarks(Number(e.target.value) || 0)}
          />
        </Field>
      </div>

      {/* Options */}
      <div className="space-y-2.5 rounded-2xl border bg-surface/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-navy-900">
            Answer Options ({questionType === "single" ? "Select 1 correct option" : "Check all correct options"})
          </p>
          {options.length < 6 && (
            <Button type="button" variant="outline" size="sm" onClick={addOption}>
              <Plus className="size-3.5" /> Add Option
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((opt, idx) => {
            const isCorrect = correctAnswers.includes(opt.optionId);
            return (
              <div
                key={opt.optionId}
                className={`rounded-xl border p-3 transition ${
                  isCorrect ? "border-green-500 bg-green-50/60" : "bg-white"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-navy-900">
                    <input
                      type={questionType === "single" ? "radio" : "checkbox"}
                      name="correctAnswerGroup"
                      checked={isCorrect}
                      onChange={() => toggleCorrect(opt.optionId)}
                      className="size-4 accent-green-600"
                    />
                    <span>Option {opt.optionId}</span>
                    {isCorrect && <CheckCircle2 className="size-3.5 text-green-600" />}
                  </label>
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="text-slate-400 hover:text-red-600"
                      aria-label={`Remove option ${opt.optionId}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
                <Input
                  value={opt.optionText}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((o, i) => (i === idx ? { ...o, optionText: e.target.value } : o)),
                    )
                  }
                  placeholder={`Enter option ${opt.optionId} text`}
                  required
                />
              </div>
            );
          })}
        </div>
      </div>

      <Field label="Answer Explanation (shown when answer review is enabled)">
        <Textarea
          rows={2}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Explain why the correct answer is right…"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        {mode === "admin" ? (
          <Field label="Question Image (optional)">
            <ImageUploadField
              folder="courses"
              value={questionImage}
              label="Upload Diagram / Figure"
              onUploaded={(asset) => setQuestionImage(asset.url)}
              onClear={() => setQuestionImage("")}
            />
          </Field>
        ) : (
          <Field label="Question Image URL (optional)">
            <Input
              type="url"
              value={questionImage}
              onChange={(e) => setQuestionImage(e.target.value)}
              placeholder="https://... (optional diagram URL)"
            />
          </Field>
        )}

        <Field label="Question Status">
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as "active" | "archived")}>
            <option value="active">Active (Reusable)</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </Field>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="accent" disabled={saving}>
          {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
          {initialQuestion ? "Update Question" : "Save to Question Bank"}
        </Button>
      </div>
    </form>
  );

  if (compact) return formContent;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{initialQuestion ? `Edit Question ${initialQuestion.questionCode}` : "Add New MCQ Question"}</CardTitle>
        <CardDescription>
          Questions are saved permanently in the Question Bank and can be reused across any examination.
        </CardDescription>
      </CardHeader>
      <CardContent>{formContent}</CardContent>
    </Card>
  );
}
