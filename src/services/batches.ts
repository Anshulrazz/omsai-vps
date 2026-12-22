import "server-only";
import { Errors } from "@/lib/api";
import {
  batchesOverlap,
  formatTimeRange,
  getBatchAvailability,
} from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { Batch, type BatchDoc } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import { CourseApplication } from "@/models/CourseApplication";
import { User } from "@/models/User";
import type { BatchAssignmentDTO, BatchDTO, SessionUser } from "@/types";
import { notifyFacultyUser } from "./attendance";
import { notifyStudentBatchEvent } from "./batch-notifications";

export function enrichBatchDTO(raw: unknown): BatchDTO {
  const b = serialize<BatchDTO>(raw);
  const avail = getBatchAvailability({
    status: b.status,
    capacity: b.capacity,
    assignedCount: b.assignedCount ?? 0,
  });
  return {
    ...b,
    availableSeats: avail.availableSeats,
    occupancyPercent: avail.occupancyPercent,
    availabilityStatus: avail.availabilityStatus,
  };
}

export async function getFacultyName(facultyId: unknown): Promise<string> {
  if (!facultyId) return "Not Assigned";
  if (typeof facultyId === "object" && facultyId !== null && "name" in facultyId) {
    return String((facultyId as { name: string }).name);
  }
  const { Faculty } = await import("@/models/Faculty");
  const doc = await Faculty.findById(facultyId).select("name").lean();
  return doc?.name ?? "Not Assigned";
}

/**
 * Rule 4: A student must have an active student account AND an active course
 * application or confirmed admission for the target course before assignment.
 */
export async function checkStudentEligibility(studentId: string, courseId: string) {
  const [student, app] = await Promise.all([
    User.findOne({ _id: studentId, role: "student" }).select("fullName status").lean(),
    CourseApplication.findOne({
      studentId,
      courseId,
      applicationStatus: { $in: ["pending", "under-review", "approved"] },
    })
      .select("_id applicationStatus")
      .lean(),
  ]);

  if (!student) throw Errors.notFound("Student");
  if (student.status !== "active") {
    throw Errors.badRequest(`${student.fullName}'s account is inactive.`);
  }
  if (!app) {
    throw Errors.badRequest(
      `${student.fullName} does not have an active course application or confirmed enrollment for this course.`,
    );
  }
  return student;
}

/**
 * Rule 6: Prevents overlapping active batch schedules for the same student on
 * the same day and time unless explicitly overridden by an administrator.
 */
export async function findStudentScheduleConflict(
  studentId: string,
  targetBatch: { _id?: unknown; startTime: string; endTime: string; daysOfWeek: string[] },
  excludeAssignmentId?: string,
) {
  const filter: Record<string, unknown> = { studentId, assignmentStatus: "active" };
  if (excludeAssignmentId) filter._id = { $ne: excludeAssignmentId };

  const activeAssignments = await BatchAssignment.find(filter)
    .populate("batchId", "batchName batchCode startTime endTime daysOfWeek status")
    .lean();

  for (const a of activeAssignments) {
    const existing = a.batchId as unknown as (BatchDoc & { _id: unknown }) | null;
    if (!existing) continue;
    if (String(existing._id) === String(targetBatch._id)) continue;
    if (batchesOverlap(existing, targetBatch)) {
      return existing;
    }
  }
  return null;
}

/** Atomically reserves 1 seat in an active batch whose assignedCount < capacity. */
export async function reserveBatchSeat(batchId: string) {
  const batch = await Batch.findOneAndUpdate(
    {
      _id: batchId,
      status: "active",
      $expr: { $lt: ["$assignedCount", "$capacity"] },
    },
    { $inc: { assignedCount: 1 } },
    { new: true },
  )
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug");

  if (batch) return batch;

  const existing = await Batch.findById(batchId).select("status capacity assignedCount batchName").lean();
  if (!existing) throw Errors.notFound("Batch");
  if (existing.status !== "active") {
    throw Errors.badRequest(`Batch "${existing.batchName}" is inactive and cannot receive new assignments.`);
  }
  throw Errors.conflict(`Batch "${existing.batchName}" has reached its maximum capacity (${existing.capacity}).`);
}

