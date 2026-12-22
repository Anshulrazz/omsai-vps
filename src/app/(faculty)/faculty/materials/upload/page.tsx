import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MaterialUploadForm } from "@/components/dashboard/materials/material-upload-form";
import { Button } from "@/components/ui/button";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getFacultyLcmsPageData } from "@/services/materials";

export default async function FacultyUploadMaterialPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();
  const data = await getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Upload Study Material</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish PDF notes, slides, practical sheets, or video lectures to your assigned batches.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/faculty/materials">
            <ArrowLeft className="size-4" /> My Uploaded Content
          </Link>
        </Button>
      </div>

      <MaterialUploadForm
        mode="faculty"
        courses={data.courses}
        batches={data.batches}
        subjects={data.subjects}
        categories={data.lcms.categories}
        redirectPath="/faculty/materials"
      />
    </div>
  );
}
