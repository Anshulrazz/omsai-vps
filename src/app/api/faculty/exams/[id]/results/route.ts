import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { Examination } from "@/models/Examination";
import { ExaminationResult } from "@/models/ExaminationResult";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id).select("-questionSnapshots").lean();
  if (!exam) throw Errors.notFound("Examination");

  const myBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const myBatchIds = myBatches.map((b) => String(b._id));
  const allowed = String(exam.createdBy) === facultyUser.id || exam.batchIds.some((bid) => myBatchIds.includes(String(bid)));
  if (!allowed) throw Errors.forbidden();

  const results = await ExaminationResult.find({
    examinationId: id,
    batchId: { $in: myBatchIds },
  })
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate("batchId", "batchName batchCode")
    .sort({ marksObtained: -1 })
    .lean();

  return ok({
    exam: serialize(exam),
    results: results.map((r) => {
      const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
      return {
        ...serialize<Record<string, unknown>>(r),
        studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
      };
    }),
  });
});

export const POST = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id);
  if (!exam) throw Errors.notFound("Examination");
  if (String(exam.createdBy) !== facultyUser.id) throw Errors.forbidden();

  const now = new Date();
  exam.resultsPublished = true;
  exam.resultsPublishedAt = now;
  await exam.save();
  await ExaminationResult.updateMany({ examinationId: id }, { $set: { isPublished: true, publishedAt: now } });

  return ok({ resultsPublished: true }, { message: "Results published." });
});
