import { BatchHierarchyView } from "@/components/dashboard/materials/batch-hierarchy-view";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getFacultyLcmsPageData } from "@/services/materials";

export default async function FacultyBatchMaterialsPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();
  const data = await getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id);
  return <BatchHierarchyView mode="faculty" batches={data.batches} materials={data.materials} />;
}
