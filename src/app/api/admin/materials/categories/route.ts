import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { lcmsSettingsSchema } from "@/lib/validations/materials";
import { SiteSettings } from "@/models/SiteSettings";
import { getLcmsSettings } from "@/services/materials";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const lcms = await getLcmsSettings();
  return ok(lcms);
});

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, lcmsSettingsSchema);
  await connectDB();

  await SiteSettings.findOneAndUpdate(
    { key: "site" },
    { $set: { lcms: body } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  await logAdminAction(
    admin,
    "UPDATE_LCMS_SETTINGS",
    "SiteSettings",
    "site",
    `Updated LCMS categories (${body.categories.length}) and security/storage policies`,
    getClientIp(req),
  );

  return ok(body, { message: "Content categories and policies saved." });
});
