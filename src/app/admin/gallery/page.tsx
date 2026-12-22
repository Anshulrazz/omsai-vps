import { AdminGalleryManager } from "@/components/dashboard/admin-gallery";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Gallery } from "@/models/Gallery";
import { getSettings } from "@/services/settings";
import type { GalleryDTO } from "@/types";

export default async function AdminGalleryPage() {
  await connectDB();
  const [docs, settings] = await Promise.all([Gallery.find().sort({ uploadedAt: -1 }).lean(), getSettings()]);
  return <AdminGalleryManager initialItems={serialize<GalleryDTO[]>(docs)} categories={settings.galleryCategories} />;
}
