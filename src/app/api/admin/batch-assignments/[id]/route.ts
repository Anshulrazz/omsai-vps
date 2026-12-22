import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { formatTimeRange } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { batchAssignmentUpdateSchema } from "@/lib/validations/batch";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import { notifyStudentBatchEvent } from "@/services/batch-notifications";
import {
  findStudentScheduleConflict,
  getFacultyName,
  releaseBatchSeat,
  reserveBatchSeat,
  transferStudentBatch,
} from "@/services/batches";
import type { BatchAssignmentDTO, BatchHistoryDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch assignment");
  await connectDB();

  const [assignment, history] = await Promise.all([
    BatchAssignment.findById(id)
      .populate("studentId", "fullName email phone studentCode createdAt")
      .populate({
        path: "batchId",
        populate: [
          { path: "courseId", select: "title code slug" },
          { path: "facultyId", select: "name designation slug" },
        ],
      })
      .populate("courseId", "title code slug")
      .populate("assignedBy", "fullName")
      .lean(),
    BatchAssignmentHistory.find({ assignmentId: id })
      .populate("previousBatchId", "batchName batchCode")
      .populate("newBatchId", "batchName batchCode")
      .populate("changedBy", "fullName")
      .sort({ changedAt: -1 })
      .lean(),
  ]);

  if (!assignment) throw Errors.notFound("Batch assignment");
  return ok({
    assignment: serialize<BatchAssignmentDTO>(assignment),
    history: serialize<BatchHistoryDTO[]>(history),
  });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch assignment");

  const data = await parseBody(req, batchAssignmentUpdateSchema);
  await connectDB();

  const assignment = await BatchAssignment.findById(id);
  if (!assignment) throw Errors.notFound("Batch assignment");

  // If transferring to a different batch, delegate to the atomic transfer flow
  if (data.batchId && data.batchId !== String(assignment.batchId)) {
    const transferred = await transferStudentBatch({
      assignmentId: id,
      newBatchId: data.batchId,
      joiningDate: data.joiningDate,
      changeReason: data.changeReason || "Batch updated by administrator",
      adminRemarks: data.adminRemarks,
      overrideConflict: data.overrideConflict,
      admin,
    });
    await logAdminAction(
      admin,
      "transfer",
      "batch-assignment",
      id,
      `Transferred assignment ${id} to batch ${data.batchId}`,
      getClientIp(req),
    );
    return ok(transferred, { message: "Student batch transferred." });
  }

  const prevStatus = assignment.assignmentStatus;
  const nextStatus = data.assignmentStatus ?? prevStatus;
  const batch = await Batch.findById(assignment.batchId).populate("facultyId", "name").lean();
  if (!batch) throw Errors.notFound("Batch");

  // Handle seat reservation/release if status transitions to/from "active"
  if (prevStatus !== "active" && nextStatus === "active") {
    const dupActive = await BatchAssignment.exists({
      _id: { $ne: assignment._id },
      studentId: assignment.studentId,
      courseId: assignment.courseId,
      assignmentStatus: "active",
    });
    if (dupActive) {
      throw Errors.conflict("Student already has another active batch assignment for this course.");
    }
    if (!data.overrideConflict) {
      const conflict = await findStudentScheduleConflict(String(assignment.studentId), batch, String(assignment._id));
      if (conflict) {
        throw Errors.conflict(
          `Schedule conflict with "${conflict.batchName}" (${formatTimeRange(conflict.startTime, conflict.endTime)}).`,
        );
      }
    }
    await reserveBatchSeat(String(batch._id));
  } else if (prevStatus === "active" && nextStatus !== "active") {
    await releaseBatchSeat(String(batch._id));
  }

  if (data.joiningDate) {
    const parsed = new Date(data.joiningDate);
    if (Number.isNaN(parsed.getTime())) throw Errors.badRequest("Invalid joining date.");
    assignment.joiningDate = parsed;
  }
  if (data.adminRemarks !== undefined) assignment.adminRemarks = data.adminRemarks;
  assignment.assignmentStatus = nextStatus;
  await assignment.save();

  const facultyName = await getFacultyName(batch.facultyId);
  const actionType =
    nextStatus !== prevStatus
      ? nextStatus === "suspended"
        ? "suspended"
        : nextStatus === "active"
          ? "reactivated"
          : nextStatus === "completed"
            ? "completed"
            : "removed"
      : "updated";

  await BatchAssignmentHistory.create({
    assignmentId: assignment._id,
    studentId: assignment.studentId,
    courseId: assignment.courseId,
    actionType,
    previousBatchId: batch._id,
    newBatchId: batch._id,
    previousStartTime: batch.startTime,
    previousEndTime: batch.endTime,
    newStartTime: batch.startTime,
    newEndTime: batch.endTime,
    previousFacultyName: facultyName,
    newFacultyName: facultyName,
    previousClassroom: batch.classroom,
    newClassroom: batch.classroom,
    changedBy: admin.id,
    changeReason: data.changeReason || data.adminRemarks || `Status set to ${nextStatus}`,
  });

  if (nextStatus !== prevStatus) {
    await notifyStudentBatchEvent({
      studentId: String(assignment.studentId),
      title: `Batch Status Updated: ${batch.batchName}`,
      message: `Your batch assignment status for ${batch.batchName} is now "${nextStatus}".${data.changeReason ? ` Reason: ${data.changeReason}` : ""}`,
      notificationType: nextStatus === "removed" ? "batch_removed" : "status_changed",
    });
  }

  await logAdminAction(
    admin,
    "update",
    "batch-assignment",
    id,
    `Updated assignment ${id} (${actionType})`,
    getClientIp(req),
  );

  const populated = await BatchAssignment.findById(id)
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate({
      path: "batchId",
      populate: [
        { path: "courseId", select: "title code slug" },
        { path: "facultyId", select: "name designation slug" },
      ],
    })
    .populate("courseId", "title code slug")
    .populate("assignedBy", "fullName")
    .lean();

  return ok(serialize<BatchAssignmentDTO>(populated), { message: "Batch assignment updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Batch assignment");

  await connectDB();
  const assignment = await BatchAssignment.findById(id);
  if (!assignment) throw Errors.notFound("Batch assignment");

  const prevStatus = assignment.assignmentStatus;
  if (prevStatus === "removed") {
    return ok({ removed: true }, { message: "Assignment already removed." });
  }

  const batch = await Batch.findById(assignment.batchId).populate("facultyId", "name").lean();
  if (prevStatus === "active") {
    await releaseBatchSeat(String(assignment.batchId));
  }

  assignment.assignmentStatus = "removed";
  await assignment.save();

  const facultyName = await getFacultyName(batch?.facultyId);
  await BatchAssignmentHistory.create({
    assignmentId: assignment._id,
    studentId: assignment.studentId,
    courseId: assignment.courseId,
    actionType: "removed",
    previousBatchId: assignment.batchId,
    newBatchId: null,
    previousStartTime: batch?.startTime ?? "",
    previousEndTime: batch?.endTime ?? "",
    newStartTime: "",
    newEndTime: "",
    previousFacultyName: facultyName,
    newFacultyName: "",
    previousClassroom: batch?.classroom ?? "",
    newClassroom: "",
    changedBy: admin.id,
    changeReason: "Assignment removed by administrator",
  });

  await notifyStudentBatchEvent({
    studentId: String(assignment.studentId),
    title: `Batch Assignment Removed`,
    message: `Your assignment in ${batch?.batchName ?? "the batch"} has been removed by the institute administration.`,
    notificationType: "batch_removed",
  });

  await logAdminAction(admin, "remove", "batch-assignment", id, `Removed batch assignment ${id}`, getClientIp(req));
  return ok({ removed: true }, { message: "Batch assignment removed." });
});
