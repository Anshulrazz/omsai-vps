import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { batchAssignSchema } from "@/lib/validations/batch";
import { assignSingleStudentToBatch } from "@/services/batches";
import type { BatchAssignmentDTO } from "@/types";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, batchAssignSchema);
  await connectDB();

  // Single student assignment
  if (data.studentId && !data.studentIds?.length) {
    const assignment = await assignSingleStudentToBatch({
      studentId: data.studentId,
      courseId: data.courseId,
      batchId: data.batchId,
      joiningDate: data.joiningDate,
      assignmentStatus: data.assignmentStatus,
      adminRemarks: data.adminRemarks,
      overrideConflict: data.overrideConflict,
      admin,
    });

    await logAdminAction(
      admin,
      "assign",
      "batch-assignment",
      assignment._id,
      `Assigned student ${data.studentId} to batch ${data.batchId}`,
      getClientIp(req),
    );

    return ok(assignment, { status: 201, message: "Student assigned to batch successfully." });
  }

  // Bulk student assignment
  const ids = Array.from(new Set(data.studentIds ?? []));
  const assigned: BatchAssignmentDTO[] = [];
  const failed: { studentId: string; reason: string }[] = [];

  for (const sid of ids) {
    try {
      const assignment = await assignSingleStudentToBatch({
        studentId: sid,
        courseId: data.courseId,
        batchId: data.batchId,
        joiningDate: data.joiningDate,
        assignmentStatus: data.assignmentStatus,
        adminRemarks: data.adminRemarks,
        overrideConflict: data.overrideConflict,
        admin,
      });
      assigned.push(assignment);
    } catch (err) {
      failed.push({ studentId: sid, reason: (err as Error).message });
    }
  }

  await logAdminAction(
    admin,
    "bulk-assign",
    "batch",
    data.batchId,
    `Bulk assigned ${assigned.length} student(s), ${failed.length} skipped`,
    getClientIp(req),
  );

  return ok(
    { assigned, failed },
    {
      status: assigned.length > 0 ? 201 : 400,
      message:
        assigned.length > 0
          ? `Assigned ${assigned.length} student(s)${failed.length ? `, ${failed.length} skipped` : ""}.`
          : failed[0]?.reason || "No students could be assigned.",
    },
  );
});
