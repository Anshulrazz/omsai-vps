import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const ContentBookmarkSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    materialId: { type: Schema.Types.ObjectId, ref: "StudyMaterial", required: true, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

ContentBookmarkSchema.index({ studentId: 1, materialId: 1 }, { unique: true });

export type ContentBookmarkDoc = InferSchemaType<typeof ContentBookmarkSchema>;
export const ContentBookmark: Model<ContentBookmarkDoc> =
  models.ContentBookmark || model("ContentBookmark", ContentBookmarkSchema);
