import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { MATERIAL_CONTENT_TYPES } from "@/types";

const VersionHistorySchema = new Schema(
  {
    editedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    note: { type: String, trim: true, maxlength: 300, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const StudyMaterialSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    additionalInstructions: { type: String, trim: true, maxlength: 2000, default: "" },
    contentType: { type: String, enum: MATERIAL_CONTENT_TYPES, required: true, index: true },
    category: { type: String, trim: true, maxlength: 100, default: "Lecture Notes", index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", default: null, index: true },
    chapter: { type: String, trim: true, maxlength: 140, default: "General" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fileName: { type: String, trim: true, default: "" },
    originalFileName: { type: String, trim: true, default: "" },
    mimeType: { type: String, trim: true, default: "" },
    fileSize: { type: Number, default: 0, min: 0 },
    storageProvider: { type: String, enum: ["local", "external"], default: "local" },
    storageKey: { type: String, trim: true, default: "" },
    fileUrl: { type: String, trim: true, default: "" },
    thumbnailUrl: { type: String, trim: true, default: "" },
    externalVideoUrl: { type: String, trim: true, default: "" },
    allowDownload: { type: Boolean, default: true },
    visibility: { type: String, enum: ["batch_only", "course_wide", "public_enrolled"], default: "batch_only" },
    publicationDate: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: ["draft", "scheduled", "published", "archived"], default: "published", index: true },
    versionHistory: { type: [VersionHistorySchema], default: [] },
  },
  { timestamps: true },
);

StudyMaterialSchema.index({ courseId: 1, status: 1, publicationDate: -1 });
StudyMaterialSchema.index({ subjectId: 1, status: 1 });
StudyMaterialSchema.index({ uploadedBy: 1, createdAt: -1 });
StudyMaterialSchema.index({ title: "text", description: "text", chapter: "text" });

export type StudyMaterialDoc = InferSchemaType<typeof StudyMaterialSchema>;
export const StudyMaterial: Model<StudyMaterialDoc> =
  models.StudyMaterial || model("StudyMaterial", StudyMaterialSchema);
