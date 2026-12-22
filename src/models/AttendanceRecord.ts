import { Schema, model, models, type Model, type Types } from "mongoose";

export const ATTENDANCE_STATUSES = ["Present", "Absent", "Late", "Leave"] as const;

export interface AttendanceRecordDoc {
  sessionId: Types.ObjectId;
  batchId: Types.ObjectId;
  studentId: Types.ObjectId;
  status: (typeof ATTENDANCE_STATUSES)[number];
  remarks: string;
  markedBy: Types.ObjectId;
  markedAt: Date;
  updatedAt: Date;
}

const AttendanceRecordSchema = new Schema<AttendanceRecordDoc>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AttendanceSession", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true, index: true },
    remarks: { type: String, trim: true, maxlength: 500, default: "" },
    markedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: "markedAt", updatedAt: "updatedAt" } },
);

AttendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });
AttendanceRecordSchema.index({ studentId: 1, markedAt: -1 });
AttendanceRecordSchema.index({ batchId: 1, studentId: 1 });

export const AttendanceRecord: Model<AttendanceRecordDoc> =
  models.AttendanceRecord || model<AttendanceRecordDoc>("AttendanceRecord", AttendanceRecordSchema);
