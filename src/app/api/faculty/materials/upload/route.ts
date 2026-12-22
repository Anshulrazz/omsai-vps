import { Errors, getClientIp, ok, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { handleMaterialFormUpload } from "@/services/materials";

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  const rl = rateLimit(`mat-upload:${facultyUser.id}:${getClientIp(req)}`, 60, 10 * 60 * 1000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const result = await handleMaterialFormUpload(req);
  return ok(result, { status: 201 });
});
