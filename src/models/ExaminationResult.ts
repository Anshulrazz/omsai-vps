import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const ExaminationResultSchema = new Schema(
  {
    examinationId: { type: Schema.Types.ObjectId, ref: "Examination", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    attemptId: { type: Schema.Types.ObjectId, ref: "ExaminationAttempt", required: true, unique: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    totalMarks: { type: Number, required: true, min: 0 },
    marksObtained: { type: Number, required: true },
    percentage: { type: Number, required: true },
    correctAnswers: { type: Number, required: true, min: 0 },
    incorrectAnswers: { type: Number, required: true, min: 0 },
    unansweredQuestions: { type: Number, required: true, min: 0 },
    resultStatus: { type: String, enum: ["pass", "fail"], required: true, index: true },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ExaminationResultSchema.index({ examinationId: 1, studentId: 1 });
ExaminationResultSchema.index({ studentId: 1, isPublished: 1, createdAt: -1 });

export type ExaminationResultDoc = InferSchemaType<typeof ExaminationResultSchema>;
export const ExaminationResult: Model<ExaminationResultDoc> =
  models.ExaminationResult || model("ExaminationResult", ExaminationResultSchema);
