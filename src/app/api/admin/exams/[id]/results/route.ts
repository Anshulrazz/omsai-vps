import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { publishResultsSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationResult } from "@/models/ExaminationResult";
import { Notification } from "@/models/Notification";
import { writeExamAuditLog } from "@/services/exams";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const exam = await Examination.findById(id).select("-questionSnapshots").lean();
  if (!exam) throw Errors.notFound("Examination");

  const results = await ExaminationResult.find({ examinationId: id })
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate("batchId", "batchName batchCode")
    .sort({ marksObtained: -1, createdAt: -1 })
    .lean();

  const rows = results.map((r) => {
    const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
    return {
      ...serialize<Record<string, unknown>>(r),
      studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
    };
  });

  return ok({ exam: serialize(exam), results: rows });
});

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  const body = await parseBody(req, publishResultsSchema);
  await connectDB();

  const exam = await Examination.findById(id);
  if (!exam) throw Errors.notFound("Examination");

  const now = new Date();
  exam.resultsPublished = body.isPublished;
  exam.resultsPublishedAt = body.isPublished ? now : null;
  await exam.save();

  await ExaminationResult.updateMany(
    { examinationId: id },
    { $set: { isPublished: body.isPublished, publishedAt: body.isPublished ? now : null } },
  );

  if (body.isPublished && body.notifyStudents) {
    const recs = await ExaminationResult.find({ examinationId: id }).select("studentId marksObtained totalMarks percentage resultStatus").lean();
    if (recs.length) {
      await Notification.insertMany(
        recs.map((r) => ({
          userId: r.studentId,
          title: `Result Published: ${exam.title}`.slice(0, 160),
          message: `You scored ${r.marksObtained}/${r.totalMarks} (${r.percentage}%) — ${r.resultStatus.toUpperCase()}.`,
          type: r.resultStatus === "pass" ? "success" : "warning",
          link: `/student/exams/${id}/result`,
          read: false,
        })),
      );
    }
  }

  await writeExamAuditLog({
    examinationId: id,
    actorId: admin.id,
    action: body.isPublished ? "results_published" : "results_hidden",
    details: `${exam.title}`,
    ipAddress: getClientIp(req),
  });
  await logAdminAction(admin, body.isPublished ? "PUBLISH_EXAM_RESULTS" : "HIDE_EXAM_RESULTS", "Examination", id, exam.title, getClientIp(req));

  return ok({ resultsPublished: body.isPublished }, { message: body.isPublished ? "Results published to students." : "Results hidden from students." });
});
