import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { computeStudentAttendanceSummary } from "@/services/attendance";

export const GET = route(async () => {
  const student = await requireStudent();
  await connectDB();
  const data = await computeStudentAttendanceSummary(student.id);
  return ok({
    totalScheduledClasses: data.totalScheduledClasses,
    conductedClasses: data.conductedClasses,
    presentClasses: data.presentClasses,
    absentClasses: data.absentClasses,
    lateClasses: data.lateClasses,
    leaveClasses: data.leaveClasses,
    attendancePercentage: data.attendancePercentage,
    minimumThreshold: data.minimumThreshold,
    belowThreshold: data.belowThreshold,
    calculationPolicy: data.calculationPolicy,
  });
});
