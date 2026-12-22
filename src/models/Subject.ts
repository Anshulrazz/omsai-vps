import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const SubjectSchema = new Schema(
  {
    subjectName: { type: String, required: true, trim: true, maxlength: 140 },
    subjectCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 32 },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    description: { type: String, trim: true, maxlength: 600, default: "" },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

SubjectSchema.index({ courseId: 1, subjectCode: 1 }, { unique: true });

export type SubjectDoc = InferSchemaType<typeof SubjectSchema>;
export const Subject: Model<SubjectDoc> = models.Subject || model("Subject", SubjectSchema);
