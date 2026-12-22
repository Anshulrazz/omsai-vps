import { Schema, model, models, type Model, type Types } from "mongoose";

export interface AttendanceAuditLogDoc {
  attendanceRecordId: Types.ObjectId;
  sessionId: Types.ObjectId;
  studentId: Types.ObjectId;
  previousStatus: string;
  newStatus: string;
  previousRemarks: string;
  newRemarks: string;
  changedBy: Types.ObjectId;
  changeReason: string;
  changedAt: Date;
}

const AttendanceAuditLogSchema = new Schema<AttendanceAuditLogDoc>({
  attendanceRecordId: { type: Schema.Types.ObjectId, ref: "AttendanceRecord", required: true, index: true },
  sessionId: { type: Schema.Types.ObjectId, ref: "AttendanceSession", required: true, index: true },
  studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  previousStatus: { type: String, required: true, trim: true },
  newStatus: { type: String, required: true, trim: true },
  previousRemarks: { type: String, trim: true, maxlength: 500, default: "" },
  newRemarks: { type: String, trim: true, maxlength: 500, default: "" },
  changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  changeReason: { type: String, trim: true, maxlength: 500, default: "" },
  changedAt: { type: Date, default: Date.now, index: true },
});

AttendanceAuditLogSchema.index({ sessionId: 1, changedAt: -1 });

export const AttendanceAuditLog: Model<AttendanceAuditLogDoc> =
  models.AttendanceAuditLog || model<AttendanceAuditLogDoc>("AttendanceAuditLog", AttendanceAuditLogSchema);
