import { connectDB } from "@/lib/db";
import { Errors, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { createAssignmentSchema } from "@/lib/validations/materials";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { Batch } from "@/models/Batch";
import { notifyBatchStudentsOfAssignment } from "@/services/materials";
import type { AssignmentDTO } from "@/types";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const assignedBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const myBatchIds = assignedBatches.map((b) => String(b._id));

  const sp = req.nextUrl.searchParams;
  const batchId = sp.get("batchId") ?? "";
  if (batchId && !myBatchIds.includes(batchId)) throw Errors.forbidden();

  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });
  const filter: Record<string, unknown> = {
    batchId: batchId ? batchId : { $in: myBatchIds },
  };

  const [docs, total] = await Promise.all([
    Assignment.find(filter)
      .populate("courseId", "title code slug")
      .populate("batchId", "batchName batchCode startTime endTime")
      .populate("subjectId", "subjectName subjectCode")
      .populate("issuedBy", "fullName role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Assignment.countDocuments(filter),
  ]);

  const ids = docs.map((d) => d._id);
  const counts = ids.length
    ? await AssignmentSubmission.aggregate<{ _id: unknown; count: number }>([
        { $match: { assignmentId: { $in: ids } } },
        { $group: { _id: "$assignmentId", count: { $sum: 1 } } },
      ])
    : [];
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  const rows = serialize<AssignmentDTO[]>(docs).map((a) => ({
    ...a,
    submissionCount: countMap.get(a._id) ?? 0,
  }));

  return ok(rows, { meta: pageMeta(page, limit, total) });
});

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  const body = await parseBody(req, createAssignmentSchema);
  await connectDB();

  const batch = await Batch.findById(body.batchId).select("courseId facultyId").lean();
  if (!batch) throw Errors.notFound("Batch");
  if (String(batch.facultyId ?? "") !== facultyUser.facultyId) {
    throw Errors.forbidden();
  }
  if (String(batch.courseId) !== body.courseId) {
    throw Errors.badRequest("Selected batch does not belong to the selected course.");
  }

  const dueDate = new Date(body.dueDate);
  if (Number.isNaN(dueDate.getTime())) throw Errors.badRequest("Invalid due date.");
  const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();

  const created = await Assignment.create({
    title: body.title,
    description: body.description,
    instructions: body.instructions,
    courseId: body.courseId,
    batchId: body.batchId,
    subjectId: body.subjectId || null,
    attachmentIds: body.attachmentIds,
    attachments: body.attachments,
    issuedBy: facultyUser.id,
    issueDate: Number.isNaN(issueDate.getTime()) ? new Date() : issueDate,
    dueDate,
    maximumMarks: body.maximumMarks,
    status: body.status,
  });

  if (created.status === "published" && body.notifyStudents) {
    await notifyBatchStudentsOfAssignment({
      batchId: body.batchId,
      title: created.title,
      dueDate: created.dueDate,
    });
  }

  const hydrated = await Assignment.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("batchId", "batchName batchCode startTime endTime")
    .populate("subjectId", "subjectName subjectCode")
    .populate("issuedBy", "fullName role")
    .lean();

  return ok({ ...serialize<AssignmentDTO>(hydrated), submissionCount: 0 }, { status: 201, message: "Assignment created." });
});
