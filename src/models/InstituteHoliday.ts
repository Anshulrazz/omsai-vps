import { Schema, model, models, type Model, type Types } from "mongoose";

export interface InstituteHolidayDoc {
  title: string;
  date: string; // YYYY-MM-DD
  description: string;
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InstituteHolidaySchema = new Schema<InstituteHolidayDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    date: { type: String, required: true, trim: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

InstituteHolidaySchema.index({ date: 1 }, { unique: true });

export const InstituteHoliday: Model<InstituteHolidayDoc> =
  models.InstituteHoliday || model<InstituteHolidayDoc>("InstituteHoliday", InstituteHolidaySchema);
