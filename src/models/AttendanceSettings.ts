import { Schema, model, models, type Model, type Types } from "mongoose";

export interface AttendanceSettingsDoc {
  key: string;
  minimumAttendancePercentage: number;
  facultyEditWindow: number; // hours after submission within which faculty may edit
  allowAdminOverride: boolean;
  calculationPolicy: string;
  notificationSettings: {
    notifyStudentOnMark: boolean;
    notifyStudentOnCorrection: boolean;
    notifyLowAttendance: boolean;
    notifyAdminOnSubmit: boolean;
    notifyAdminOnCorrection: boolean;
  };
  reportSettings: {
    includeRemarksForStudents: boolean;
    showInstituteHeader: boolean;
  };
  timezone: string;
  updatedBy: Types.ObjectId | null;
  updatedAt: Date;
}

const AttendanceSettingsSchema = new Schema<AttendanceSettingsDoc>(
  {
    key: { type: String, default: "attendance", unique: true },
    minimumAttendancePercentage: { type: Number, default: 75, min: 1, max: 100 },
    facultyEditWindow: { type: Number, default: 24, min: 0, max: 720 },
    allowAdminOverride: { type: Boolean, default: true },
    calculationPolicy: {
      type: String,
      default:
        "Attendance Percentage = (Present Classes / Conducted Classes) × 100. Late and Approved Leave are tracked separately and do not count as Present. Cancelled classes, holidays, and unmarked sessions are excluded from conducted classes.",
    },
    notificationSettings: {
      notifyStudentOnMark: { type: Boolean, default: true },
      notifyStudentOnCorrection: { type: Boolean, default: true },
      notifyLowAttendance: { type: Boolean, default: true },
      notifyAdminOnSubmit: { type: Boolean, default: true },
      notifyAdminOnCorrection: { type: Boolean, default: true },
    },
    reportSettings: {
      includeRemarksForStudents: { type: Boolean, default: true },
      showInstituteHeader: { type: Boolean, default: true },
    },
    timezone: { type: String, default: "Asia/Kolkata" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export const AttendanceSettings: Model<AttendanceSettingsDoc> =
  models.AttendanceSettings || model<AttendanceSettingsDoc>("AttendanceSettings", AttendanceSettingsSchema);
