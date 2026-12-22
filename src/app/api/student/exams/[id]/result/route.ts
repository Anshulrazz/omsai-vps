import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatStudentCode } from "@/lib/batch-time";
import { buildAttendancePDF } from "@/lib/export-reports";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { User } from "@/models/User";
import { canStudentViewAnswerKey, canStudentViewResult } from "@/services/exams";

export const GET = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const [exam, result, attempt, stuDoc] = await Promise.all([
    Examination.findById(id)
      .populate("courseId", "title code")
      .populate("subjectId", "subjectName subjectCode")
      .lean(),
    ExaminationResult.findOne({ examinationId: id, studentId: student.id }).sort({ createdAt: -1 }).lean(),
    ExaminationAttempt.findOne({
      examinationId: id,
      studentId: student.id,
      attemptStatus: { $in: ["submitted", "auto_submitted"] },
    })
      .sort({ attemptNumber: -1 })
      .lean(),
    User.findById(student.id).select("fullName studentCode createdAt").lean(),
  ]);

  if (!exam) throw Errors.notFound("Examination");
  if (!result || !attempt) {
    return ok({ hasResult: false, resultReleased: false });
  }

  const visible = canStudentViewResult(exam, result);
  if (!visible) {
    return ok({
      hasResult: true,
      resultReleased: false,
      releaseMode: exam.resultReleaseMode,
      endDateTime: exam.endDateTime,
      examTitle: exam.title,
    });
  }

  const showAnswers = canStudentViewAnswerKey(exam, result);
  const studentCode = stuDoc
    ? formatStudentCode({ _id: String(stuDoc._id), studentCode: stuDoc.studentCode, createdAt: stuDoc.createdAt })
    : "";

  const format = (req.nextUrl.searchParams.get("format") ?? "json").toLowerCase();
  if (format === "pdf") {
    const course = exam.courseId as unknown as { title?: string; code?: string } | null;
    const subj = exam.subjectId as unknown as { subjectName?: string } | null;
    const dateLabel = formatDateLabelIST(new Date(result.createdAt).toISOString().slice(0, 10));
    const answerMap = new Map(attempt.answers.map((a) => [a.questionSnapshotId, a]));

    const rows = exam.questionSnapshots.map((q, idx) => {
      const ans = answerMap.get(q.snapshotId);
      const selected = ans?.selectedOptionIds ?? [];
      const expected = [...(q.correctAnswers ?? [])].sort();
      const selSorted = [...selected].sort();
      const isCorrect = selSorted.length === expected.length && selSorted.every((v, i) => v === expected[i]);
      const status = selected.length === 0 ? "Unanswered" : isCorrect ? "Correct" : "Incorrect";
      const awarded =
        selected.length === 0
          ? 0
          : isCorrect
            ? q.marks
            : exam.negativeMarkingEnabled && q.negativeMarks > 0
              ? -q.negativeMarks
              : 0;
      return [
        idx + 1,
        q.questionCode,
        q.topic || "General",
        selected.length ? selected.join(", ") : "—",
        showAnswers ? expected.join(", ") : "Hidden",
        status,
        `${awarded}/${q.marks}`,
      ];
    });

    const pdf = buildAttendancePDF({
      title: `Examination Result — ${exam.title}`,
      subtitle: `${student.fullName} (${studentCode})`,
      metaLines: [
        `Course: ${course ? `${course.code} — ${course.title}` : "N/A"} | Subject: ${subj?.subjectName ?? "General"}`,
        `Exam Date: ${dateLabel} | Passing Marks: ${exam.passingMarks}`,
      ],
      summaryLine: `Marks: ${result.marksObtained}/${result.totalMarks} (${result.percentage}%) | Correct: ${result.correctAnswers} | Incorrect: ${result.incorrectAnswers} | Unanswered: ${result.unansweredQuestions} | Result: ${result.resultStatus.toUpperCase()}`,
      headers: ["#", "ID", "Topic", "Your Ans", "Correct", "Status", "Marks"],
      rows,
    });

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="exam-result-${studentCode || "student"}.pdf"`,
      },
    });
  }

  let answerReview: unknown[] = [];
  if (showAnswers) {
    const answerMap = new Map(attempt.answers.map((a) => [a.questionSnapshotId, a]));
    answerReview = exam.questionSnapshots.map((q, idx) => {
      const ans = answerMap.get(q.snapshotId);
      const selected = ans?.selectedOptionIds ?? [];
      const expected = [...(q.correctAnswers ?? [])].sort();
      const selSorted = [...selected].sort();
      const isCorrect = selSorted.length === expected.length && selSorted.every((v, i) => v === expected[i]);
      return {
        index: idx + 1,
        snapshotId: q.snapshotId,
        questionCode: q.questionCode,
        questionText: q.questionText,
        questionImage: q.questionImage,
        topic: q.topic,
        options: q.options,
        selectedOptionIds: selected,
        correctAnswers: q.correctAnswers,
        explanation: q.explanation,
        marks: q.marks,
        negativeMarks: exam.negativeMarkingEnabled ? q.negativeMarks : 0,
        isCorrect: selected.length > 0 && isCorrect,
        isUnanswered: selected.length === 0,
      };
    });
  }

  return ok({
    hasResult: true,
    resultReleased: true,
    showAnswers,
    studentName: student.fullName,
    studentCode,
    exam: {
      _id: String(exam._id),
      title: exam.title,
      testCategory: exam.testCategory,
      passingMarks: exam.passingMarks,
      negativeMarkingEnabled: exam.negativeMarkingEnabled,
      courseId: serialize(exam.courseId),
      subjectId: serialize(exam.subjectId),
    },
    result: serialize(result),
    attemptNumber: attempt.attemptNumber,
    submittedAt: attempt.submittedAt,
    answerReview,
  });
});
