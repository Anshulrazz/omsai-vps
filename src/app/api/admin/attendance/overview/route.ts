import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminAttendanceOverviewData } from "@/services/attendance-admin";

export const GET = route(async () => {
  await requireAdmin();
  const data = await getAdminAttendanceOverviewData();
  return ok(data);
});
