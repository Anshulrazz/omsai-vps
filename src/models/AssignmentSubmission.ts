import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { AttachmentFileSchema } from "./Assignment";

const AssignmentSubmissionSchema = new Schema(
  {
    assignmentId: { type: Schema.Types.ObjectId, ref: "Assignment", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    submissionFiles: { type: [AttachmentFileSchema], default: [] },
    studentNote: { type: String, trim: true, maxlength: 1500, default: "" },
    submittedAt: { type: Date, default: Date.now },
    submissionStatus: {
      type: String,
      enum: ["submitted", "late", "evaluated", "resubmission_requested"],
      default: "submitted",
      index: true,
    },
    marksAwarded: { type: Number, default: null, min: 0 },
    facultyRemarks: { type: String, trim: true, maxlength: 1500, default: "" },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    evaluatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

AssignmentSubmissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export type AssignmentSubmissionDoc = InferSchemaType<typeof AssignmentSubmissionSchema>;
export const AssignmentSubmission: Model<AssignmentSubmissionDoc> =
  models.AssignmentSubmission || model("AssignmentSubmission", AssignmentSubmissionSchema);
