import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { formatTimeRange, getBatchAvailability } from "@/lib/batch-time";
import { Batch } from "@/models/Batch";
import { enrichBatchDTO, findStudentScheduleConflict } from "@/services/batches";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  const courseId = sp.get("courseId");
  const studentId = sp.get("studentId");
  const excludeAssignmentId = sp.get("excludeAssignmentId") ?? undefined;
  if (courseId) filter.courseId = courseId;

  const docs = await Batch.find(filter)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .sort({ startTime: 1, batchName: 1 })
    .lean();

  const results = await Promise.all(
    docs.map(async (b) => {
      const dto = enrichBatchDTO(b);
      const avail = getBatchAvailability({
        status: b.status,
        capacity: b.capacity,
        assignedCount: b.assignedCount ?? 0,
      });

      let hasConflict = false;
      let conflictReason = "";
      if (studentId) {
        const conflict = await findStudentScheduleConflict(studentId, b, excludeAssignmentId);
        if (conflict) {
          hasConflict = true;
          conflictReason = `Overlaps with ${conflict.batchName} (${formatTimeRange(conflict.startTime, conflict.endTime)})`;
        }
      }

      return {
        ...dto,
        availabilityLabel: avail.label,
        hasConflict,
        conflictReason,
      };
    }),
  );

  return ok(results);
});
