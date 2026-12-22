import { Errors, getClientIp, ok, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { uploadImage } from "@/lib/storage";

const ALLOWED_FOLDERS = new Set(["faculty", "gallery", "courses"]);

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const form = await req.formData();
  const file = form.get("file");
  const folderRaw = String(form.get("folder") || "gallery");

  if (!ALLOWED_FOLDERS.has(folderRaw)) {
    throw Errors.badRequest("Invalid upload folder.");
  }
  if (!(file instanceof File)) {
    throw Errors.badRequest("Select an image file to upload.");
  }

  const uploaded = await uploadImage(file, folderRaw as "faculty" | "gallery" | "courses");
  await logAdminAction(admin, "upload", folderRaw, uploaded.publicId, `Uploaded image to ${folderRaw}`, getClientIp(req));

  return ok(uploaded, { status: 201, message: "Image uploaded successfully." });
});
