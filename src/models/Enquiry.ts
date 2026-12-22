import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { ENQUIRY_STATUSES } from "@/lib/site";

const EnquirySchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: "" },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    courseInterested: { type: String, trim: true, maxlength: 160, default: "" },
    subject: { type: String, trim: true, maxlength: 160, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ENQUIRY_STATUSES, default: "pending", index: true },
    /** Linked automatically when a logged-in student submits an enquiry. */
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    source: { type: String, default: "contact" },
    adminNotes: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true },
);

EnquirySchema.index({ createdAt: -1 });
EnquirySchema.index({ email: 1 });
EnquirySchema.index({ phone: 1 });
EnquirySchema.index({ fullName: "text", email: "text", phone: "text", subject: "text", message: "text" });

export type EnquiryDoc = InferSchemaType<typeof EnquirySchema>;
export const Enquiry: Model<EnquiryDoc> = models.Enquiry || model("Enquiry", EnquirySchema);
