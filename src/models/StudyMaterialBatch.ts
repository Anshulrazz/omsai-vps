import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const StudyMaterialBatchSchema = new Schema(
  {
    materialId: { type: Schema.Types.ObjectId, ref: "StudyMaterial", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    assignedAt: { type: Date, default: Date.now },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: false },
);

StudyMaterialBatchSchema.index({ materialId: 1, batchId: 1 }, { unique: true });
StudyMaterialBatchSchema.index({ batchId: 1, assignedAt: -1 });

export type StudyMaterialBatchDoc = InferSchemaType<typeof StudyMaterialBatchSchema>;
export const StudyMaterialBatch: Model<StudyMaterialBatchDoc> =
  models.StudyMaterialBatch || model("StudyMaterialBatch", StudyMaterialBatchSchema);
