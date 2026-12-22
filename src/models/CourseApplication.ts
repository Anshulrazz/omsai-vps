import { Schema, model, models, type Model, type Types } from "mongoose";
import { APPLICATION_STATUSES } from "@/lib/site";

export interface CourseApplicationDoc {
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  selectedDuration: string;
  selectedFee: number;
  applicationStatus: (typeof APPLICATION_STATUSES)[number];
  adminRemarks: string;
  studentNote: string;
  appliedAt: Date;
  updatedAt: Date;
}

const CourseApplicationSchema = new Schema<CourseApplicationDoc>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    selectedDuration: { type: String, required: true, trim: true },
    selectedFee: { type: Number, required: true, min: 0 },
    applicationStatus: { type: String, enum: APPLICATION_STATUSES, default: "pending", index: true },
    adminRemarks: { type: String, trim: true, maxlength: 1000, default: "" },
    studentNote: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: { createdAt: "appliedAt", updatedAt: "updatedAt" } },
);

CourseApplicationSchema.index({ appliedAt: -1 });
CourseApplicationSchema.index({ studentId: 1, courseId: 1, applicationStatus: 1 });

export const CourseApplication: Model<CourseApplicationDoc> =
  models.CourseApplication || model<CourseApplicationDoc>("CourseApplication", CourseApplicationSchema);
