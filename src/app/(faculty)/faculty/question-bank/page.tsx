import { QuestionBankManager } from "@/components/dashboard/exams/question-bank-manager";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { QuestionBank } from "@/models/QuestionBank";
import { getFacultyExamPermissions } from "@/services/exams";
import { getFacultyLcmsPageData } from "@/services/materials";
import type { QuestionBankDTO } from "@/types";

export default async function FacultyQuestionBankPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();

  const [perms, data] = await Promise.all([
    getFacultyExamPermissions(facultyUser.facultyId),
    getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id),
  ]);

  const myCourseIds = data.courses.map((c) => c._id);
  const questionsRaw = myCourseIds.length
    ? await QuestionBank.find({ courseId: { $in: myCourseIds }, status: "active" })
        .populate("courseId", "title code slug")
        .populate("subjectId", "subjectName subjectCode")
        .populate("createdBy", "fullName role")
        .sort({ createdAt: -1 })
        .lean()
    : [];

  return (
    <QuestionBankManager
      mode="faculty"
      initialQuestions={serialize<QuestionBankDTO[]>(questionsRaw)}
      courses={data.courses}
      subjects={data.subjects}
      canCreate={perms.canCreateQuestions}
    />
  );
}
