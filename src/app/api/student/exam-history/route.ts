import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { serialize } from "@/lib/utils";
import { ExaminationResult } from "@/models/ExaminationResult";
import { canStudentViewAnswerKey, canStudentViewResult } from "@/services/exams";

export const GET = route(async () => {
  const student = await requireStudent();
  await connectDB();

  const results = await ExaminationResult.find({ studentId: student.id })
    .populate({
      path: "examinationId",
      select: "title testCategory subjectId resultReleaseMode endDateTime resultsPublished showCorrectAnswersAfterSubmission allowResultReview passingMarks",
      populate: { path: "subjectId", select: "subjectName" },
    })
    .sort({ createdAt: -1 })
    .lean();

  const visibleRows = results
    .map((r) => {
      const ex = r.examinationId as unknown as {
        _id?: unknown;
        title?: string;
        testCategory?: string;
        subjectId?: { subjectName?: string } | null;
        resultReleaseMode?: string;
        endDateTime?: Date;
        resultsPublished?: boolean;
        showCorrectAnswersAfterSubmission?: boolean;
        allowResultReview?: boolean;
      } | null;
      if (!ex) return null;
      const released = canStudentViewResult(
        {
          resultReleaseMode: ex.resultReleaseMode ?? "manual",
          endDateTime: ex.endDateTime ?? new Date(),
          resultsPublished: ex.resultsPublished,
        },
        r,
      );
      if (!released) return null;
      const canReview = canStudentViewAnswerKey(
        {
          resultReleaseMode: ex.resultReleaseMode ?? "manual",
          endDateTime: ex.endDateTime ?? new Date(),
          resultsPublished: ex.resultsPublished,
          showCorrectAnswersAfterSubmission: ex.showCorrectAnswersAfterSubmission,
          allowResultReview: ex.allowResultReview,
        },
        r,
      );
      return {
        _id: String(r._id),
        examinationId: String(ex._id),
        title: ex.title ?? "Examination",
        testCategory: ex.testCategory ?? "Test",
        subjectName: ex.subjectId?.subjectName ?? "General",
        dateLabel: formatDateLabelIST(new Date(r.createdAt).toISOString().slice(0, 10)),
        marksObtained: r.marksObtained,
        totalMarks: r.totalMarks,
        percentage: r.percentage,
        correctAnswers: r.correctAnswers,
        incorrectAnswers: r.incorrectAnswers,
        unansweredQuestions: r.unansweredQuestions,
        resultStatus: r.resultStatus,
        canReview,
        createdAt: r.createdAt,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const percentages = visibleRows.map((x) => x.percentage);
  const summary = {
    totalCompleted: visibleRows.length,
    averagePercentage: percentages.length
      ? Number((percentages.reduce((s, n) => s + n, 0) / percentages.length).toFixed(1))
      : 0,
    highestPercentage: percentages.length ? Math.max(...percentages) : 0,
    passed: visibleRows.filter((x) => x.resultStatus === "pass").length,
  };

  return ok({ history: serialize(visibleRows), summary });
});
