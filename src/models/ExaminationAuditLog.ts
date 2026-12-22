import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const ExaminationAuditLogSchema = new Schema(
  {
    examinationId: { type: Schema.Types.ObjectId, ref: "Examination", required: true, index: true },
    attemptId: { type: Schema.Types.ObjectId, ref: "ExaminationAttempt", default: null, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, required: true, trim: true, maxlength: 80, index: true },
    details: { type: String, trim: true, maxlength: 1000, default: "" },
    ipAddress: { type: String, trim: true, maxlength: 100, default: "" },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

ExaminationAuditLogSchema.index({ examinationId: 1, createdAt: -1 });

export type ExaminationAuditLogDoc = InferSchemaType<typeof ExaminationAuditLogSchema>;
export const ExaminationAuditLog: Model<ExaminationAuditLogDoc> =
  models.ExaminationAuditLog || model("ExaminationAuditLog", ExaminationAuditLogSchema);
