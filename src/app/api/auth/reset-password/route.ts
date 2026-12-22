import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { hashPassword, hashToken } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { User } from "@/models/User";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const rl = rateLimit(`reset:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const data = await parseBody(req, resetPasswordSchema);
  await connectDB();

  const tokenHash = hashToken(data.token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  }).select("+passwordResetTokenHash +passwordResetExpires");

  if (!user) {
    throw Errors.badRequest("This reset link is invalid or has expired.");
  }

  user.passwordHash = await hashPassword(data.password);
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();

  return ok({ reset: true }, { message: "Password updated successfully. You can now sign in." });
});
