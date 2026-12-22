import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { batchTransferSchema } from "@/lib/validations/batch";
import { transferStudentBatch } from "@/services/batches";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, batchTransferSchema);
  await connectDB();

  const updated = await transferStudentBatch({
    assignmentId: data.assignmentId,
    newBatchId: data.newBatchId,
    joiningDate: data.joiningDate,
    changeReason: data.changeReason,
    adminRemarks: data.adminRemarks,
    overrideConflict: data.overrideConflict,
    admin,
  });

  await logAdminAction(
    admin,
    "transfer",
    "batch-assignment",
    data.assignmentId,
    `Transferred assignment ${data.assignmentId} to batch ${data.newBatchId}`,
    getClientIp(req),
  );

  return ok(updated, { message: "Student transferred to new batch successfully." });
});
