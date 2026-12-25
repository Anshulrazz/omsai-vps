import { randomBytes } from "node:crypto";
import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { createToken, hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { isEmailConfigured, sendVerificationEmail } from "@/lib/email";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validations/auth";
import { Course } from "@/models/Course";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const rl = rateLimit(`signup:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const data = await parseBody(req, signupSchema);
  await connectDB();

  const [emailExists, phoneExists] = await Promise.all([
    User.exists({ email: data.email }),
    User.exists({ phone: data.phone }),
  ]);

  const conflicts: Record<string, string> = {};
  if (emailExists) conflicts.email = "This email is already registered";
  if (phoneExists) conflicts.phone = "This mobile number is already registered";
  if (Object.keys(conflicts).length) {
    throw Errors.conflict("An account with these details already exists.", conflicts);
  }

  let courseId: string | null = null;
  if (data.interestedCourse) {
    const courseExists = await Course.exists({ _id: data.interestedCourse, isPublished: true });
    if (!courseExists) throw Errors.badRequest("Selected course is no longer available.", { interestedCourse: "Invalid course" });
    courseId = data.interestedCourse;
  }

  const passwordHash = await hashPassword(data.password);
  const emailConfigured = isEmailConfigured();
  const verify = emailConfigured ? createToken() : null;
  const studentCode = `OMS-${new Date().getFullYear()}-${randomBytes(2).toString("hex").toUpperCase()}`;

  const user = await User.create({
    studentCode,
    fullName: data.fullName,
    email: data.email,
    phone: data.phone,
    passwordHash,
    role: "student",
    interestedCourse: courseId,
    status: "active",
    emailVerified: null,
    emailVerifyTokenHash: verify?.hash ?? null,
    lastLoginAt: new Date(),
  });

  await Notification.create({
    userId: user._id,
    title: "Welcome to OM SAI INSTITUTE",
    message:
      "Your student account has been created. You can apply for courses from the course directory or your dashboard. Admission is confirmed once verified by the institute.",
    type: "info",
    link: "/courses",
  }).catch(() => {});

  if (verify) {
    sendVerificationEmail(user.email, user.fullName, verify.token).catch(() => {});
  }

  notifyAdmins({
    title: `New student registered: ${user.fullName}`,
    message: `${user.fullName} (${user.phone}) created a student account (${studentCode}).`,
    type: "info",
    link: "/admin/students",
  }).catch(() => {});

  await createSession(user);

  return ok(
    {
      user: {
        id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        emailVerified: Boolean(user.emailVerified),
      },
      redirectTo: "/student/dashboard",
    },
    { status: 201, message: "Account created successfully." },
  );
});
