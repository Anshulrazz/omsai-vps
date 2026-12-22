import { connectDB } from "@/lib/db";
import { Errors, assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireUser } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { applicationAdminUpdateSchema } from "@/lib/validations";
import { CourseApplication } from "@/models/CourseApplication";
import { Notification } from "@/models/Notification";
import type { ApplicationDTO } from "@/types";

const STATUS_MSG: Record<string, { title: string; body: (course: string) => string; type: "info" | "success" | "warning" }> = {
  "under-review": {
    title: "Application under review",
    body: (c) => `Your admission application for ${c} is currently under review by the institute.`,
    type: "info",
  },
  approved: {
    title: "Admission confirmed",
    body: (c) => `Congratulations! Your admission for ${c} has been confirmed by OM SAI INSTITUTE.`,
    type: "success",
  },
  rejected: {
    title: "Application update",
    body: (c) => `Your application for ${c} could not be approved at this time. Please contact the institute for details.`,
    type: "warning",
  },
};

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  assertObjectId(id, "Application");

  await connectDB();
  const app = await CourseApplication.findById(id).populate("courseId", "title code");
  if (!app) throw Errors.notFound("Application");

  if (user.role === "student") {
    if (String(app.studentId) !== user.id) throw Errors.forbidden();
    if (app.applicationStatus !== "pending") {
      throw Errors.badRequest("Only pending applications can be cancelled.");
    }
    app.applicationStatus = "cancelled";
    await app.save();
    return ok(serialize<ApplicationDTO>(app.toObject()), { message: "Application cancelled." });
  }

  // Admin status update
  const data = await parseBody(req, applicationAdminUpdateSchema);
  const prevStatus = app.applicationStatus;
  app.applicationStatus = data.applicationStatus;
  app.adminRemarks = data.adminRemarks;
  await app.save();

  const course = app.courseId as unknown as { title?: string; code?: string } | null;
  const courseName = course?.title ? `${course.title} (${course.code})` : "your selected course";

  if (data.applicationStatus !== prevStatus && STATUS_MSG[data.applicationStatus]) {
    const info = STATUS_MSG[data.applicationStatus]!;
    const remarksSuffix = data.adminRemarks ? ` Remarks: ${data.adminRemarks}` : "";
    await Notification.create({
      userId: app.studentId,
      title: info.title,
      message: `${info.body(courseName)}${remarksSuffix}`,
      type: info.type,
      link: "/student/dashboard",
    }).catch(() => {});
  }

  await logAdminAction(
    user,
    "update-status",
    "application",
    id,
    `Set application ${id} to ${data.applicationStatus}`,
    getClientIp(req),
  );

  const updated = await CourseApplication.findById(id)
    .populate("studentId", "fullName email phone")
    .populate("courseId", "title slug code")
    .lean();

  return ok(serialize<ApplicationDTO>(updated), { message: "Application updated successfully." });
});
