import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { getFacultyExamPermissions } from "@/services/exams";

/** Lightweight endpoint allowing Faculty UI to check live exam permissions. */
export const GET = route(async () => {
  const facultyUser = await requireFaculty();
  await connectDB();
  const permissions = await getFacultyExamPermissions(facultyUser.facultyId);
  return ok(permissions);
});
