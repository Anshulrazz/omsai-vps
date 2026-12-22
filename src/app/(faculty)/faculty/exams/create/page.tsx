import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ExamBuilderWizard } from "@/components/dashboard/exams/exam-builder-wizard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/field";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getFacultyExamPermissions } from "@/services/exams";
import { getFacultyLcmsPageData } from "@/services/materials";

export default async function FacultyCreateExamPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();

  const [perms, data] = await Promise.all([
    getFacultyExamPermissions(facultyUser.facultyId),
    getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Create MCQ Test</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create practice tests or scheduled examinations for your assigned batches.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/faculty/exams">
            <ArrowLeft className="size-4" /> My Examinations
          </Link>
        </Button>
      </div>

      {!perms.canCreateTests ? (
        <EmptyState
          icon={<ShieldAlert />}
          title="Test Creation Permission Disabled"
          description="Your administrator has currently disabled MCQ test creation for your account. Contact the institute admin for authorization."
        />
      ) : (
        <ExamBuilderWizard
          mode="faculty"
          courses={data.courses}
          subjects={data.subjects}
          batches={data.batches}
          canSchedule={perms.canScheduleTests}
          redirectPath="/faculty/exams"
        />
      )}
    </div>
  );
}
