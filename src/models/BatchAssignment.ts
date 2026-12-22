import { Schema, model, models, type Model, type Types } from "mongoose";

export const BATCH_ASSIGNMENT_STATUSES = ["active", "suspended", "completed", "removed"] as const;

export interface BatchAssignmentDoc {
  studentId: Types.ObjectId;
  batchId: Types.ObjectId;
  courseId: Types.ObjectId;
  joiningDate: Date;
  assignmentStatus: (typeof BATCH_ASSIGNMENT_STATUSES)[number];
  assignedBy: Types.ObjectId;
  adminRemarks: string;
  assignedAt: Date;
  updatedAt: Date;
}

const BatchAssignmentSchema = new Schema<BatchAssignmentDoc>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    joiningDate: { type: Date, required: true, default: Date.now },
    assignmentStatus: { type: String, enum: BATCH_ASSIGNMENT_STATUSES, default: "active", index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    adminRemarks: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: { createdAt: "assignedAt", updatedAt: "updatedAt" } },
);

BatchAssignmentSchema.index(
  { studentId: 1, courseId: 1 },
  { unique: true, partialFilterExpression: { assignmentStatus: "active" } },
);
BatchAssignmentSchema.index({ batchId: 1, assignmentStatus: 1 });
BatchAssignmentSchema.index({ assignedAt: -1 });

export const BatchAssignment: Model<BatchAssignmentDoc> =
  models.BatchAssignment || model<BatchAssignmentDoc>("BatchAssignment", BatchAssignmentSchema);
