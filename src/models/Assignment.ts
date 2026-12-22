import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const AttachmentFileSchema = new Schema(
  {
    fileName: { type: String, required: true, trim: true },
    originalFileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    fileSize: { type: Number, required: true, min: 0 },
    storageProvider: { type: String, enum: ["local"], default: "local" },
    storageKey: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const AssignmentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    instructions: { type: String, trim: true, maxlength: 4000, default: "" },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    attachmentIds: [{ type: Schema.Types.ObjectId, ref: "StudyMaterial" }],
    attachments: { type: [AttachmentFileSchema], default: [] },
    issuedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true, index: true },
    maximumMarks: { type: Number, default: 100, min: 1, max: 1000 },
    status: { type: String, enum: ["draft", "published", "closed"], default: "published", index: true },
  },
  { timestamps: true },
);

AssignmentSchema.index({ batchId: 1, status: 1, dueDate: 1 });
AssignmentSchema.index({ issuedBy: 1, createdAt: -1 });

export type AssignmentDoc = InferSchemaType<typeof AssignmentSchema>;
export const Assignment: Model<AssignmentDoc> = models.Assignment || model("Assignment", AssignmentSchema);
