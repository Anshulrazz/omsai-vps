import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminMaterialsAnalytics } from "@/services/materials";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const data = await getAdminMaterialsAnalytics();
  return ok(data);
});
