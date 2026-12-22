import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { AttendanceAuditLog } from "@/models/AttendanceAuditLog";
import { User } from "@/models/User";
import { computeStudentAttendanceSummary } from "@/services/attendance";

export const GET = route(async (_req, ctx: { params: Promise<{ studentId: string }> }) => {
  await requireAdmin();
  const { studentId } = await ctx.params;
  assertObjectId(studentId, "Student");
  await connectDB();

  const student = await User.findOne({ _id: studentId, role: "student" })
    .select("fullName email phone studentCode status createdAt")
    .lean();
  if (!student) throw Errors.notFound("Student");

  const [summary, auditLogs] = await Promise.all([
    computeStudentAttendanceSummary(studentId),
    AttendanceAuditLog.find({ studentId })
      .populate("changedBy", "fullName role")
      .sort({ changedAt: -1 })
      .limit(30)
      .lean(),
  ]);

  return ok({
    student: {
      ...serialize<Record<string, unknown>>(student),
      studentCode: formatStudentCode({
        _id: String(student._id),
        studentCode: student.studentCode,
        createdAt: student.createdAt,
      }),
    },
    ...summary,
    auditLogs: serialize(auditLogs),
  });
});
