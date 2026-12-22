import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { todayIST } from "@/lib/attendance-time";
import { requireStudent } from "@/lib/auth/session";
import { computeStudentCalendar } from "@/services/attendance";

export const GET = route(async (req) => {
  const student = await requireStudent();
  await connectDB();
  const month = req.nextUrl.searchParams.get("month") || todayIST().slice(0, 7);
  const calendar = await computeStudentCalendar(student.id, month);
  return ok(calendar);
});
