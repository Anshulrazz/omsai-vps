import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { gallerySchema } from "@/lib/validations";
import { Gallery } from "@/models/Gallery";
import type { GalleryDTO } from "@/types";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const docs = await Gallery.find().sort({ uploadedAt: -1 }).lean();
  return ok(serialize<GalleryDTO[]>(docs));
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, gallerySchema);
  await connectDB();

  const created = await Gallery.create(data);
  await logAdminAction(admin, "create", "gallery", String(created._id), `Added gallery item "${created.title}"`, getClientIp(req));
  return ok(serialize<GalleryDTO>(created.toObject()), { status: 201, message: "Campus diary item added." });
});
