import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminDashboardData } from "@/services/admin-dashboard";

export const GET = route(async () => {
  await requireAdmin();
  const data = await getAdminDashboardData();
  return ok(data);
});
