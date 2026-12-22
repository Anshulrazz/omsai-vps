import "server-only";
import { connectDB } from "@/lib/db";
import { AdminActivityLog } from "@/models/AdminActivityLog";
import type { SessionUser } from "@/types";

/** Records an important admin operation. Never throws. */
export async function logAdminAction(
  admin: SessionUser,
  action: string,
  entity: string,
  entityId = "",
  details = "",
  ip = "",
) {
  try {
    await connectDB();
    await AdminActivityLog.create({ adminId: admin.id, adminName: admin.fullName, action, entity, entityId, details: details.slice(0, 1000), ip });
  } catch (err) {
    console.error("[audit] failed to record:", (err as Error).message);
  }
}
