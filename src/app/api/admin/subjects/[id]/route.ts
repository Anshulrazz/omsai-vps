import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { subjectUpdateSchema } from "@/lib/validations/materials";
import { Subject } from "@/models/Subject";
import type { SubjectDTO } from "@/types";

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Subject");
  const body = await parseBody(req, subjectUpdateSchema);
  await connectDB();

  const updated = await Subject.findByIdAndUpdate(id, { $set: body }, { new: true })
    .populate("courseId", "title code slug")
    .lean();
  if (!updated) throw Errors.notFound("Subject");

  await logAdminAction(admin, "UPDATE_SUBJECT", "Subject", id, updated.subjectName, getClientIp(req));
  return ok(serialize<SubjectDTO>(updated), { message: "Subject updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Subject");
  await connectDB();

  const existing = await Subject.findByIdAndDelete(id);
  if (!existing) throw Errors.notFound("Subject");

  await logAdminAction(admin, "DELETE_SUBJECT", "Subject", id, existing.subjectName, getClientIp(req));
  return ok({ deleted: true }, { message: "Subject deleted." });
});
