import { Schema, model, models, type Model, type Types } from "mongoose";

export const ATTENDANCE_SESSION_STATUSES = ["Draft", "Submitted", "Locked", "Cancelled"] as const;

export interface AttendanceSessionDoc {
  batchId: Types.ObjectId;
  courseId: Types.ObjectId;
  facultyId: Types.ObjectId | null;
  sessionDate: string; // YYYY-MM-DD in Asia/Kolkata
  startTime: string;
  endTime: string;
  sessionStatus: (typeof ATTENDANCE_SESSION_STATUSES)[number];
  submittedBy: Types.ObjectId | null;
  submittedAt: Date | null;
  remarks: string;
  overrideReason: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSessionSchema = new Schema<AttendanceSessionDoc>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: "Faculty", default: null, index: true },
    sessionDate: { type: String, required: true, trim: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    sessionStatus: { type: String, enum: ATTENDANCE_SESSION_STATUSES, default: "Draft", index: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    submittedAt: { type: Date, default: null },
    remarks: { type: String, trim: true, maxlength: 1000, default: "" },
    overrideReason: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true },
);

// One attendance session per batch per scheduled class date + startTime
AttendanceSessionSchema.index({ batchId: 1, sessionDate: 1, startTime: 1 }, { unique: true });
AttendanceSessionSchema.index({ sessionDate: -1, batchId: 1 });

export const AttendanceSession: Model<AttendanceSessionDoc> =
  models.AttendanceSession || model<AttendanceSessionDoc>("AttendanceSession", AttendanceSessionSchema);
