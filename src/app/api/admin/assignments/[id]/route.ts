import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { deleteStoredMaterialFile } from "@/lib/material-storage";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { evaluateSubmissionSchema, updateAssignmentSchema } from "@/lib/validations/materials";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { notifyBatchStudentsOfAssignment } from "@/services/materials";
import type { AssignmentDTO, AssignmentSubmissionDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Assignment");
  await connectDB();

  const doc = await Assignment.findById(id)
    .populate("courseId", "title code slug")
    .populate("batchId", "batchName batchCode startTime endTime")
    .populate("subjectId", "subjectName subjectCode")
    .populate("issuedBy", "fullName role")
    .lean();
  if (!doc) throw Errors.notFound("Assignment");

  const subsRaw = await AssignmentSubmission.find({ assignmentId: id })
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate("evaluatedBy", "fullName")
    .sort({ submittedAt: -1 })
    .lean();

  const submissions = serialize<AssignmentSubmissionDTO[]>(subsRaw).map((s) => {
    if (s.studentId && typeof s.studentId === "object") {
      s.studentId.studentCode = formatStudentCode({
        _id: s.studentId._id,
        studentCode: s.studentId.studentCode,
      });
    }
    return s;
  });

  return ok({ assignment: serialize<AssignmentDTO>(doc), submissions });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Assignment");
  await connectDB();

  const existing = await Assignment.findById(id);
  if (!existing) throw Errors.notFound("Assignment");

  const json = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!json) throw Errors.badRequest("Invalid JSON body.");

  // Submission evaluation action
  if (typeof json.submissionId === "string") {
    const ev = evaluateSubmissionSchema.parse(json);
    const sub = await AssignmentSubmission.findOne({ _id: ev.submissionId, assignmentId: id });
    if (!sub) throw Errors.notFound("Submission");
    if (ev.marksAwarded > existing.maximumMarks) {
      throw Errors.badRequest(`Marks cannot exceed ${existing.maximumMarks}.`);
    }
    sub.marksAwarded = ev.marksAwarded;
    sub.facultyRemarks = ev.facultyRemarks;
    sub.submissionStatus = ev.submissionStatus;
    sub.set("evaluatedBy", admin.id);
    sub.evaluatedAt = new Date();
    await sub.save();

    await logAdminAction(admin, "EVALUATE_SUBMISSION", "AssignmentSubmission", ev.submissionId, `${ev.marksAwarded}/${existing.maximumMarks}`, getClientIp(req));
    return ok(serialize<AssignmentSubmissionDTO>(sub.toObject()), { message: "Submission evaluated." });
  }

  const body = updateAssignmentSchema.parse(json);
  const wasPublished = existing.status === "published";

  if (body.title !== undefined) existing.title = body.title;
  if (body.description !== undefined) existing.description = body.description;
  if (body.instructions !== undefined) existing.instructions = body.instructions;
  if (body.subjectId !== undefined) existing.set("subjectId", body.subjectId || null);
  if (body.attachments !== undefined) existing.set("attachments", body.attachments);
  if (body.dueDate !== undefined) {
    const dt = new Date(body.dueDate);
    if (!Number.isNaN(dt.getTime())) existing.dueDate = dt;
  }
  if (body.maximumMarks !== undefined) existing.maximumMarks = body.maximumMarks;
  if (body.status !== undefined) existing.status = body.status;

  await existing.save();

  if (existing.status === "published" && !wasPublished) {
    await notifyBatchStudentsOfAssignment({
      batchId: String(existing.batchId),
      title: existing.title,
      dueDate: existing.dueDate,
    });
  }

  await logAdminAction(admin, "UPDATE_ASSIGNMENT", "Assignment", id, existing.title, getClientIp(req));
  return ok(serialize<AssignmentDTO>(existing.toObject()), { message: "Assignment updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Assignment");
  await connectDB();

  const existing = await Assignment.findById(id);
  if (!existing) throw Errors.notFound("Assignment");

  for (const att of existing.attachments) {
    await deleteStoredMaterialFile(att.storageProvider, att.storageKey);
  }
  const subs = await AssignmentSubmission.find({ assignmentId: id }).lean();
  for (const sub of subs) {
    for (const f of sub.submissionFiles) {
      await deleteStoredMaterialFile(f.storageProvider, f.storageKey);
    }
  }
  await Promise.all([AssignmentSubmission.deleteMany({ assignmentId: id }), existing.deleteOne()]);

  await logAdminAction(admin, "DELETE_ASSIGNMENT", "Assignment", id, existing.title, getClientIp(req));
  return ok({ deleted: true }, { message: "Assignment deleted." });
});
