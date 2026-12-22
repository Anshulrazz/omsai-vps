import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import type { BatchAssignmentDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch");

  await connectDB();
  const batchExists = await Batch.exists({ _id: id });
  if (!batchExists) throw Errors.notFound("Batch");

  const assignments = await BatchAssignment.find({
    batchId: id,
    assignmentStatus: { $in: ["active", "suspended"] },
  })
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate("courseId", "title code slug")
    .populate("assignedBy", "fullName")
    .sort({ assignedAt: -1 })
    .lean();

  return ok(serialize<BatchAssignmentDTO[]>(assignments));
});
