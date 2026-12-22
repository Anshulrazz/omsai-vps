import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { createAssignmentSchema } from "@/lib/validations/materials";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { Batch } from "@/models/Batch";
import { notifyBatchStudentsOfAssignment } from "@/services/materials";
import type { AssignmentDTO } from "@/types";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const batchId = sp.get("batchId") ?? "";
  const courseId = sp.get("courseId") ?? "";
  const status = sp.get("status") ?? "";
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });

  const filter: Record<string, unknown> = {};
  if (batchId) filter.batchId = batchId;
  if (courseId) filter.courseId = courseId;
  if (status) filter.status = status;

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
  const admin = await requireAdmin();
  const body = await parseBody(req, createAssignmentSchema);
  await connectDB();

  const batch = await Batch.findById(body.batchId).select("courseId batchName").lean();
  if (!batch) throw Errors.notFound("Batch");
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
    issuedBy: admin.id,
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

  await logAdminAction(
    admin,
    "CREATE_ASSIGNMENT",
    "Assignment",
    String(created._id),
    `${created.title} (${batch.batchName})`,
    getClientIp(req),
  );

  const hydrated = await Assignment.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("batchId", "batchName batchCode startTime endTime")
    .populate("subjectId", "subjectName subjectCode")
    .populate("issuedBy", "fullName role")
    .lean();

  return ok({ ...serialize<AssignmentDTO>(hydrated), submissionCount: 0 }, { status: 201, message: "Assignment created." });
});
