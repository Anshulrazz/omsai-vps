import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const UserSchema = new Schema(
  {
    studentCode: { type: String, trim: true, uppercase: true, maxlength: 24 },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["student", "faculty", "admin"], default: "student", index: true },
    facultyId: { type: Schema.Types.ObjectId, ref: "Faculty", default: null, index: true },
    interestedCourse: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    emailVerified: { type: Date, default: null },
    /** Incremented to invalidate all existing sessions (password change, deactivation). */
    sessionVersion: { type: Number, default: 0 },
    emailVerifyTokenHash: { type: String, select: false, default: null },
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetExpires: { type: Date, select: false, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ phone: 1 }, { unique: true });
UserSchema.index({ studentCode: 1 }, { unique: true, sparse: true });
UserSchema.index({ fullName: "text", email: "text", phone: "text" });
UserSchema.index({ createdAt: -1 });

export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: import("mongoose").Types.ObjectId };
export const User: Model<InferSchemaType<typeof UserSchema>> = models.User || model("User", UserSchema);
