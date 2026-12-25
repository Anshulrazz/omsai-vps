"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, FileJson, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect, Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { CourseDTO, QuestionBankDTO, QuestionDifficulty, QuestionType, SubjectDTO } from "@/types";

type NormalizedQuestionItem = {
  questionText: string;
  topic: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  options: { optionId: string; optionText: string; optionImage: string }[];
  correctAnswers: string[];
  explanation: string;
  defaultMarks: number;
  defaultNegativeMarks: number;
};

const SAMPLE_JSON = JSON.stringify(
  [
    {
      questionText: "Which of the following is volatile memory?",
      options: ["ROM", "RAM", "Hard Disk", "SSD"],
      correctAnswer: "b",
      topic: "Computer Fundamentals",
      difficulty: "easy",
      marks: 1,
      negativeMarks: 0,
      explanation: "RAM loses its stored data when power is turned off.",
    },
    {
      questionText: "Select all input devices from the following:",
      options: [
        { optionId: "a", optionText: "Keyboard" },
        { optionId: "b", optionText: "Monitor" },
        { optionId: "c", optionText: "Mouse" },
        { optionId: "d", optionText: "Printer" },
      ],
      correctAnswers: ["a", "c"],
      questionType: "multiple",
      topic: "Hardware",
      difficulty: "medium",
      marks: 2,
      negativeMarks: 0.5,
    },
  ],
  null,
  2,
);

const OPTION_LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h"];

function parseQuestionsJson(raw: string): { items: NormalizedQuestionItem[]; errors: string[] } {
  if (!raw.trim()) return { items: [], errors: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return { items: [], errors: [`Invalid JSON syntax: ${(err as Error).message}`] };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions)
      ? (parsed as { questions: unknown[] }).questions
      : null;

  if (!list) {
    return { items: [], errors: ['JSON must be an array of questions or an object with a "questions" array.'] };
  }
  if (list.length === 0) {
    return { items: [], errors: ["The JSON array is empty."] };
  }

  const items: NormalizedQuestionItem[] = [];
  const errors: string[] = [];

  list.forEach((entry, idx) => {
    const rowNum = idx + 1;
    if (!entry || typeof entry !== "object") {
      errors.push(`Question #${rowNum}: Expected an object.`);
      return;
    }
    const obj = entry as Record<string, unknown>;
    const questionText = String(obj.questionText ?? obj.question ?? obj.text ?? "").trim();
    if (questionText.length < 3) {
      errors.push(`Question #${rowNum}: "questionText" must be at least 3 characters.`);
      return;
    }

    if (!Array.isArray(obj.options) || obj.options.length < 2 || obj.options.length > 8) {
      errors.push(`Question #${rowNum}: "options" must be an array of 2 to 8 items.`);
      return;
    }

    const options = obj.options.map((opt, oIdx) => {
      const fallbackId = OPTION_LETTERS[oIdx] ?? `opt_${oIdx + 1}`;
      if (typeof opt === "string" || typeof opt === "number") {
        return { optionId: fallbackId, optionText: String(opt).trim(), optionImage: "" };
      }
      if (opt && typeof opt === "object") {
        const o = opt as Record<string, unknown>;
        return {
          optionId: String(o.optionId ?? o.id ?? fallbackId).trim().toLowerCase(),
          optionText: String(o.optionText ?? o.text ?? o.label ?? "").trim(),
          optionImage: String(o.optionImage ?? "").trim(),
        };
      }
      return { optionId: fallbackId, optionText: "", optionImage: "" };
    });

    if (options.some((o) => !o.optionText)) {
      errors.push(`Question #${rowNum}: All options must have non-empty text.`);
      return;
    }

    const rawAnswers = obj.correctAnswers ?? obj.correctAnswer ?? obj.answer ?? obj.answers;
    const answerList = Array.isArray(rawAnswers) ? rawAnswers : rawAnswers !== undefined && rawAnswers !== null ? [rawAnswers] : [];
    const optIds = new Set(options.map((o) => o.optionId));

    const resolvedAnswers = Array.from(
      new Set(
        answerList
          .map((ans) => {
            if (typeof ans === "number" && Number.isInteger(ans) && options[ans]) {
              return options[ans]!.optionId;
            }
            const s = String(ans).trim();
            const lower = s.toLowerCase();
            if (optIds.has(lower)) return lower;
            const byText = options.find((o) => o.optionText.toLowerCase() === lower);
            return byText ? byText.optionId : "";
          })
          .filter(Boolean),
      ),
    );

    if (resolvedAnswers.length === 0) {
      errors.push(`Question #${rowNum}: Could not match "correctAnswers" / "correctAnswer" to any option.`);
      return;
    }

    const rawType = String(obj.questionType ?? obj.type ?? "").toLowerCase();
    const questionType: QuestionType =
      rawType === "multiple" || resolvedAnswers.length > 1 ? "multiple" : "single";

    const rawDiff = String(obj.difficulty ?? "medium").toLowerCase();
    const difficulty: QuestionDifficulty =
      rawDiff === "easy" || rawDiff === "hard" ? rawDiff : "medium";

    const marks = Number(obj.defaultMarks ?? obj.marks ?? 1);
    const negMarks = Number(obj.defaultNegativeMarks ?? obj.negativeMarks ?? 0);

    items.push({
      questionText,
      topic: String(obj.topic ?? "General").trim() || "General",
      difficulty,
      questionType,
      options,
      correctAnswers: questionType === "single" ? [resolvedAnswers[0]!] : resolvedAnswers,
      explanation: String(obj.explanation ?? "").trim(),
      defaultMarks: Number.isFinite(marks) && marks >= 0.25 ? marks : 1,
      defaultNegativeMarks: Number.isFinite(negMarks) && negMarks >= 0 ? negMarks : 0,
    });
  });

  return { items, errors };
}

