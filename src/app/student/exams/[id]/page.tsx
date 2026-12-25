import { notFound } from "next/navigation";
import { ExamInstructionsClient } from "@/components/dashboard/exams/exam-instructions-client";
import { isValidObjectId } from "@/lib/api";
import { requireStudentPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { canStudentViewResult, checkStudentExamEligibility } from "@/services/exams";
import type { ExaminationDTO } from "@/types";

export const metadata = pageMetadata({
  description: `Examination Instructions — ${SITE.name}.`,
  path: "/student/exams",
  noIndex: true,
});

export default async function StudentExamInstructionsPage(props: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudentPage();
  const { id } = await props.params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  const exam = await Examination.findById(id)
    .select("-questionSnapshots")
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode startTime endTime")
    .lean();

  if (!exam || exam.status === "draft" || exam.status === "archived") notFound();

  const eligibility = await checkStudentExamEligibility(student.id, exam);
  if (!eligibility.eligible) notFound();

  const [attempts, results] = await Promise.all([
    ExaminationAttempt.find({ examinationId: id, studentId: student.id })
      .select("-answers -optionOrderMap")
      .sort({ attemptNumber: -1 })
      .lean(),
    ExaminationResult.find({ examinationId: id, studentId: student.id }).sort({ createdAt: -1 }).lean(),
  ]);

  const now = new Date();
  const inProgress = attempts.find((a) => a.attemptStatus === "in_progress" && new Date(a.expiresAt) > now);
  const remainingAttempts = Math.max(0, exam.maxAttempts - attempts.length + (inProgress ? 1 : 0));
  const canStart =
    ["scheduled", "published", "active"].includes(exam.status) &&
    (exam.status === "active" || now >= new Date(exam.startDateTime)) &&
    now <= new Date(exam.endDateTime) &&
    remainingAttempts > 0;
  const latestResult = results[0] ?? null;

  return (
    <ExamInstructionsClient
      exam={serialize<ExaminationDTO>(exam)}
      inProgressAttemptId={inProgress ? String(inProgress._id) : null}
      attemptsUsed={attempts.length}
      remainingAttempts={remainingAttempts}
      canStart={canStart}
      resultAvailable={latestResult ? canStudentViewResult(exam, latestResult) : false}
    />
  );
}
