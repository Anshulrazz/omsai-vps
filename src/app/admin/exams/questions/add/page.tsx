import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { QuestionEditorForm } from "@/components/dashboard/exams/question-editor-form";
import { Button } from "@/components/ui/button";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { listReferenceCourseSubjectBatch } from "@/services/exam-analytics";
import type { CourseDTO, SubjectDTO } from "@/types";

export default async function AdminAddQuestionsPage() {
  await connectDB();
  const refs = await listReferenceCourseSubjectBatch();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Add MCQ Questions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create new questions with duplicate detection and save permanently to the Question Bank.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/exams/question-bank">
            <ArrowLeft className="size-4" /> Question Bank
          </Link>
        </Button>
      </div>

      <QuestionEditorForm
        mode="admin"
        courses={serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(refs.courses)}
        subjects={serialize<SubjectDTO[]>(refs.subjects)}
      />
    </div>
  );
}
