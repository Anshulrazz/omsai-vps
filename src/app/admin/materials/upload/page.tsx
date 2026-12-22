import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MaterialUploadForm } from "@/components/dashboard/materials/material-upload-form";
import { Button } from "@/components/ui/button";
import { connectDB } from "@/lib/db";
import { getAdminLcmsPageData } from "@/services/materials";

export default async function AdminUploadMaterialPage() {
  await connectDB();
  const data = await getAdminLcmsPageData();
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Upload Study Material</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload PDFs, documents, presentations, images, or video lectures and assign to one or more batches.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/materials">
            <ArrowLeft className="size-4" /> All Materials
          </Link>
        </Button>
      </div>
      <MaterialUploadForm
        mode="admin"
        courses={data.courses}
        batches={data.batches}
        subjects={data.subjects}
        categories={data.lcms.categories}
        redirectPath="/admin/materials"
      />
    </div>
  );
}
