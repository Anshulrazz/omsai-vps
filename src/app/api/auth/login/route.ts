import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { dummyVerify, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations/auth";
import { User } from "@/models/User";

function normalizeIdentifier(raw: string) {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[\s-]/g, "");
  const phoneMatch = digits.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (phoneMatch) return { type: "phone" as const, value: phoneMatch[1]! };
  return { type: "email" as const, value: trimmed.toLowerCase() };
}

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const data = await parseBody(req, loginSchema);
  const id = normalizeIdentifier(data.identifier);

  const rlIp = rateLimit(`login-ip:${ip}`, 20, 15 * 60_000);
  if (!rlIp.allowed) throw Errors.tooMany(rlIp.retryAfter);

  const rlKey = `login:${ip}:${id.value}`;
  const rl = rateLimit(rlKey, 10, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  await connectDB();
  const query = id.type === "phone" ? { phone: id.value } : { email: id.value };
  const user = await User.findOne(query).select("+passwordHash");

  if (!user) {
    await dummyVerify();
    throw new (Errors.unauthorized().constructor as typeof import("@/lib/api").ApiError)(
      401,
      "Invalid email/mobile or password.",
      "INVALID_CREDENTIALS",
    );
  }

  const valid = await verifyPassword(data.password, user.passwordHash);
  if (!valid) {
    throw new (Errors.unauthorized().constructor as typeof import("@/lib/api").ApiError)(
      401,
      "Invalid email/mobile or password.",
      "INVALID_CREDENTIALS",
    );
  }

  if (user.status !== "active") {
    throw Errors.badRequest("Your account has been deactivated. Please contact the institute.");
  }

  resetRateLimit(rlKey);
  user.lastLoginAt = new Date();
  await user.save();

  await createSession(user);

  const redirectTo =
    user.role === "admin"
      ? "/admin/dashboard"
      : user.role === "faculty"
        ? "/faculty/dashboard"
        : "/student/dashboard";
  return ok(
    {
      user: {
        id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        emailVerified: Boolean(user.emailVerified),
        facultyId: user.facultyId ? String(user.facultyId) : null,
      },
      redirectTo,
    },
    { message: "Logged in successfully." },
  );
});
