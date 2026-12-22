import { connectDB } from "@/lib/db";
import { Errors, assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { studentAdminUpdateSchema } from "@/lib/validations";
import { CourseApplication } from "@/models/CourseApplication";
import { Enquiry } from "@/models/Enquiry";
import { User } from "@/models/User";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Student");
  await connectDB();

  const student = await User.findOne({ _id: id, role: "student" })
    .select("fullName email phone interestedCourse status emailVerified lastLoginAt createdAt")
    .populate("interestedCourse", "title code")
    .lean();
  if (!student) throw Errors.notFound("Student");

  const [applications, enquiries] = await Promise.all([
    CourseApplication.find({ studentId: id }).populate("courseId", "title code slug").sort({ appliedAt: -1 }).lean(),
    Enquiry.find({ $or: [{ userId: id }, { email: student.email }, { phone: student.phone }] })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  return ok(serialize({ student, applications, enquiries }));
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Student");

  const data = await parseBody(req, studentAdminUpdateSchema);
  await connectDB();

  const student = await User.findOne({ _id: id, role: "student" });
  if (!student) throw Errors.notFound("Student");

  if (data.email && data.email !== student.email) {
    const conflict = await User.exists({ email: data.email, _id: { $ne: id } });
    if (conflict) throw Errors.conflict("Email is already registered.", { email: "Already in use" });
    student.email = data.email;
  }
  if (data.phone && data.phone !== student.phone) {
    const conflict = await User.exists({ phone: data.phone, _id: { $ne: id } });
    if (conflict) throw Errors.conflict("Mobile number is already registered.", { phone: "Already in use" });
    student.phone = data.phone;
  }
  if (data.fullName) student.fullName = data.fullName;
  if (data.status && data.status !== student.status) {
    student.status = data.status;
    if (data.status === "inactive") student.sessionVersion = (student.sessionVersion ?? 0) + 1;
  }

  await student.save();
  await logAdminAction(admin, "update", "student", id, `Updated student ${student.fullName} (${student.status})`, getClientIp(req));

  const populated = await User.findById(id)
    .select("fullName email phone interestedCourse status emailVerified lastLoginAt createdAt")
    .populate("interestedCourse", "title code")
    .lean();

  return ok(serialize(populated), { message: "Student record updated." });
});
