import { notFound } from "next/navigation";
import { ExamTakingInterface } from "@/components/dashboard/exams/exam-taking-interface";
import { isValidObjectId } from "@/lib/api";
import { requireStudentPage } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { User } from "@/models/User";

export const metadata = pageMetadata({
  description: `Online MCQ Examination — ${SITE.name}.`,
  path: "/student/exams",
  noIndex: true,
});

export default async function StudentTakeExamPage(props: {
  params: Promise<{ id: string }>;
}) {
  const student = await requireStudentPage();
  const { id } = await props.params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  const stuDoc = await User.findById(student.id).select("fullName studentCode createdAt").lean();
  const studentCode = stuDoc
    ? formatStudentCode({ _id: String(stuDoc._id), studentCode: stuDoc.studentCode, createdAt: stuDoc.createdAt })
    : "";

  return <ExamTakingInterface examId={id} studentName={student.fullName} studentCode={studentCode} />;
}
