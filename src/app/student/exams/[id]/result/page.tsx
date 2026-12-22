import { notFound } from "next/navigation";
import { ExamResultView } from "@/components/dashboard/exams/exam-result-view";
import { isValidObjectId } from "@/lib/api";
import { requireStudentPage } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { User } from "@/models/User";
import { canStudentViewAnswerKey, canStudentViewResult } from "@/services/exams";

export const metadata = pageMetadata({
  description: `Examination Result — ${SITE.name}.`,
  path: "/student/exams",
  noIndex: true,
});

export default async function StudentExamResultPage(props: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudentPage();
  const { id } = await props.params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  const [exam, result, attempt, stuDoc] = await Promise.all([
    Examination.findById(id).lean(),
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

  if (!exam) notFound();

  if (!result || !attempt) {
    return <ExamResultView data={{ hasResult: false, resultReleased: false }} />;
  }

  const visible = canStudentViewResult(exam, result);
  if (!visible) {
    return (
      <ExamResultView
        data={{
          hasResult: true,
          resultReleased: false,
          releaseMode: exam.resultReleaseMode,
          examTitle: exam.title,
        }}
      />
    );
  }

  const showAnswers = canStudentViewAnswerKey(exam, result);
  const studentCode = stuDoc
    ? formatStudentCode({ _id: String(stuDoc._id), studentCode: stuDoc.studentCode, createdAt: stuDoc.createdAt })
    : "";

  const answerMap = new Map(attempt.answers.map((a) => [a.questionSnapshotId, a]));
  const answerReview = showAnswers
    ? exam.questionSnapshots.map((q, idx) => {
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
          questionImage: q.questionImage ?? "",
          topic: q.topic ?? "General",
          options: q.options.map((o) => ({ optionId: o.optionId, optionText: o.optionText })),
          selectedOptionIds: selected,
          correctAnswers: q.correctAnswers ?? [],
          explanation: q.explanation ?? "",
          marks: q.marks,
          negativeMarks: exam.negativeMarkingEnabled ? q.negativeMarks : 0,
          isCorrect: selected.length > 0 && isCorrect,
          isUnanswered: selected.length === 0,
        };
      })
    : [];

  return (
    <ExamResultView
      data={serialize({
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
        },
        result: {
          totalMarks: result.totalMarks,
          marksObtained: result.marksObtained,
          percentage: result.percentage,
          correctAnswers: result.correctAnswers,
          incorrectAnswers: result.incorrectAnswers,
          unansweredQuestions: result.unansweredQuestions,
          resultStatus: result.resultStatus,
          createdAt: String(result.createdAt),
        },
        attemptNumber: attempt.attemptNumber,
        answerReview,
      })}
    />
  );
}
