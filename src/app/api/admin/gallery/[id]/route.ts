import { connectDB } from "@/lib/db";
import { Errors, assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { deleteImage } from "@/lib/storage";
import { serialize } from "@/lib/utils";
import { gallerySchema } from "@/lib/validations";
import { Gallery } from "@/models/Gallery";
import type { GalleryDTO } from "@/types";

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Gallery item");

  const data = await parseBody(req, gallerySchema.partial());
  await connectDB();

  const updated = await Gallery.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
  if (!updated) throw Errors.notFound("Gallery item");

  await logAdminAction(admin, "update", "gallery", id, `Updated gallery item "${updated.title}"`, getClientIp(req));
  return ok(serialize<GalleryDTO>(updated), { message: "Gallery item updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Gallery item");

  await connectDB();
  const deleted = await Gallery.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Gallery item");

  await deleteImage(deleted.publicId);
  await logAdminAction(admin, "delete", "gallery", id, `Deleted gallery item "${deleted.title}"`, getClientIp(req));
  return ok({ deleted: true }, { message: "Gallery item deleted." });
});
