import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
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

async function uniqueFacultySlug(base: string, excludeId?: string) {
  let root = slugify(base) || "faculty-member";
  if (RESERVED_SLUGS.has(root)) root = `${root}-member`;
  let slug = root;
  let i = 1;
  while (
    await Faculty.exists({
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  ) {
    i += 1;
    slug = `${root}-${i}`;
  }
  return slug;
}

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const docs = await Faculty.find().populate("userId", "email phone status").sort({ order: 1, name: 1 }).lean();
  const rows = docs.map((d) => {
    const u = d.userId as unknown as { _id: unknown; email: string; phone: string } | null;
    return {
      ...d,
      userId: u ? String(u._id) : null,
      portalEmail: u?.email ?? "",
      portalPhone: u?.phone ?? "",
    };
  });
  return ok(serialize<FacultyDTO[]>(rows));
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, facultySchema);
  await connectDB();

  const { portalEmail, portalPhone, portalPassword, ...facultyData } = data;

  if (portalEmail || portalPhone || portalPassword) {
    if (!portalEmail || !portalPhone || !portalPassword) {
      throw Errors.badRequest("Provide email, mobile number, and password to enable Faculty Portal login.");
    }
    const [emailExists, phoneExists] = await Promise.all([
      User.exists({ email: portalEmail }),
      User.exists({ phone: portalPhone }),
    ]);
    if (emailExists) throw Errors.conflict("A user account already exists with this email.");
    if (phoneExists) throw Errors.conflict("A user account already exists with this mobile number.");
  }

  const slug = await uniqueFacultySlug(facultyData.slug || facultyData.name);
  const created = await Faculty.create({ ...facultyData, slug });

  let portalUserId: unknown = null;
  if (portalEmail && portalPhone && portalPassword) {
    const passwordHash = await hashPassword(portalPassword);
    const portalUser = await User.create({
      fullName: created.name,
      email: portalEmail,
      phone: portalPhone,
      passwordHash,
      role: "faculty",
      facultyId: created._id,
      status: "active",
      emailVerified: new Date(),
    });
    portalUserId = portalUser._id;
    created.userId = portalUser._id;
    await created.save();
  }

  await logAdminAction(
    admin,
    "create",
    "faculty",
    String(created._id),
    `Added faculty ${created.name}${portalUserId ? " (with portal login)" : ""}`,
    getClientIp(req),
  );

  return ok(
    serialize<FacultyDTO>({
      ...created.toObject(),
      userId: portalUserId ? String(portalUserId) : null,
      portalEmail: portalEmail || "",
      portalPhone: portalPhone || "",
    }),
    { status: 201, message: "Faculty profile saved." },
  );
});
