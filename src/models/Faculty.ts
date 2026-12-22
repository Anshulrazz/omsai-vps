import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const FacultySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
    designation: { type: String, required: true, trim: true, maxlength: 120 },
    qualification: { type: String, trim: true, maxlength: 200, default: "" },
    experience: { type: String, trim: true, maxlength: 100, default: "" },
    specialization: { type: [String], default: [] },
    biography: { type: String, trim: true, maxlength: 3000, default: "" },
    image: { type: String, default: "" },
    order: { type: Number, default: 100 },
    isPublished: { type: Boolean, default: false, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    examPermissions: {
      canCreateQuestions: { type: Boolean, default: true },
      canCreateTests: { type: Boolean, default: true },
      canScheduleTests: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

FacultySchema.index({ slug: 1 }, { unique: true });

export type FacultyDoc = InferSchemaType<typeof FacultySchema>;
export const Faculty: Model<FacultyDoc> = models.Faculty || model("Faculty", FacultySchema);
