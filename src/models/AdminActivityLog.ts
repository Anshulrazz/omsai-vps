import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const AdminActivityLogSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    adminName: { type: String, default: "" },
    action: { type: String, required: true, maxlength: 60 },
    entity: { type: String, required: true, maxlength: 40 },
    entityId: { type: String, default: "" },
    details: { type: String, maxlength: 1000, default: "" },
    ip: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

AdminActivityLogSchema.index({ createdAt: -1 });

export type AdminActivityLogDoc = InferSchemaType<typeof AdminActivityLogSchema>;
export const AdminActivityLog: Model<AdminActivityLogDoc> =
  models.AdminActivityLog || model("AdminActivityLog", AdminActivityLogSchema);
