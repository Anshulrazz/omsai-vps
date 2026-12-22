import { Schema, model, models, type Model, type Types } from "mongoose";

export const BATCH_HISTORY_ACTIONS = [
  "assigned",
  "transferred",
  "updated",
  "batch_updated",
  "suspended",
  "reactivated",
  "completed",
  "removed",
] as const;

export interface BatchAssignmentHistoryDoc {
  assignmentId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  actionType: (typeof BATCH_HISTORY_ACTIONS)[number];
  previousBatchId: Types.ObjectId | null;
  newBatchId: Types.ObjectId | null;
  previousStartTime: string;
  previousEndTime: string;
  newStartTime: string;
  newEndTime: string;
  previousFacultyName: string;
  newFacultyName: string;
  previousClassroom: string;
  newClassroom: string;
  changedBy: Types.ObjectId;
  changeReason: string;
  changedAt: Date;
}

const BatchAssignmentHistorySchema = new Schema<BatchAssignmentHistoryDoc>({
  assignmentId: { type: Schema.Types.ObjectId, ref: "BatchAssignment", required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
  actionType: { type: String, enum: BATCH_HISTORY_ACTIONS, required: true },
  previousBatchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null },
  newBatchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null },
  previousStartTime: { type: String, default: "" },
  previousEndTime: { type: String, default: "" },
  newStartTime: { type: String, default: "" },
  newEndTime: { type: String, default: "" },
  previousFacultyName: { type: String, default: "" },
  newFacultyName: { type: String, default: "" },
  previousClassroom: { type: String, default: "" },
  newClassroom: { type: String, default: "" },
  changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  changeReason: { type: String, trim: true, maxlength: 1000, default: "" },
  changedAt: { type: Date, default: Date.now, index: true },
});

BatchAssignmentHistorySchema.index({ studentId: 1, changedAt: -1 });

export const BatchAssignmentHistory: Model<BatchAssignmentHistoryDoc> =
  models.BatchAssignmentHistory || model<BatchAssignmentHistoryDoc>("BatchAssignmentHistory", BatchAssignmentHistorySchema);
