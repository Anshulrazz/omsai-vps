import { AdminSubjectsManager } from "@/components/dashboard/materials/admin-subjects-manager";
import { connectDB } from "@/lib/db";
import { getAdminLcmsPageData } from "@/services/materials";

export default async function AdminExamSubjectsPage() {
  await connectDB();
  const data = await getAdminLcmsPageData();
  return <AdminSubjectsManager initialSubjects={data.subjects} courses={data.courses} />;
}
