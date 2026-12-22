import { ExamResultsManager, type AdminResultRow } from "@/components/dashboard/exams/exam-results-manager";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationResult } from "@/models/ExaminationResult";
import { enrichBatchDTO } from "@/services/batches";
import { listReferenceCourseSubjectBatch } from "@/services/exam-analytics";
import type { BatchDTO, CourseDTO, SubjectDTO } from "@/types";

export default async function AdminExamResultsPage() {
  await connectDB();
  const [refs, examsRaw, resultsRaw] = await Promise.all([
    listReferenceCourseSubjectBatch(),
    Examination.find().select("_id title").sort({ createdAt: -1 }).lean(),
    ExaminationResult.find()
      .populate("examinationId", "title testCategory")
      .populate("studentId", "fullName email phone studentCode createdAt")
      .populate("batchId", "batchName batchCode")
      .populate("courseId", "code title")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
  ]);

  const initialResults: AdminResultRow[] = resultsRaw.map((r) => {
    const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
    return {
      ...serialize<AdminResultRow>(r),
      studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
    };
  });

  return (
    <ExamResultsManager
      initialResults={initialResults}
      exams={serialize<{ _id: string; title: string }[]>(examsRaw)}
      courses={serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(refs.courses)}
      batches={refs.batches.map(enrichBatchDTO) as BatchDTO[]}
      subjects={serialize<SubjectDTO[]>(refs.subjects)}
    />
  );
}
