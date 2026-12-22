import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { getStudentEligibleBatchContext } from "@/services/materials";
import type { AssignmentDTO, AssignmentSubmissionDTO } from "@/types";

export const GET = route(async (req) => {
  const student = await requireStudent();
  await connectDB();

  const ctx = await getStudentEligibleBatchContext(student.id);
  const batchId = req.nextUrl.searchParams.get("batchId");
  const targetBatchIds =
    batchId && ctx.eligibleBatchIds.includes(batchId) ? [batchId] : ctx.eligibleBatchIds;

  if (!targetBatchIds.length) {
    return ok([]);
  }

  const docs = await Assignment.find({
    batchId: { $in: targetBatchIds },
    status: { $in: ["published", "closed"] },
  })
    .populate("courseId", "title code slug")
    .populate("batchId", "batchName batchCode startTime endTime")
    .populate("subjectId", "subjectName subjectCode")
    .populate("issuedBy", "fullName role")
    .sort({ dueDate: 1 })
    .lean();

  const ids = docs.map((d) => d._id);
  const subs = ids.length
    ? await AssignmentSubmission.find({ assignmentId: { $in: ids }, studentId: student.id }).lean()
    : [];
  const subMap = new Map(subs.map((s) => [String(s.assignmentId), serialize<AssignmentSubmissionDTO>(s)]));

  const items = serialize<AssignmentDTO[]>(docs).map((a) => ({
    ...a,
    attachments: a.attachments.map((att, idx) => ({
      ...att,
      storageKey: "",
      url: `/api/assignments/file/${a._id}?kind=attachment&index=${idx}`,
    })),
    mySubmission: subMap.get(a._id) ?? null,
  }));

  return ok(items);
});
