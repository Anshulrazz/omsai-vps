import "server-only";
import { connectDB } from "@/lib/db";
import { Errors, assertObjectId } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { Course } from "@/models/Course";
import { serialize } from "@/lib/utils";
import type { CourseInput } from "@/lib/validations";
import type { CourseDTO, SessionUser } from "@/types";

export async function createCourseAsAdmin(data: CourseInput, admin: SessionUser, ip: string): Promise<CourseDTO> {
  await connectDB();
  const existing = await Course.exists({ slug: data.slug });
  if (existing) throw Errors.conflict("A course with this URL slug already exists.", { slug: "Slug already in use" });

  const feeOptions = data.durationOptions.map((d) => ({ label: d.label, fee: d.fee }));
  const created = await Course.create({ ...data, feeOptions });
  await logAdminAction(admin, "create", "course", String(created._id), `Created course ${created.code} (${created.title})`, ip);
  return serialize<CourseDTO>(created.toObject());
}

export async function updateCourseAsAdmin(id: string, data: Partial<CourseInput>, admin: SessionUser, ip: string): Promise<CourseDTO> {
  assertObjectId(id, "Course");
  await connectDB();

  if (data.slug) {
    const conflict = await Course.exists({ slug: data.slug, _id: { $ne: id } });
    if (conflict) throw Errors.conflict("Another course already uses this slug.", { slug: "Slug already in use" });
  }

  const update: Record<string, unknown> = { ...data };
  if (data.durationOptions) {
    update.feeOptions = data.durationOptions.map((d) => ({ label: d.label, fee: d.fee }));
  }

  const updated = await Course.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true }).lean();
  if (!updated) throw Errors.notFound("Course");

  await logAdminAction(admin, "update", "course", id, `Updated course ${updated.code} (${updated.title})`, ip);
  return serialize<CourseDTO>(updated);
}

export async function deleteCourseAsAdmin(id: string, admin: SessionUser, ip: string) {
  assertObjectId(id, "Course");
  await connectDB();
  const deleted = await Course.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Course");
  await logAdminAction(admin, "delete", "course", id, `Deleted course ${deleted.code} (${deleted.title})`, ip);
  return { deleted: true };
}
