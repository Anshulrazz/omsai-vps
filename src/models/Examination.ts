import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { EXAM_CATEGORIES, EXAM_STATUSES, QUESTION_DIFFICULTIES, QUESTION_TYPES, RESULT_RELEASE_MODES } from "@/types";

const SnapshotOptionSchema = new Schema(
  {
    optionId: { type: String, required: true, trim: true },
    optionText: { type: String, required: true, trim: true, maxlength: 1000 },
    optionImage: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const QuestionReferenceSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, ref: "QuestionBank", required: true },
    snapshotId: { type: String, required: true, trim: true },
    order: { type: Number, required: true, min: 1 },
    marks: { type: Number, required: true, min: 0.25 },
    negativeMarks: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const QuestionSnapshotSchema = new Schema(
  {
    snapshotId: { type: String, required: true, trim: true },
    sourceQuestionId: { type: Schema.Types.ObjectId, ref: "QuestionBank", required: true },
    questionCode: { type: String, required: true, trim: true },
    questionText: { type: String, required: true, trim: true },
    questionImage: { type: String, trim: true, default: "" },
    topic: { type: String, trim: true, default: "General" },
    difficulty: { type: String, enum: QUESTION_DIFFICULTIES, default: "medium" },
    questionType: { type: String, enum: QUESTION_TYPES, default: "single" },
    options: { type: [SnapshotOptionSchema], required: true },
    correctAnswers: { type: [String], required: true },
    explanation: { type: String, trim: true, default: "" },
    marks: { type: Number, required: true, min: 0.25 },
    negativeMarks: { type: Number, default: 0, min: 0 },
    order: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const ExaminationSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    instructions: { type: String, trim: true, maxlength: 5000, default: "" },
    testCategory: { type: String, enum: EXAM_CATEGORIES, default: "Weekly Test", index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    topic: { type: String, trim: true, maxlength: 160, default: "" },
    batchIds: [{ type: Schema.Types.ObjectId, ref: "Batch", index: true }],
    individualStudentIds: [{ type: Schema.Types.ObjectId, ref: "User", index: true }],
    questionReferences: { type: [QuestionReferenceSchema], default: [] },
    questionSnapshots: { type: [QuestionSnapshotSchema], default: [] },
    totalQuestions: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, default: 0, min: 0 },
    durationMinutes: { type: Number, required: true, min: 1, max: 480 },
    passingMarks: { type: Number, required: true, min: 0 },
    negativeMarkingEnabled: { type: Boolean, default: false },
    randomizeQuestions: { type: Boolean, default: false },
    randomizeOptions: { type: Boolean, default: false },
    allowBackNavigation: { type: Boolean, default: true },
    showOneQuestionAtATime: { type: Boolean, default: true },
    maxAttempts: { type: Number, default: 1, min: 1, max: 20 },
    startDateTime: { type: Date, required: true, index: true },
    endDateTime: { type: Date, required: true, index: true },
    resultReleaseMode: { type: String, enum: RESULT_RELEASE_MODES, default: "immediate" },
    showCorrectAnswersAfterSubmission: { type: Boolean, default: true },
    allowResultReview: { type: Boolean, default: true },
    resultsPublished: { type: Boolean, default: false, index: true },
    resultsPublishedAt: { type: Date, default: null },
    status: { type: String, enum: EXAM_STATUSES, default: "draft", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ExaminationSchema.index({ courseId: 1, status: 1, startDateTime: 1 });
ExaminationSchema.index({ batchIds: 1, status: 1, endDateTime: 1 });

export type ExaminationDoc = InferSchemaType<typeof ExaminationSchema>;
export const Examination: Model<ExaminationDoc> =
  models.Examination || model("Examination", ExaminationSchema);
