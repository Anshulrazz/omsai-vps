import { connectDB } from "@/lib/db";
import { Errors, getClientIp, isValidObjectId, ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { courseSchema } from "@/lib/validations";
import { Course } from "@/models/Course";
import { deleteCourseAsAdmin, updateCourseAsAdmin } from "@/services/course-mutations";
import type { CourseDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await connectDB();
  const doc = isValidObjectId(id)
    ? await Course.findOne({ _id: id, isPublished: true }).lean()
    : await Course.findOne({ slug: id.toLowerCase(), isPublished: true }).lean();

  if (!doc) throw Errors.notFound("Course");
  return ok(serialize<CourseDTO>(doc));
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  const data = await parseBody(req, courseSchema.partial());
  const updated = await updateCourseAsAdmin(id, data, admin, getClientIp(req));
  return ok(updated, { message: "Course updated successfully." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  const res = await deleteCourseAsAdmin(id, admin, getClientIp(req));
  return ok(res, { message: "Course deleted successfully." });
});
