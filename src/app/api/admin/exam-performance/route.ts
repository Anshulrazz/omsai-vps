import { connectDB } from "@/lib/db";
import { assertObjectId, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getStudentPerformanceOverview } from "@/services/exam-analytics";

export const GET = route(async (req) => {
  await requireAdmin();
  const studentId = req.nextUrl.searchParams.get("studentId") ?? "";
  assertObjectId(studentId, "Student");
  await connectDB();

  const overview = await getStudentPerformanceOverview(studentId);
  return ok(overview);
});
