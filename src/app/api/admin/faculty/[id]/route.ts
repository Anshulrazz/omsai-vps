import { connectDB } from "@/lib/db";
import { Errors, assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { requireAdmin } from "@/lib/auth/session";
import { serialize, slugify } from "@/lib/utils";
import { facultySchema } from "@/lib/validations";
import { Faculty } from "@/models/Faculty";
import { User } from "@/models/User";
import type { FacultyDTO } from "@/types";

const RESERVED_SLUGS = new Set([
  "dashboard",
  "batches",
  "attendance",
  "history",
  "reports",
  "materials",
  "assignments",
  "videos",
  "exams",
  "question-bank",
]);

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Faculty member");

  const data = await parseBody(req, facultySchema.partial());
  await connectDB();

  const existing = await Faculty.findById(id);
  if (!existing) throw Errors.notFound("Faculty member");

  const { portalEmail, portalPhone, portalPassword, ...facultyData } = data;
  const update: Record<string, unknown> = { ...facultyData };

  if (typeof data.slug === "string" && data.slug.trim()) {
    const clean = slugify(data.slug);
    if (RESERVED_SLUGS.has(clean)) {
      throw Errors.badRequest("This slug is reserved by the portal.", { slug: "Reserved slug" });
    }
    const conflict = await Faculty.exists({ slug: clean, _id: { $ne: id } });
    if (conflict) throw Errors.conflict("Another faculty member already uses this slug.", { slug: "Slug already in use" });
    update.slug = clean;
  } else {
    delete update.slug;
  }

  // Create or update linked Faculty Portal User if credentials provided
  if (portalEmail || portalPhone || portalPassword) {
    if (existing.userId) {
      const userDoc = await User.findById(existing.userId);
      if (userDoc) {
        if (portalEmail && portalEmail !== userDoc.email) {
          if (await User.exists({ email: portalEmail, _id: { $ne: userDoc._id } })) {
            throw Errors.conflict("Email already in use by another account.");
          }
          userDoc.email = portalEmail;
        }
        if (portalPhone && portalPhone !== userDoc.phone) {
          if (await User.exists({ phone: portalPhone, _id: { $ne: userDoc._id } })) {
            throw Errors.conflict("Mobile number already in use by another account.");
          }
          userDoc.phone = portalPhone;
        }
        if (portalPassword) {
          userDoc.passwordHash = await hashPassword(portalPassword);
          userDoc.sessionVersion = (userDoc.sessionVersion ?? 0) + 1;
        }
        if (facultyData.name) userDoc.fullName = facultyData.name;
        await userDoc.save();
      }
    } else if (portalEmail && portalPhone && portalPassword) {
      const [emailExists, phoneExists] = await Promise.all([
        User.exists({ email: portalEmail }),
        User.exists({ phone: portalPhone }),
      ]);
      if (emailExists) throw Errors.conflict("Email already registered.");
      if (phoneExists) throw Errors.conflict("Mobile number already registered.");
      const createdUser = await User.create({
        fullName: facultyData.name || existing.name,
        email: portalEmail,
        phone: portalPhone,
        passwordHash: await hashPassword(portalPassword),
        role: "faculty",
        facultyId: existing._id,
        status: "active",
        emailVerified: new Date(),
      });
      update.userId = createdUser._id;
    }
  }

  const updated = await Faculty.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true })
    .populate("userId", "email phone")
    .lean();
  if (!updated) throw Errors.notFound("Faculty member");

  const u = updated.userId as unknown as { _id: unknown; email: string; phone: string } | null;
  await logAdminAction(admin, "update", "faculty", id, `Updated faculty ${updated.name}`, getClientIp(req));
  return ok(
    serialize<FacultyDTO>({
      ...updated,
      userId: u ? String(u._id) : null,
      portalEmail: u?.email ?? "",
      portalPhone: u?.phone ?? "",
    }),
    { message: "Faculty profile updated." },
  );
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Faculty member");

  await connectDB();
  const deleted = await Faculty.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Faculty member");

  if (deleted.userId) {
    await User.updateOne(
      { _id: deleted.userId },
      { $set: { status: "inactive" }, $inc: { sessionVersion: 1 } },
    ).catch(() => {});
  }

  await logAdminAction(admin, "delete", "faculty", id, `Removed faculty ${deleted.name}`, getClientIp(req));
  return ok({ deleted: true }, { message: "Faculty profile removed." });
});
