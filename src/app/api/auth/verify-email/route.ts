import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { hashToken } from "@/lib/auth/password";
import { User } from "@/models/User";

const schema = z.object({ token: z.string().min(20).max(200) });

export const POST = route(async (req) => {
  const { token } = await parseBody(req, schema);
  await connectDB();

  const user = await User.findOne({ emailVerifyTokenHash: hashToken(token) }).select("+emailVerifyTokenHash");
  if (!user) {
    throw Errors.badRequest("This verification link is invalid or has already been used.");
  }

  user.emailVerified = new Date();
  user.emailVerifyTokenHash = null;
  await user.save();

  return ok({ verified: true }, { message: "Email address verified successfully." });
});
