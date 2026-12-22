import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { subjectSchema } from "@/lib/validations/materials";
import { Batch } from "@/models/Batch";
import { Subject } from "@/models/Subject";
import type { SubjectDTO } from "@/types";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const assignedBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("courseId").lean();
  const assignedCourseIds = Array.from(new Set(assignedBatches.map((b) => String(b.courseId))));
  const requestedCourseId = req.nextUrl.searchParams.get("courseId");

  if (requestedCourseId && !assignedCourseIds.includes(requestedCourseId)) {
    throw Errors.forbidden();
  }

  const courseIds = requestedCourseId ? [requestedCourseId] : assignedCourseIds;
  const docs = courseIds.length
    ? await Subject.find({ courseId: { $in: courseIds }, isActive: true })
        .populate("courseId", "title code slug")
        .sort({ subjectName: 1 })
        .lean()
    : [];

  return ok(serialize<SubjectDTO[]>(docs));
});

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  const body = await parseBody(req, subjectSchema);
  await connectDB();

  const hasBatchInCourse = await Batch.exists({
    facultyId: facultyUser.facultyId,
    courseId: body.courseId,
  });
  if (!hasBatchInCourse) {
    throw Errors.forbidden();
  }

  const created = await Subject.create(body);
  const hydrated = await Subject.findById(created._id).populate("courseId", "title code slug").lean();
  return ok(serialize<SubjectDTO>(hydrated), { status: 201, message: "Subject added." });
});
