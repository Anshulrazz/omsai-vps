import { QuestionBankManager } from "@/components/dashboard/exams/question-bank-manager";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { QuestionBank } from "@/models/QuestionBank";
import { listReferenceCourseSubjectBatch } from "@/services/exam-analytics";
import type { CourseDTO, QuestionBankDTO, SubjectDTO } from "@/types";

export default async function AdminQuestionBankPage() {
  await connectDB();
  const [refs, questionsRaw] = await Promise.all([
    listReferenceCourseSubjectBatch(),
    QuestionBank.find()
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("createdBy", "fullName role")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return (
    <QuestionBankManager
      mode="admin"
      initialQuestions={serialize<QuestionBankDTO[]>(questionsRaw)}
      courses={serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(refs.courses)}
      subjects={serialize<SubjectDTO[]>(refs.subjects)}
    />
  );
}
