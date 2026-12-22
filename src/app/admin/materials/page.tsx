import { AdminMaterialsTable } from "@/components/dashboard/materials/admin-materials-table";
import { connectDB } from "@/lib/db";
import { getAdminLcmsPageData } from "@/services/materials";

export default async function AdminMaterialsPage() {
  await connectDB();
  const data = await getAdminLcmsPageData({ includeMaterials: true });
  return (
    <AdminMaterialsTable
      initialMaterials={data.materials}
      courses={data.courses}
      batches={data.batches}
      subjects={data.subjects}
      categories={data.lcms.categories}
    />
  );
}
