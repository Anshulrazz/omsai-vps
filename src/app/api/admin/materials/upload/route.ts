import { getClientIp, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { Errors } from "@/lib/api";
import { handleMaterialFormUpload } from "@/services/materials";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const rl = rateLimit(`mat-upload:${admin.id}:${getClientIp(req)}`, 80, 10 * 60 * 1000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const result = await handleMaterialFormUpload(req);
  return ok(result, { status: 201 });
});
