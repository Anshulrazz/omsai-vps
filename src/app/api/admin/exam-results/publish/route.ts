import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { publishResultsSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationResult } from "@/models/ExaminationResult";
import { Notification } from "@/models/Notification";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, publishResultsSchema);
  await connectDB();

  const now = new Date();
  const filter: Record<string, unknown> = {};
  if (body.resultIds?.length) filter._id = { $in: body.resultIds };
  else if (body.examinationId) filter.examinationId = body.examinationId;
  else throw Errors.badRequest("Specify resultIds or examinationId.");

  await ExaminationResult.updateMany(filter, {
    $set: { isPublished: body.isPublished, publishedAt: body.isPublished ? now : null },
  });

  if (body.examinationId) {
    await Examination.findByIdAndUpdate(body.examinationId, {
      $set: { resultsPublished: body.isPublished, resultsPublishedAt: body.isPublished ? now : null },
    });
  }

  if (body.isPublished && body.notifyStudents) {
    const results = await ExaminationResult.find(filter)
      .populate("examinationId", "title")
      .lean();
    if (results.length) {
      await Notification.insertMany(
        results.map((r) => {
          const ex = r.examinationId as unknown as { _id?: unknown; title?: string } | null;
          return {
            userId: r.studentId,
            title: `Result Published: ${ex?.title ?? "Examination"}`.slice(0, 160),
            message: `Score: ${r.marksObtained}/${r.totalMarks} (${r.percentage}%) — ${r.resultStatus.toUpperCase()}.`,
            type: r.resultStatus === "pass" ? "success" : "warning",
            link: `/student/exams/${String(ex?._id ?? "")}/result`,
            read: false,
          };
        }),
      );
    }
  }

  await logAdminAction(
    admin,
    body.isPublished ? "BULK_PUBLISH_EXAM_RESULTS" : "BULK_HIDE_EXAM_RESULTS",
    "ExaminationResult",
    body.examinationId ?? "bulk",
    "",
    getClientIp(req),
  );

  return ok({ updated: true, isPublished: body.isPublished }, { message: "Results updated." });
});
