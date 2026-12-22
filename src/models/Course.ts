import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const DurationOptionSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 40 },
    months: { type: Number, required: true, min: 1, max: 60 },
    fee: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const FeeOptionSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 40 },
    fee: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const SyllabusModuleSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    topics: { type: [String], default: [] },
  },
  { _id: false },
);

/**
 * `durationOptions` holds one entry per published duration, each with its own
 * fee — this supports courses such as DCHN that publish two duration/fee pairs.
 */
const CourseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    code: { type: String, required: true, trim: true, maxlength: 20 },
    shortDescription: { type: String, required: true, trim: true, maxlength: 300 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, required: true, trim: true, index: true },
    learningAreas: { type: [String], default: [], index: true },
    durationOptions: {
      type: [DurationOptionSchema],
      validate: { validator: (v: unknown[]) => v.length > 0, message: "At least one duration option is required" },
    },
    feeOptions: { type: [FeeOptionSchema], default: [] },
    syllabus: { type: [SyllabusModuleSchema], default: [] },
    learningOutcomes: { type: [String], default: [] },
    highlights: { type: [String], default: [] },
    eligibility: { type: String, trim: true, default: "" },
    thumbnail: { type: String, default: "" },
    icon: { type: String, default: "monitor" },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 100 },
    isPublished: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

CourseSchema.index({ slug: 1 }, { unique: true });
CourseSchema.index({ title: "text", code: "text", shortDescription: "text" });

export type CourseDoc = InferSchemaType<typeof CourseSchema>;
export const Course: Model<CourseDoc> = models.Course || model("Course", CourseSchema);
