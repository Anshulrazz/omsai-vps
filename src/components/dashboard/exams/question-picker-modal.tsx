"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckSquare, Database, Eye, History, LoaderCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { CourseDTO, QuestionBankDTO, SubjectDTO } from "@/types";

type PreviousExamOption = {
  _id: string;
  title: string;
  testCategory: string;
  totalQuestions: number;
  totalMarks: number;
  courseId?: { code?: string; title?: string } | null;
};

export function QuestionPickerModal({
  open,
  initialMode = "bank",
  onOpenChange,
  courses,
  subjects,
  alreadySelectedIds,
  onAddQuestions,
}: {
  open: boolean;
  initialMode?: "bank" | "previous_test";
  onOpenChange: (v: boolean) => void;
  courses: Pick<CourseDTO, "_id" | "title" | "code">[];
  subjects: SubjectDTO[];
  alreadySelectedIds: Set<string>;
  onAddQuestions: (questions: QuestionBankDTO[]) => void;
}) {
  const [tabOverride, setTabOverride] = useState<"bank" | "previous_test" | null>(null);
  const tab = tabOverride ?? initialMode;

  // Question Bank tab state
  const [loadingBank, setLoadingBank] = useState(false);
  const [bankItems, setBankItems] = useState<QuestionBankDTO[]>([]);
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [selectedMap, setSelectedMap] = useState<Map<string, QuestionBankDTO>>(new Map());
  const [previewItem, setPreviewItem] = useState<QuestionBankDTO | null>(null);

  // Previous Test Import tab state
  const [prevExams, setPrevExams] = useState<PreviousExamOption[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [loadingPrev, setLoadingPrev] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setTabOverride(null);
    onOpenChange(nextOpen);
  }

  useEffect(() => {
    if (!open) return;
    let active = true;
    const qs = new URLSearchParams();
    if (q.trim()) qs.set("q", q.trim());
    if (courseFilter) qs.set("courseId", courseFilter);
    if (subjectFilter) qs.set("subjectId", subjectFilter);
    if (difficultyFilter) qs.set("difficulty", difficultyFilter);

    apiFetch<QuestionBankDTO[]>(`/api/admin/question-bank/search?${qs.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setBankItems(res.data);
      setLoadingBank(false);
    });
    return () => {
      active = false;
    };
  }, [open, q, courseFilter, subjectFilter, difficultyFilter]);

  useEffect(() => {
    if (!open || tab !== "previous_test") return;
    let active = true;
    apiFetch<PreviousExamOption[]>("/api/admin/question-bank/import").then((res) => {
      if (active && res.success) setPrevExams(res.data);
    });
    return () => {
      active = false;
    };
  }, [open, tab]);

  const [prevQuestions, setPrevQuestions] = useState<QuestionBankDTO[]>([]);

  async function loadPreviousExamQuestions(examId: string) {
    setSelectedExamId(examId);
    if (!examId) {
      setPrevQuestions([]);
      return;
    }
    setLoadingPrev(true);
    const res = await apiFetch<{
      title: string;
      questions: {
        questionId: string;
        questionCode: string;
        questionText: string;
        topic: string;
        difficulty: QuestionBankDTO["difficulty"];
        questionType: QuestionBankDTO["questionType"];
        marks: number;
        negativeMarks: number;
        options: QuestionBankDTO["options"];
        correctAnswers: string[];
        explanation: string;
      }[];
    }>(`/api/admin/question-bank/import?examId=${examId}`);
    setLoadingPrev(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    const mapped: QuestionBankDTO[] = res.data.questions.map((item) => ({
      _id: item.questionId,
      questionCode: item.questionCode,
      questionText: item.questionText,
      questionImage: "",
      courseId: null,
      subjectId: null,
      topic: item.topic,
      difficulty: item.difficulty,
      questionType: item.questionType,
      options: item.options,
      correctAnswers: item.correctAnswers ?? [],
      explanation: item.explanation ?? "",
      defaultMarks: item.marks,
      defaultNegativeMarks: item.negativeMarks,
      createdBy: null,
      status: "active",
      usageCount: 1,
      createdAt: "",
      updatedAt: "",
    }));
    setPrevQuestions(mapped);
  }

  const activeList = useMemo(
    () => (tab === "bank" ? bankItems : prevQuestions),
    [tab, bankItems, prevQuestions],
  );

  function toggleOne(item: QuestionBankDTO) {
    if (alreadySelectedIds.has(item._id)) {
      toast.info(`${item.questionCode} is already in this test.`);
      return;
    }
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(item._id)) next.delete(item._id);
      else next.set(item._id, item);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      for (const item of activeList) {
        if (!alreadySelectedIds.has(item._id)) next.set(item._id, item);
      }
      return next;
    });
  }

  function confirmAdd() {
    const chosen = Array.from(selectedMap.values());
    if (!chosen.length) {
      toast.error("Select at least one question.");
      return;
    }
    onAddQuestions(chosen);
    setSelectedMap(new Map());
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Select &amp; Import Questions</DialogTitle>
          <DialogDescription>
            Reuse permanent Question Bank records or import questions from previous examinations without creating duplicates.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 border-b pb-3">
          <Button
            type="button"
            variant={tab === "bank" ? "default" : "outline"}
            size="sm"
            onClick={() => setTabOverride("bank")}
          >
            <Database className="size-4" /> Question Bank
          </Button>
          <Button
            type="button"
            variant={tab === "previous_test" ? "default" : "outline"}
            size="sm"
            onClick={() => setTabOverride("previous_test")}
          >
            <History className="size-4" /> Import from Previous Test
          </Button>
        </div>

        {tab === "bank" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => {
                  setLoadingBank(true);
                  setQ(e.target.value);
                }}
                placeholder="Search question…"
                className="pl-10"
              />
            </div>
            <NativeSelect
              value={courseFilter}
              onChange={(e) => {
                setLoadingBank(true);
                setCourseFilter(e.target.value);
                setSubjectFilter("");
              }}
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={subjectFilter}
              onChange={(e) => {
                setLoadingBank(true);
                setSubjectFilter(e.target.value);
              }}
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.subjectName}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={difficultyFilter}
              onChange={(e) => {
                setLoadingBank(true);
                setDifficultyFilter(e.target.value);
              }}
            >
              <option value="">All Difficulty</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </NativeSelect>
          </div>
        ) : (
          <div>
            <NativeSelect
              value={selectedExamId}
              onChange={(e) => void loadPreviousExamQuestions(e.target.value)}
            >
              <option value="">Select a previous examination to view its questions…</option>
              {prevExams.map((ex) => (
                <option key={ex._id} value={ex._id}>
                  {ex.courseId?.code ? `[${ex.courseId.code}] ` : ""}
                  {ex.title} ({ex.totalQuestions} Q · {ex.totalMarks} marks)
                </option>
              ))}
            </NativeSelect>
          </div>
        )}

        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {activeList.length} available · <strong>{selectedMap.size}</strong> selected
          </span>
          <Button type="button" variant="outline" size="sm" onClick={selectAllVisible} disabled={activeList.length === 0}>
            <CheckSquare className="size-3.5" /> Select All Filtered
          </Button>
        </div>

        <div className="max-h-80 space-y-2 overflow-y-auto rounded-2xl border bg-surface p-3">
          {loadingBank || loadingPrev ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading questions…
            </div>
          ) : activeList.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {tab === "previous_test" && !selectedExamId
                ? "Choose a previous examination above to browse its questions."
                : "No matching questions found."}
            </p>
          ) : (
            activeList.map((item) => {
              const inTest = alreadySelectedIds.has(item._id);
              const checked = selectedMap.has(item._id);
              return (
                <div
                  key={item._id}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-xs transition ${
                    inTest ? "bg-slate-100 opacity-60" : checked ? "border-royal-500 bg-royal-50/70" : "bg-white"
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked || inTest}
                      disabled={inTest}
                      onChange={() => toggleOne(item)}
                      className="mt-0.5 size-4 accent-royal-600"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900">
                        <span className="font-mono text-royal-600">{item.questionCode}</span> · {item.questionText}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Topic: {item.topic} · Default Marks: {item.defaultMarks}
                        {inTest ? " · Already in test" : ""}
                      </p>
                    </div>
                  </label>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={item.difficulty} />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => setPreviewItem(previewItem?._id === item._id ? null : item)}
                      title="Preview options"
                    >
                      <Eye className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {previewItem && (
          <div className="rounded-xl border bg-royal-50/40 p-3 text-xs">
            <p className="font-semibold text-navy-900">{previewItem.questionCode}: {previewItem.questionText}</p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {previewItem.options.map((o) => (
                <div key={o.optionId} className="rounded-lg border bg-white px-2.5 py-1.5">
                  <strong>{o.optionId}.</strong> {o.optionText}
                  {previewItem.correctAnswers.includes(o.optionId) ? " ✓" : ""}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="accent" onClick={confirmAdd} disabled={selectedMap.size === 0}>
            Add {selectedMap.size} Selected Question(s)
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
