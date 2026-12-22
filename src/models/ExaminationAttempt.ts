import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const AttemptAnswerSchema = new Schema(
  {
    questionSnapshotId: { type: String, required: true, trim: true },
    selectedOptionIds: { type: [String], default: [] },
    isMarkedForReview: { type: Boolean, default: false },
    visited: { type: Boolean, default: false },
    answeredAt: { type: Date, default: null },
  },
  { _id: false },
);

const ExaminationAttemptSchema = new Schema(
  {
    examinationId: { type: Schema.Types.ObjectId, ref: "Examination", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null },
    attemptNumber: { type: Number, required: true, min: 1 },
    sessionToken: { type: String, required: true, trim: true },
    questionOrder: { type: [String], default: [] },
    optionOrderMap: { type: Schema.Types.Mixed, default: {} },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    submittedAt: { type: Date, default: null },
    attemptStatus: {
      type: String,
      enum: ["in_progress", "submitted", "auto_submitted", "expired"],
      default: "in_progress",
      index: true,
    },
    answers: { type: [AttemptAnswerSchema], default: [] },
    tabSwitchCount: { type: Number, default: 0, min: 0 },
    totalAttempted: { type: Number, default: 0, min: 0 },
    totalCorrect: { type: Number, default: 0, min: 0 },
    totalIncorrect: { type: Number, default: 0, min: 0 },
    totalUnanswered: { type: Number, default: 0, min: 0 },
    marksObtained: { type: Number, default: 0 },
    maximumMarks: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0 },
    resultStatus: { type: String, enum: ["pending", "pass", "fail"], default: "pending" },
  },
  { timestamps: true },
);

ExaminationAttemptSchema.index({ examinationId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });
ExaminationAttemptSchema.index({ studentId: 1, attemptStatus: 1, createdAt: -1 });

export type ExaminationAttemptDoc = InferSchemaType<typeof ExaminationAttemptSchema>;
export const ExaminationAttempt: Model<ExaminationAttemptDoc> =
  models.ExaminationAttempt || model("ExaminationAttempt", ExaminationAttemptSchema);
