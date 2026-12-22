import { FacultyMaterialsView } from "@/components/dashboard/materials/faculty-materials-view";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getFacultyLcmsPageData } from "@/services/materials";

export default async function FacultyVideosPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();
  const data = await getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id);
  return (
    <FacultyMaterialsView
      videoOnly
      currentUserId={facultyUser.id}
      canDeleteOwn={data.lcms.facultyCanDeleteOwnMaterials}
      initialMaterials={data.materials}
      courses={data.courses}
      batches={data.batches}
      subjects={data.subjects}
      categories={data.lcms.categories}
    />
  );
}
