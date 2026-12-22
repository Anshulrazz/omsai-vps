import { Schema, model, models, type Model, type Types } from "mongoose";
import { DAYS_OF_WEEK } from "@/lib/batch-time";

export interface BatchDoc {
  batchName: string;
  batchCode: string;
  courseId: Types.ObjectId;
  startTime: string;
  endTime: string;
  facultyId: Types.ObjectId | null;
  classroom: string;
  capacity: number;
  assignedCount: number;
  daysOfWeek: string[];
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const BatchSchema = new Schema<BatchDoc>(
  {
    batchName: { type: String, required: true, trim: true, maxlength: 140 },
    batchCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    startTime: { type: String, required: true, trim: true }, // "HH:MM" 24-hr
    endTime: { type: String, required: true, trim: true },   // "HH:MM" 24-hr
    facultyId: { type: Schema.Types.ObjectId, ref: "Faculty", default: null, index: true },
    classroom: { type: String, required: true, trim: true, maxlength: 80 },
    capacity: { type: Number, required: true, min: 1, max: 500 },
    assignedCount: { type: Number, default: 0, min: 0 },
    daysOfWeek: {
      type: [String],
      enum: DAYS_OF_WEEK,
      validate: { validator: (v: string[]) => v.length > 0, message: "Select at least one day" },
    },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
  },
  { timestamps: true },
);

BatchSchema.index({ batchCode: 1 }, { unique: true });
BatchSchema.index({ courseId: 1, status: 1, startTime: 1 });
BatchSchema.index({ startTime: 1, endTime: 1 });
BatchSchema.index({ classroom: 1 });

export const Batch: Model<BatchDoc> = models.Batch || model<BatchDoc>("Batch", BatchSchema);
