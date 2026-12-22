import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { QUESTION_DIFFICULTIES, QUESTION_TYPES } from "@/types";

const OptionSchema = new Schema(
  {
    optionId: { type: String, required: true, trim: true },
    optionText: { type: String, required: true, trim: true, maxlength: 1000 },
    optionImage: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const QuestionBankSchema = new Schema(
  {
    questionCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    questionText: { type: String, required: true, trim: true, maxlength: 3000 },
    normalizedText: { type: String, required: true, trim: true, index: true },
    questionImage: { type: String, trim: true, default: "" },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topic: { type: String, trim: true, maxlength: 160, default: "General", index: true },
    difficulty: { type: String, enum: QUESTION_DIFFICULTIES, default: "medium", index: true },
    questionType: { type: String, enum: QUESTION_TYPES, default: "single", index: true },
    options: { type: [OptionSchema], required: true },
    correctAnswers: { type: [String], required: true },
    explanation: { type: String, trim: true, maxlength: 3000, default: "" },
    defaultMarks: { type: Number, default: 1, min: 0.25, max: 100 },
    defaultNegativeMarks: { type: Number, default: 0, min: 0, max: 50 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    usageCount: { type: Number, default: 0, min: 0, index: true },
  },
  { timestamps: true },
);

QuestionBankSchema.index({ courseId: 1, subjectId: 1, topic: 1, status: 1 });
QuestionBankSchema.index({ questionText: "text", topic: "text" });

export type QuestionBankDoc = InferSchemaType<typeof QuestionBankSchema>;
export const QuestionBank: Model<QuestionBankDoc> =
  models.QuestionBank || model("QuestionBank", QuestionBankSchema);