export async function releaseBatchSeat(batchId: string) {
  await Batch.updateOne(
    { _id: batchId, assignedCount: { $gt: 0 } },
    { $inc: { assignedCount: -1 } },
  );
}

export async function assignSingleStudentToBatch(params: {
  studentId: string;
  courseId: string;
  batchId: string;
  joiningDate?: string;
  assignmentStatus?: "active" | "suspended";
  adminRemarks?: string;
  overrideConflict?: boolean;
  admin: SessionUser;
}): Promise<BatchAssignmentDTO> {
  const { studentId, courseId, batchId, admin } = params;
  const status = params.assignmentStatus ?? "active";

  await checkStudentEligibility(studentId, courseId);

  const batchPreview = await Batch.findById(batchId)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .lean();
  if (!batchPreview) throw Errors.notFound("Batch");
  if (String((batchPreview.courseId as unknown as { _id: unknown })._id) !== courseId) {
    throw Errors.badRequest("Selected batch does not belong to the selected course.");
  }
  if (batchPreview.status !== "active") {
    throw Errors.badRequest(`Batch "${batchPreview.batchName}" is inactive and cannot receive assignments.`);
  }

  // Rule 3: One active assignment per student per course
  const existingForCourse = await BatchAssignment.exists({
    studentId,
    courseId,
    assignmentStatus: "active",
  });
  if (existingForCourse && status === "active") {
    throw Errors.conflict("Student already has an active batch assignment for this course. Transfer them instead.");
  }

  // Rule 6: Overlapping schedule check (only for active assignments)
  if (status === "active" && !params.overrideConflict) {
    const conflict = await findStudentScheduleConflict(studentId, batchPreview);
    if (conflict) {
      throw Errors.conflict(
        `Schedule conflict with "${conflict.batchName}" (${formatTimeRange(conflict.startTime, conflict.endTime)}).`,
      );
    }
  }

  // Reserve capacity seat atomically when status is active
  let reservedSeat = false;
  if (status === "active") {
    await reserveBatchSeat(batchId);
    reservedSeat = true;
  }

  const joiningDate = params.joiningDate ? new Date(params.joiningDate) : new Date();
  if (Number.isNaN(joiningDate.getTime())) {
    if (reservedSeat) await releaseBatchSeat(batchId);
    throw Errors.badRequest("Invalid joining date.");
  }

  let created;
  try {
    created = await BatchAssignment.create({
      studentId,
      batchId,
      courseId,
      joiningDate,
      assignmentStatus: status,
      assignedBy: admin.id,
      adminRemarks: params.adminRemarks ?? "",
    });
  } catch (err) {
    if (reservedSeat) await releaseBatchSeat(batchId);
    throw err;
  }

  const facultyName = await getFacultyName(batchPreview.facultyId);
  const courseObj = batchPreview.courseId as unknown as { title?: string; code?: string };

  await BatchAssignmentHistory.create({
    assignmentId: created._id,
    studentId,
    courseId,
    actionType: status === "active" ? "assigned" : "suspended",
    previousBatchId: null,
    newBatchId: batchPreview._id,
    previousStartTime: "",
    previousEndTime: "",
    newStartTime: batchPreview.startTime,
    newEndTime: batchPreview.endTime,
    previousFacultyName: "",
    newFacultyName: facultyName,
    previousClassroom: "",
    newClassroom: batchPreview.classroom,
    changedBy: admin.id,
    changeReason: params.adminRemarks || "Initial batch assignment",
  });

  await notifyStudentBatchEvent({
    studentId,
    title: `Batch Assigned: ${batchPreview.batchName}`,
    message: `You have been assigned to ${batchPreview.batchName} (${courseObj?.code ?? "Course"}) — ${formatTimeRange(batchPreview.startTime, batchPreview.endTime)} in ${batchPreview.classroom} with ${facultyName}.`,
    notificationType: "batch_assigned",
  });

  const populated = await BatchAssignment.findById(created._id)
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

  return serialize<BatchAssignmentDTO>(populated);
}

