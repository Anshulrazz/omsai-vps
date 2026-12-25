import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { requireStudent, requireUser } from "@/lib/auth/session";
import { sendApplicationNotification } from "@/lib/email";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { escapeRegex, serialize } from "@/lib/utils";
import { applicationSchema } from "@/lib/validations";
import { Course } from "@/models/Course";
import { CourseApplication } from "@/models/CourseApplication";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";
import type { ApplicationDTO } from "@/types";

export const GET = route(async (req) => {
  const user = await requireUser();
  await connectDB();

  if (user.role === "student") {
    const docs = await CourseApplication.find({ studentId: user.id })
      .populate("courseId", "title slug code durationOptions")
      .sort({ appliedAt: -1 })
      .lean();
    return ok(serialize<ApplicationDTO[]>(docs));
  }

  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = getPagination(sp);
  const filter: Record<string, unknown> = {};
  const status = sp.get("status");
  if (status) filter.applicationStatus = status;

  const q = sp.get("q")?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
    const [students, courses] = await Promise.all([
      User.find({ $or: [{ fullName: rx }, { email: rx }, { phone: rx }] }).select("_id").lean(),
      Course.find({ $or: [{ title: rx }, { code: rx }] }).select("_id").lean(),
    ]);
    filter.$or = [
      { studentId: { $in: students.map((s) => s._id) } },
      { courseId: { $in: courses.map((c) => c._id) } },
    ];
  }

  const [docs, total] = await Promise.all([
    CourseApplication.find(filter)
      .populate("studentId", "fullName email phone")
      .populate("courseId", "title slug code")
      .sort({ appliedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CourseApplication.countDocuments(filter),
  ]);

  return ok(serialize<ApplicationDTO[]>(docs), { meta: pageMeta(page, limit, total) });
});

export const POST = route(async (req) => {
  const student = await requireStudent();
  const ip = getClientIp(req);
  const rl = rateLimit(`apply:${student.id}:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const data = await parseBody(req, applicationSchema);
  await connectDB();

  const course = await Course.findOne({ _id: data.courseId, isPublished: true }).lean();
  if (!course) throw Errors.notFound("Course");

  // Always derive the fee from the server-stored duration option
  const option = course.durationOptions.find((o) => o.label === data.selectedDuration);
  if (!option) {
    throw Errors.badRequest("Please choose a valid duration option for this course.", {
      selectedDuration: "Invalid duration option",
    });
  }

  const duplicate = await CourseApplication.exists({
    studentId: student.id,
    courseId: course._id,
    applicationStatus: { $in: ["pending", "under-review", "approved"] },
  });
  if (duplicate) {
    throw Errors.conflict("You already have an active application or confirmed admission for this course.");
  }

  const created = await CourseApplication.create({
    studentId: student.id,
    courseId: course._id,
    selectedDuration: option.label,
    selectedFee: option.fee,
    studentNote: data.studentNote,
    applicationStatus: "pending",
  });

  await Notification.create({
    userId: student.id,
    title: `Application submitted: ${course.code}`,
    message: `Your application for ${course.title} (${option.label}) has been received. Admission will be confirmed after review by the institute.`,
    type: "info",
    link: "/student/dashboard",
  }).catch(() => {});

  sendApplicationNotification({
    studentName: student.fullName,
    studentPhone: student.phone,
    course: `${course.title} (${course.code})`,
    duration: option.label,
  }).catch(() => {});

  notifyAdmins({
    title: `New course application: ${course.code}`,
    message: `${student.fullName} (${student.phone}) applied for ${course.title} (${option.label}).`,
    type: "info",
    link: "/admin/students?tab=applications",
  }).catch(() => {});

  const populated = await CourseApplication.findById(created._id)
    .populate("courseId", "title slug code durationOptions")
    .lean();

  return ok(serialize<ApplicationDTO>(populated), {
    status: 201,
    message: "Course application submitted. Admission is confirmed after institute verification.",
  });
});
