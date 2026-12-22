import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import type { BatchHistoryDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch assignment");
  await connectDB();

  const exists = await BatchAssignment.exists({ _id: id });
  if (!exists) throw Errors.notFound("Batch assignment");

  const history = await BatchAssignmentHistory.find({ assignmentId: id })
    .populate("courseId", "title code")
    .populate("previousBatchId", "batchName batchCode")
    .populate("newBatchId", "batchName batchCode")
    .populate("changedBy", "fullName")
    .sort({ changedAt: -1 })
    .lean();

  return ok(serialize<BatchHistoryDTO[]>(history));
});
