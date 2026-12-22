import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { todayIST, weekdayIST } from "@/lib/attendance-time";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { AttendanceSession } from "@/models/AttendanceSession";
import { Assignment } from "@/models/Assignment";
import { Batch } from "@/models/Batch";
import { InstituteHoliday } from "@/models/InstituteHoliday";
import { Notification } from "@/models/Notification";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { summarizeSessionRecords } from "@/services/attendance";
import { enrichBatchDTO } from "@/services/batches";

export const GET = route(async () => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const today = todayIST();
  const todayWd = weekdayIST(today);

  const [batches, todayHoliday, notifications] = await Promise.all([
    Batch.find({ facultyId: facultyUser.facultyId })
      .populate("courseId", "title code slug")
      .populate("facultyId", "name designation slug")
      .sort({ startTime: 1, batchName: 1 })
      .lean(),
    InstituteHoliday.findOne({ date: today, isActive: true }).lean(),
    Notification.find({ userId: facultyUser.id }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const batchIds = batches.map((b) => b._id);
  const [todaySessions, matCounts, assignCounts] = batchIds.length
    ? await Promise.all([
        AttendanceSession.find({ batchId: { $in: batchIds }, sessionDate: today }).lean(),
        StudyMaterialBatch.aggregate<{ _id: unknown; count: number }>([
          { $match: { batchId: { $in: batchIds } } },
          { $group: { _id: "$batchId", count: { $sum: 1 } } },
        ]),
        Assignment.aggregate<{ _id: unknown; count: number }>([
          { $match: { batchId: { $in: batchIds } } },
          { $group: { _id: "$batchId", count: { $sum: 1 } } },
        ]),
      ])
    : [[], [], []];

  const matCountMap = new Map(matCounts.map((r) => [String(r._id), r.count]));
  const assignCountMap = new Map(assignCounts.map((r) => [String(r._id), r.count]));

  const sessionByBatch = new Map(todaySessions.map((s) => [String(s.batchId), s]));

  const rows = await Promise.all(
    batches.map(async (b) => {
      const dto = enrichBatchDTO(b);
      const sess = sessionByBatch.get(String(b._id));
      let todayStatus: string = "Off-Day";
      let todaySessionId: string | null = null;
      let todaySummary = null;

      if (sess) {
        todaySessionId = String(sess._id);
        todayStatus =
          sess.sessionStatus === "Submitted"
            ? "Completed"
            : sess.sessionStatus === "Locked"
              ? "Locked"
              : sess.sessionStatus === "Cancelled"
                ? "Cancelled"
                : "Draft";
        todaySummary = await summarizeSessionRecords(todaySessionId);
      } else if (todayHoliday) {
        todayStatus = `Holiday (${todayHoliday.title})`;
      } else if (b.status !== "active") {
        todayStatus = "Inactive";
      } else if (b.daysOfWeek.includes(todayWd)) {
        todayStatus = "Pending";
      }

      return {
        ...dto,
        todayDate: today,
        todayStatus,
        todaySessionId,
        todaySummary,
        materialCount: matCountMap.get(String(b._id)) ?? 0,
        assignmentCount: assignCountMap.get(String(b._id)) ?? 0,
      };
    }),
  );

  return ok({
    batches: rows,
    today,
    holiday: todayHoliday ? serialize(todayHoliday) : null,
    notifications: serialize(notifications),
  });
});
