import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const MaterialAccessLogSchema = new Schema(
  {
    materialId: { type: Schema.Types.ObjectId, ref: "StudyMaterial", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", default: null },
    action: {
      type: String,
      enum: ["Viewed", "Downloaded", "VideoStarted", "VideoCompleted"],
      required: true,
      index: true,
    },
    watchProgressSeconds: { type: Number, default: 0, min: 0 },
    durationSeconds: { type: Number, default: 0, min: 0 },
    accessedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

MaterialAccessLogSchema.index({ materialId: 1, action: 1, accessedAt: -1 });
MaterialAccessLogSchema.index({ studentId: 1, materialId: 1, accessedAt: -1 });

export type MaterialAccessLogDoc = InferSchemaType<typeof MaterialAccessLogSchema>;
export const MaterialAccessLog: Model<MaterialAccessLogDoc> =
  models.MaterialAccessLog || model("MaterialAccessLog", MaterialAccessLogSchema);
