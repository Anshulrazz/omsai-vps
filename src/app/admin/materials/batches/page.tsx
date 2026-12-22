import { BatchHierarchyView } from "@/components/dashboard/materials/batch-hierarchy-view";
import { connectDB } from "@/lib/db";
import { getAdminLcmsPageData } from "@/services/materials";

export default async function AdminBatchMaterialsPage() {
  await connectDB();
  const data = await getAdminLcmsPageData({ includeMaterials: true });
  return <BatchHierarchyView mode="admin" batches={data.batches} materials={data.materials} />;
}
