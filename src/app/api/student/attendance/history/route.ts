import { connectDB } from "@/lib/db";
import { getPagination, ok, pageMeta, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { computeStudentAttendanceSummary } from "@/services/attendance";

export const GET = route(async (req) => {
  const student = await requireStudent();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const month = sp.get("month") || "";
  const status = sp.get("status") || "";
  const batchId = sp.get("batchId") || "";

  const summary = await computeStudentAttendanceSummary(student.id);
  const filtered = summary.records.filter((r) => {
    if (from && r.sessionDate < from) return false;
    if (to && r.sessionDate > to) return false;
    if (month && !r.sessionDate.startsWith(month)) return false;
    if (status && r.status !== status) return false;
    if (batchId && r.batchId !== batchId) return false;
    return true;
  });

  const { page, limit, skip } = getPagination(sp, { limit: 15, max: 100 });
  const total = filtered.length;
  const items = filtered.slice(skip, skip + limit);

  return ok(items, { meta: pageMeta(page, limit, total) });
});
