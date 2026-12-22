import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { Batch } from "@/models/Batch";
import { Examination } from "@/models/Examination";
import { getExamAnalytics } from "@/services/exam-analytics";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id).select("createdBy batchIds").lean();
  if (!exam) throw Errors.notFound("Examination");
  const myBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const myIds = new Set(myBatches.map((b) => String(b._id)));
  const allowed = String(exam.createdBy) === facultyUser.id || exam.batchIds.some((bid) => myIds.has(String(bid)));
  if (!allowed) throw Errors.forbidden();

  const analytics = await getExamAnalytics(id);
  analytics.batchBreakdown = analytics.batchBreakdown.filter((b) => myIds.has(b.batchId));
  return ok(analytics);
});
