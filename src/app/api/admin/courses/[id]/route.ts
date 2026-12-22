import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { courseSchema } from "@/lib/validations";
import { deleteCourseAsAdmin, updateCourseAsAdmin } from "@/services/course-mutations";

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
