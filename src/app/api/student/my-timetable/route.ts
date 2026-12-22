import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { DAYS_OF_WEEK, formatTimeRange } from "@/lib/batch-time";
import { BatchAssignment } from "@/models/BatchAssignment";

export const GET = route(async () => {
  const session = await requireStudent();
  await connectDB();

  const activeAssignments = await BatchAssignment.find({
    studentId: session.id,
    assignmentStatus: "active",
  })
    .populate({
      path: "batchId",
      populate: [
        { path: "courseId", select: "title code slug" },
        { path: "facultyId", select: "name designation slug" },
      ],
    })
    .populate("courseId", "title code slug")
    .lean();

  const schedule = DAYS_OF_WEEK.map((day) => {
    const slots = activeAssignments
      .filter((a) => {
        const b = a.batchId as unknown as { status?: string; daysOfWeek?: string[] } | null;
        return b && b.status === "active" && b.daysOfWeek?.includes(day);
      })
      .map((a) => {
        const b = a.batchId as unknown as {
          _id: unknown;
          batchName: string;
          batchCode: string;
          startTime: string;
          endTime: string;
          classroom: string;
          facultyId: { name: string } | null;
        };
        const c = a.courseId as unknown as { _id: unknown; title: string; code: string } | null;
        return {
          assignmentId: String(a._id),
          batchId: String(b._id),
          batchName: b.batchName,
          batchCode: b.batchCode,
          courseTitle: c?.title ?? "Course",
          courseCode: c?.code ?? "",
          startTime: b.startTime,
          endTime: b.endTime,
          timeRange: formatTimeRange(b.startTime, b.endTime),
          classroom: b.classroom,
          facultyName: b.facultyId?.name ?? "Not Assigned",
        };
      })
      .sort((x, y) => x.startTime.localeCompare(y.startTime));

    return { day, slots };
  });

  return ok({ timezone: "Asia/Kolkata", schedule });
});
