import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { subjectSchema } from "@/lib/validations/materials";
import { Course } from "@/models/Course";
import { Subject } from "@/models/Subject";
import type { SubjectDTO } from "@/types";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();
  const courseId = req.nextUrl.searchParams.get("courseId") ?? "";
  const filter: Record<string, unknown> = {};
  if (courseId) filter.courseId = courseId;

  const docs = await Subject.find(filter)
    .populate("courseId", "title code slug")
    .sort({ subjectName: 1 })
    .lean();
  return ok(serialize<SubjectDTO[]>(docs));
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, subjectSchema);
  await connectDB();

  const courseExists = await Course.exists({ _id: body.courseId });
  if (!courseExists) throw Errors.notFound("Course");

  const created = await Subject.create(body);
  const hydrated = await Subject.findById(created._id).populate("courseId", "title code slug").lean();

  await logAdminAction(
    admin,
    "CREATE_SUBJECT",
    "Subject",
    String(created._id),
    `${body.subjectName} (${body.subjectCode})`,
    getClientIp(req),
  );

  return ok(serialize<SubjectDTO>(hydrated), { status: 201, message: "Subject created." });
});
