import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { timeToMinutes } from "@/lib/batch-time";
import { batchUpdateSchema } from "@/lib/validations/batch";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { Course } from "@/models/Course";
import { Faculty } from "@/models/Faculty";
import { enrichBatchDTO, syncBatchUpdatesToStudents } from "@/services/batches";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch");
  await connectDB();

  const doc = await Batch.findById(id)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .lean();
  if (!doc) throw Errors.notFound("Batch");

  return ok(enrichBatchDTO(doc));
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch");

  const data = await parseBody(req, batchUpdateSchema);
  await connectDB();

  const existing = await Batch.findById(id).lean();
  if (!existing) throw Errors.notFound("Batch");

  const nextStart = data.startTime ?? existing.startTime;
  const nextEnd = data.endTime ?? existing.endTime;
  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    throw Errors.badRequest("End time must be after start time.", { endTime: "End time must be after start time" });
  }

  if (data.batchCode && data.batchCode !== existing.batchCode) {
    const conflict = await Batch.exists({ batchCode: data.batchCode, _id: { $ne: id } });
    if (conflict) throw Errors.conflict("Batch code already in use.", { batchCode: "Batch code already in use" });
  }

  if (data.courseId) {
    const courseExists = await Course.exists({ _id: data.courseId });
    if (!courseExists) throw Errors.notFound("Course");
  }

  if (data.facultyId) {
    const facExists = await Faculty.exists({ _id: data.facultyId });
    if (!facExists) throw Errors.notFound("Faculty member");
  }

  if (data.capacity !== undefined && data.capacity < existing.assignedCount) {
    throw Errors.badRequest(
      `Capacity cannot be less than currently assigned students (${existing.assignedCount}).`,
      { capacity: `Minimum capacity is ${existing.assignedCount}` },
    );
  }

  const { changeReason, ...fields } = data;
  const updated = await Batch.findByIdAndUpdate(id, { $set: fields }, { new: true, runValidators: true })
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .lean();

  if (!updated) throw Errors.notFound("Batch");

  await syncBatchUpdatesToStudents({
    oldBatch: existing,
    newBatch: {
      _id: updated._id,
      batchName: updated.batchName,
      courseId: updated.courseId,
      startTime: updated.startTime,
      endTime: updated.endTime,
      facultyId: data.facultyId !== undefined ? data.facultyId : existing.facultyId,
      classroom: updated.classroom,
    },
    admin,
    reason: changeReason || "",
  });

  await logAdminAction(admin, "update", "batch", id, `Updated batch ${updated.batchCode}`, getClientIp(req));
  return ok(enrichBatchDTO(updated), { message: "Batch updated successfully." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch");

  await connectDB();
  const activeCount = await BatchAssignment.countDocuments({ batchId: id, assignmentStatus: "active" });
  if (activeCount > 0) {
    throw Errors.conflict(
      `Cannot delete batch with ${activeCount} active assigned student(s). Transfer or remove them first.`,
    );
  }

  const deleted = await Batch.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Batch");

  await logAdminAction(admin, "delete", "batch", id, `Deleted batch ${deleted.batchCode}`, getClientIp(req));
  return ok({ deleted: true }, { message: "Batch deleted successfully." });
});
