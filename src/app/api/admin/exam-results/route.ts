import { connectDB } from "@/lib/db";
import { getPagination, ok, pageMeta, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { ExaminationResult } from "@/models/ExaminationResult";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const examId = sp.get("examId") ?? "";
  const batchId = sp.get("batchId") ?? "";
  const courseId = sp.get("courseId") ?? "";
  const resultStatus = sp.get("resultStatus") ?? "";
  const { page, limit, skip } = getPagination(sp, { limit: 30, max: 100 });

  const filter: Record<string, unknown> = {};
  if (examId) filter.examinationId = examId;
  if (batchId) filter.batchId = batchId;
  if (courseId) filter.courseId = courseId;
  if (resultStatus) filter.resultStatus = resultStatus;

  const [docs, total] = await Promise.all([
    ExaminationResult.find(filter)
      .populate("examinationId", "title testCategory passingMarks")
      .populate("studentId", "fullName email phone studentCode createdAt")
      .populate("batchId", "batchName batchCode")
      .populate("courseId", "title code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ExaminationResult.countDocuments(filter),
  ]);

  const rows = docs.map((r) => {
    const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
    return {
      ...serialize<Record<string, unknown>>(r),
      studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
    };
  });

  return ok(rows, { meta: pageMeta(page, limit, total) });
});