export async function transferStudentBatch(params: {
  assignmentId: string;
  newBatchId: string;
  joiningDate?: string;
  changeReason: string;
  adminRemarks?: string;
  overrideConflict?: boolean;
  admin: SessionUser;
}): Promise<BatchAssignmentDTO> {
  const assignment = await BatchAssignment.findById(params.assignmentId);
  if (!assignment) throw Errors.notFound("Batch assignment");
  if (assignment.assignmentStatus === "removed") {
    throw Errors.badRequest("Removed assignments cannot be transferred.");
  }
  if (String(assignment.batchId) === params.newBatchId) {
    throw Errors.badRequest("Select a different target batch to transfer the student.");
  }

  const [oldBatch, newBatch] = await Promise.all([
    Batch.findById(assignment.batchId).populate("facultyId", "name").lean(),
    Batch.findById(params.newBatchId)
      .populate("courseId", "title code slug")
      .populate("facultyId", "name")
      .lean(),
  ]);

  if (!newBatch) throw Errors.notFound("Target batch");
  if (String((newBatch.courseId as unknown as { _id: unknown })._id) !== String(assignment.courseId)) {
    throw Errors.badRequest("Target batch must belong to the same course.");
  }
  if (newBatch.status !== "active") {
    throw Errors.badRequest(`Target batch "${newBatch.batchName}" is inactive.`);
  }

  const isActive = assignment.assignmentStatus === "active";
  if (isActive && !params.overrideConflict) {
    const conflict = await findStudentScheduleConflict(String(assignment.studentId), newBatch, String(assignment._id));
    if (conflict) {
      throw Errors.conflict(
        `Schedule conflict with "${conflict.batchName}" (${formatTimeRange(conflict.startTime, conflict.endTime)}).`,
      );
    }
  }

  let reservedNew = false;
  if (isActive) {
    await reserveBatchSeat(params.newBatchId);
    reservedNew = true;
  }

  const prevBatchId = assignment.batchId;
  try {
    assignment.batchId = newBatch._id;
    if (params.joiningDate) {
      const parsed = new Date(params.joiningDate);
      if (!Number.isNaN(parsed.getTime())) assignment.joiningDate = parsed;
    }
    if (params.adminRemarks !== undefined) assignment.adminRemarks = params.adminRemarks;
    await assignment.save();
  } catch (err) {
    if (reservedNew) await releaseBatchSeat(params.newBatchId);
    throw err;
  }

  if (isActive && prevBatchId) {
    await releaseBatchSeat(String(prevBatchId));
  }

  const prevFacultyName = await getFacultyName(oldBatch?.facultyId);
  const newFacultyName = await getFacultyName(newBatch.facultyId);

  await BatchAssignmentHistory.create({
    assignmentId: assignment._id,
    studentId: assignment.studentId,
    courseId: assignment.courseId,
    actionType: "transferred",
    previousBatchId: prevBatchId,
    newBatchId: newBatch._id,
    previousStartTime: oldBatch?.startTime ?? "",
    previousEndTime: oldBatch?.endTime ?? "",
    newStartTime: newBatch.startTime,
    newEndTime: newBatch.endTime,
    previousFacultyName: prevFacultyName,
    newFacultyName,
    previousClassroom: oldBatch?.classroom ?? "",
    newClassroom: newBatch.classroom,
    changedBy: params.admin.id,
    changeReason: params.changeReason,
  });

  await notifyStudentBatchEvent({
    studentId: String(assignment.studentId),
    title: `Batch Transferred: ${newBatch.batchName}`,
    message: `Your batch has been transferred from ${oldBatch?.batchName ?? "previous batch"} to ${newBatch.batchName} (${formatTimeRange(newBatch.startTime, newBatch.endTime)} in ${newBatch.classroom}, Faculty: ${newFacultyName}). Reason: ${params.changeReason}`,
    notificationType: "batch_transferred",
  });

  const populated = await BatchAssignment.findById(assignment._id)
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

  return serialize<BatchAssignmentDTO>(populated);
}

