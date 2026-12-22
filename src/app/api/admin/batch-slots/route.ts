import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { batchConfigSchema } from "@/lib/validations/batch";
import { SiteSettings } from "@/models/SiteSettings";
import { getSettings } from "@/services/settings";

export const GET = route(async () => {
  await requireAdmin();
  const settings = await getSettings();
  return ok(settings.batchConfig);
});

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, batchConfigSchema);
  await connectDB();

  await SiteSettings.findOneAndUpdate(
    { key: "site" },
    { $set: { key: "site", batchConfig: data } },
    { upsert: true, new: true, runValidators: true },
  );

  await logAdminAction(
    admin,
    "update",
    "batch-slots",
    "site",
    `Updated operating hours (${data.openingTime} - ${data.closingTime}) & ${data.defaultSlots.length} default slots`,
    getClientIp(req),
  );

  return ok(data, { message: "Default batch timings saved." });
});
