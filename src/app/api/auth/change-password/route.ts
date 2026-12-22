import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, requireUser } from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/validations/auth";
import { User } from "@/models/User";

export const POST = route(async (req) => {
  const session = await requireUser();
  const data = await parseBody(req, changePasswordSchema);

  await connectDB();
  const user = await User.findById(session.id).select("+passwordHash");
  if (!user) throw Errors.unauthorized();

  const valid = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!valid) {
    throw Errors.badRequest("Current password is incorrect.", { currentPassword: "Current password is incorrect" });
  }

  user.passwordHash = await hashPassword(data.newPassword);
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();

  await createSession(user);
  return ok({ updated: true }, { message: "Password updated successfully." });
});
