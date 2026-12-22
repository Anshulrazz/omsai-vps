import { Schema, model, models, type Model, type Types } from "mongoose";

export const BATCH_NOTIFICATION_TYPES = [
  "batch_assigned",
  "batch_transferred",
  "timing_changed",
  "faculty_changed",
  "classroom_changed",
  "status_changed",
  "batch_removed",
] as const;

export interface BatchNotificationDoc {
  studentId: Types.ObjectId;
  title: string;
  message: string;
  notificationType: (typeof BATCH_NOTIFICATION_TYPES)[number];
  isRead: boolean;
  createdAt: Date;
}

const BatchNotificationSchema = new Schema<BatchNotificationDoc>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    notificationType: { type: String, enum: BATCH_NOTIFICATION_TYPES, default: "batch_assigned" },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

BatchNotificationSchema.index({ studentId: 1, createdAt: -1 });

export const BatchNotification: Model<BatchNotificationDoc> =
  models.BatchNotification || model<BatchNotificationDoc>("BatchNotification", BatchNotificationSchema);
