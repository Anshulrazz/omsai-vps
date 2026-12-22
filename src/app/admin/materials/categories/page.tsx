import { AdminCategoriesSettings } from "@/components/dashboard/materials/admin-categories-settings";
import { connectDB } from "@/lib/db";
import { getLcmsSettings } from "@/services/materials";

export default async function AdminMaterialCategoriesPage() {
  await connectDB();
  const lcms = await getLcmsSettings();
  return <AdminCategoriesSettings initial={lcms} />;
}
