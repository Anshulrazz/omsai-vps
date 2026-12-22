import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ExamBuilderWizard } from "@/components/dashboard/exams/exam-builder-wizard";
import { Button } from "@/components/ui/button";
import { isValidObjectId } from "@/lib/api";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { User } from "@/models/User";
import { enrichBatchDTO } from "@/services/batches";
import { listReferenceCourseSubjectBatch } from "@/services/exam-analytics";
import type { BatchDTO, CourseDTO, ExaminationDTO, SubjectDTO } from "@/types";

export default async function AdminEditExamPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!isValidObjectId(id)) notFound();
  await connectDB();

  const [examDoc, attemptCount, refs, studentsRaw] = await Promise.all([
    Examination.findById(id)
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("batchIds", "batchName batchCode startTime endTime")
      .lean(),
    ExaminationAttempt.countDocuments({ examinationId: id }),
    listReferenceCourseSubjectBatch(),
    User.find({ role: "student", status: "active" }).select("_id fullName studentCode createdAt").sort({ fullName: 1 }).limit(200).lean(),
  ]);

  if (!examDoc) notFound();

  const initialExam = {
    ...serialize<ExaminationDTO>(examDoc),
    attemptCount,
  };

  const students = studentsRaw.map((s) => ({
    _id: String(s._id),
    fullName: s.fullName,
    studentCode: formatStudentCode({ _id: String(s._id), studentCode: s.studentCode, createdAt: s.createdAt }),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Edit Examination</h1>
          <p className="mt-1 text-sm text-muted-foreground">{initialExam.title}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/exams/all">
            <ArrowLeft className="size-4" /> All Examinations
          </Link>
        </Button>
      </div>

      <ExamBuilderWizard
        mode="admin"
        courses={serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(refs.courses)}
        subjects={serialize<SubjectDTO[]>(refs.subjects)}
        batches={refs.batches.map(enrichBatchDTO) as BatchDTO[]}
        students={students}
        initialExam={initialExam}
        redirectPath="/admin/exams/all"
      />
    </div>
  );
}
