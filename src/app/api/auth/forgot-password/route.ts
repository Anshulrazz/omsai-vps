import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { createToken } from "@/lib/auth/password";
import { sendPasswordResetEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { User } from "@/models/User";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const rl = rateLimit(`forgot:${ip}`, 5, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const { email } = await parseBody(req, forgotPasswordSchema);
  await connectDB();

  const user = await User.findOne({ email, status: "active" });
  if (user) {
    const { token, hash } = createToken();
    user.passwordResetTokenHash = hash;
    user.passwordResetExpires = new Date(Date.now() + 30 * 60_000);
    await user.save();
    const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "") || "https";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    const origin = host ? `${proto}://${host}` : undefined;
    await sendPasswordResetEmail(user.email, user.fullName, token, origin).catch(() => false);
  }

  return ok(
    { sent: true },
    { message: "If an active account exists for this email address, a password reset link has been sent." },
  );
});