/**
 * When a batch's timing, faculty, or classroom changes, record immutable history
 * and notify all active students enrolled in that batch.
 */
export async function syncBatchUpdatesToStudents(params: {
  oldBatch: {
    _id: unknown;
    batchName: string;
    courseId: unknown;
    startTime: string;
    endTime: string;
    facultyId: unknown;
    classroom: string;
  };
  newBatch: {
    _id: unknown;
    batchName: string;
    courseId: unknown;
    startTime: string;
    endTime: string;
    facultyId: unknown;
    classroom: string;
  };
  admin: SessionUser;
  reason: string;
}) {
  const { oldBatch, newBatch, admin, reason } = params;
  const timingChanged = oldBatch.startTime !== newBatch.startTime || oldBatch.endTime !== newBatch.endTime;
  const facultyChanged = String(oldBatch.facultyId ?? "") !== String(newBatch.facultyId ?? "");
  const roomChanged = oldBatch.classroom !== newBatch.classroom;

  if (!timingChanged && !facultyChanged && !roomChanged) return;

  if (facultyChanged && newBatch.facultyId) {
    await notifyFacultyUser(
      newBatch.facultyId,
      `Batch Assigned: ${newBatch.batchName}`,
      `You have been assigned to ${newBatch.batchName} (${formatTimeRange(newBatch.startTime, newBatch.endTime)}, ${newBatch.classroom}).`,
    );
  } else if ((timingChanged || roomChanged) && newBatch.facultyId) {
    await notifyFacultyUser(
      newBatch.facultyId,
      `Batch Schedule Updated: ${newBatch.batchName}`,
      `${newBatch.batchName} was updated to ${formatTimeRange(newBatch.startTime, newBatch.endTime)} in ${newBatch.classroom}.`,
    );
  }

  const assignments = await BatchAssignment.find({
    batchId: String(newBatch._id),
    assignmentStatus: "active",
  })
    .select("_id studentId courseId")
    .lean();

  if (assignments.length === 0) return;

  const [prevFacultyName, newFacultyName] = await Promise.all([
    getFacultyName(oldBatch.facultyId),
    getFacultyName(newBatch.facultyId),
  ]);

  const changeParts: string[] = [];
  if (timingChanged) changeParts.push(`Timing updated to ${formatTimeRange(newBatch.startTime, newBatch.endTime)}`);
  if (facultyChanged) changeParts.push(`Faculty changed to ${newFacultyName}`);
  if (roomChanged) changeParts.push(`Classroom changed to ${newBatch.classroom}`);
  const summary = changeParts.join(". ");

  const notifType = timingChanged
    ? "timing_changed"
    : facultyChanged
      ? "faculty_changed"
      : "classroom_changed";

  await BatchAssignmentHistory.insertMany(
    assignments.map((a) => ({
      assignmentId: a._id,
      studentId: a.studentId,
      courseId: a.courseId,
      actionType: "batch_updated",
      previousBatchId: newBatch._id,
      newBatchId: newBatch._id,
      previousStartTime: oldBatch.startTime,
      previousEndTime: oldBatch.endTime,
      newStartTime: newBatch.startTime,
      newEndTime: newBatch.endTime,
      previousFacultyName: prevFacultyName,
      newFacultyName,
      previousClassroom: oldBatch.classroom,
      newClassroom: newBatch.classroom,
      changedBy: admin.id,
      changeReason: reason || summary,
    })),
  );

  await Promise.all(
    assignments.map((a) =>
      notifyStudentBatchEvent({
        studentId: String(a.studentId),
        title: `Batch Schedule Update: ${newBatch.batchName}`,
        message: `${summary}.${reason ? ` Note: ${reason}` : ""}`,
        notificationType: notifType,
      }),
    ),
  );
}
