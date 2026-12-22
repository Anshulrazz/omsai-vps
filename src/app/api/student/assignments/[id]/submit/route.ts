import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { deleteStoredMaterialFile, getDefaultUploadLimits, storeValidatedMaterialBuffer } from "@/lib/material-storage";
import { rateLimit } from "@/lib/rate-limit";
import { serialize } from "@/lib/utils";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { getLcmsSettings, getStudentEligibleBatchContext } from "@/services/materials";
import type { AssignmentSubmissionDTO } from "@/types";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const rl = rateLimit(`assign-sub:${student.id}:${getClientIp(req)}`, 30, 10 * 60 * 1000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const { id } = await ctx.params;
  assertObjectId(id, "Assignment");
  await connectDB();

  const assignment = await Assignment.findById(id).lean();
  if (!assignment) throw Errors.notFound("Assignment");
  if (assignment.status !== "published") {
    throw Errors.badRequest("This assignment is closed and no longer accepts submissions.");
  }

  const stuCtx = await getStudentEligibleBatchContext(student.id);
  if (!stuCtx.activeBatchIds.includes(String(assignment.batchId))) {
    throw Errors.forbidden();
  }

  const form = await req.formData();
  const file = form.get("file");
  const studentNote = String(form.get("studentNote") || "").trim().slice(0, 1500);
  if (!(file instanceof File)) {
    throw Errors.badRequest("Please attach your PDF, DOCX, or image answer file.");
  }

  const lcms = await getLcmsSettings();
  const limits = getDefaultUploadLimits(lcms);
  const buf = Buffer.from(await file.arrayBuffer());
  const stored = await storeValidatedMaterialBuffer(buf, file.name, "submissions", limits, ["document", "image"]);

  const existing = await AssignmentSubmission.findOne({ assignmentId: id, studentId: student.id });
  if (existing) {
    for (const old of existing.submissionFiles) {
      await deleteStoredMaterialFile(old.storageProvider, old.storageKey);
    }
  }

  const now = new Date();
  const isLate = now > new Date(assignment.dueDate);
  const subDoc = await AssignmentSubmission.findOneAndUpdate(
    { assignmentId: id, studentId: student.id },
    {
      $set: {
        submissionFiles: [
          {
            fileName: stored.fileName,
            originalFileName: stored.originalFileName,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            storageProvider: stored.storageProvider,
            storageKey: stored.storageKey,
          },
        ],
        studentNote,
        submittedAt: now,
        submissionStatus: isLate ? "late" : "submitted",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();

  return ok(serialize<AssignmentSubmissionDTO>(subDoc), {
    status: 201,
    message: isLate ? "Assignment submitted (marked late)." : "Assignment submitted successfully.",
  });
});
