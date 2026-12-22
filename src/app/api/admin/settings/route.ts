import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { settingsSchema } from "@/lib/validations";
import { SiteSettings } from "@/models/SiteSettings";
import { getSettings } from "@/services/settings";

export const GET = route(async () => {
  await requireAdmin();
  const settings = await getSettings();
  return ok(settings);
});

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, settingsSchema);
  await connectDB();

  await SiteSettings.findOneAndUpdate(
    { key: "site" },
    { $set: { key: "site", ...data } },
    { upsert: true, new: true, runValidators: true },
  );

  await logAdminAction(admin, "update", "settings", "site", "Updated website settings", getClientIp(req));
  return ok(data, { message: "Website settings saved." });
});
