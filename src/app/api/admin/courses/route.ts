import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { courseSchema } from "@/lib/validations";
import { listCourses } from "@/services/content";
import { createCourseAsAdmin } from "@/services/course-mutations";

export const GET = route(async (req) => {
  await requireAdmin();
  const sp = req.nextUrl.searchParams;
  const courses = await listCourses({
    q: sp.get("q") ?? undefined,
    category: sp.get("category") ?? undefined,
    includeUnpublished: true,
  });
  return ok(courses);
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, courseSchema);
  const created = await createCourseAsAdmin(data, admin, getClientIp(req));
  return ok(created, { status: 201, message: "Course created successfully." });
});