export function JsonQuestionImportDialog({
  open,
  onOpenChange,
  mode = "admin",
  courses,
  subjects,
  defaultCourseId = "",
  defaultSubjectId = "",
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "admin" | "faculty";
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  subjects: SubjectDTO[];
  defaultCourseId?: string;
  defaultSubjectId?: string;
  onImported: (questions: QuestionBankDTO[]) => void;
}) {
  const [courseId, setCourseId] = useState(defaultCourseId || courses[0]?._id || "");
  const [subjectId, setSubjectId] = useState(defaultSubjectId || "");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [jsonText, setJsonText] = useState("");
  const [busy, setBusy] = useState(false);

  const effectiveCourseId = courseId || defaultCourseId || courses[0]?._id || "";

  const courseSubjects = useMemo(() => {
    return subjects.filter((s) => {
      const cid = s.courseId && typeof s.courseId === "object" ? s.courseId._id : String(s.courseId ?? "");
      return cid === effectiveCourseId;
    });
  }, [subjects, effectiveCourseId]);

  const parsed = useMemo(() => parseQuestionsJson(jsonText), [jsonText]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    e.target.value = "";
  }

  async function handleImport() {
    if (!effectiveCourseId) {
      toast.error("Please select a course.");
      return;
    }
    if (parsed.errors.length > 0 || parsed.items.length === 0) {
      toast.error("Fix the JSON errors before importing.");
      return;
    }

    setBusy(true);
    const endpoint = mode === "faculty" ? "/api/faculty/question-bank/import" : "/api/admin/question-bank/import";
    const res = await apiFetch<{
      importedCount: number;
      skippedCount: number;
      questions: QuestionBankDTO[];
    }>(endpoint, {
      method: "POST",
      json: {
        courseId: effectiveCourseId,
        subjectId: subjectId || null,
        skipDuplicates,
        questions: parsed.items,
      },
    });
    setBusy(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    toast.success(res.message || `Imported ${res.data.importedCount} question(s).`);
    onImported(res.data.questions);
    setJsonText("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="size-5 text-royal-600" /> Import Questions from JSON
          </DialogTitle>
          <DialogDescription>
            Upload a <code>.json</code> file or paste a JSON array of MCQ questions to import them into the Question Bank.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Target Course *">
              <NativeSelect
                value={effectiveCourseId}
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
            <Field label="Subject (optional)">
              <NativeSelect value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">General / No specific subject</option>
                {courseSubjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.subjectName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-100">
                <Upload className="size-3.5" />
                Upload .json File
                <input type="file" accept=".json,application/json" onChange={handleFileSelect} className="hidden" />
              </label>
              <Button type="button" variant="outline" size="sm" onClick={() => setJsonText(SAMPLE_JSON)}>
                Load Sample JSON
              </Button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="rounded border-slate-300"
              />
              Skip duplicate questions
            </label>
          </div>

          <Field label="Questions JSON">
            <Textarea
              rows={10}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={SAMPLE_JSON}
              className="font-mono text-xs"
            />
          </Field>

          {jsonText.trim() && (
            <div className="rounded-xl border p-3 text-xs">
              {parsed.errors.length > 0 ? (
                <div className="space-y-1 text-red-700">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="size-4 shrink-0" /> {parsed.errors.length} validation issue(s):
                  </p>
                  <ul className="max-h-28 list-disc space-y-0.5 overflow-y-auto pl-5">
                    {parsed.errors.slice(0, 10).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="flex items-center gap-1.5 font-semibold text-green-700">
                  <CheckCircle2 className="size-4 shrink-0" /> Ready to import {parsed.items.length} valid question(s).
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="accent"
              disabled={busy || parsed.errors.length > 0 || parsed.items.length === 0}
              onClick={() => void handleImport()}
            >
              {busy && <LoaderCircle className="animate-spin" />}
              Import {parsed.items.length || ""} Question(s)
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
