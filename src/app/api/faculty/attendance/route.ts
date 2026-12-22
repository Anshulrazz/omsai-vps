import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { createAttendanceSessionSchema } from "@/lib/validations/attendance";
import { AttendanceSession } from "@/models/AttendanceSession";
import { Batch } from "@/models/Batch";
import {
  getEligibleRosterForSession,
  saveOrSubmitSessionRecords,
  summarizeSessionRecords,
  validateSessionRules,
} from "@/services/attendance";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const batches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const batchIds = batches.map((b) => b._id);

  const filter: Record<string, unknown> = { batchId: { $in: batchIds } };
  const batchId = sp.get("batchId");
  if (batchId) {
    assertObjectId(batchId, "Batch");
    if (!batchIds.some((id) => String(id) === batchId)) throw Errors.forbidden();
    filter.batchId = batchId;
  }

  const from = sp.get("from");
  const to = sp.get("to");
  if (from || to) {
    filter.sessionDate = {
      ...(from ? { $gte: from } : {}),
      ...(to ? { $lte: to } : {}),
    };
  }
  const status = sp.get("status");
  if (status) filter.sessionStatus = status;

  const sessions = await AttendanceSession.find(filter)
    .populate("batchId", "batchName batchCode classroom startTime endTime daysOfWeek")
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .sort({ sessionDate: -1, startTime: 1 })
    .limit(100)
    .lean();

  const enriched = await Promise.all(
    sessions.map(async (s) => ({
      ...serialize<Record<string, unknown>>(s),
      summary: await summarizeSessionRecords(String(s._id)),
    })),
  );

  return ok(enriched);
});

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  const data = await parseBody(req, createAttendanceSessionSchema);
  await connectDB();

  const batch = await Batch.findById(data.batchId)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .lean();
  if (!batch) throw Errors.notFound("Batch");

  await validateSessionRules({
    batch,
    sessionDate: data.sessionDate,
    actor: facultyUser,
  });

  // Check if a session already exists for this batch + date + startTime
  let session = await AttendanceSession.findOne({
    batchId: batch._id,
    sessionDate: data.sessionDate,
    startTime: batch.startTime,
  });

  if (session && data.submitImmediately && (session.sessionStatus === "Submitted" || session.sessionStatus === "Locked")) {
    throw Errors.conflict("Attendance has already been finalized for this batch, date, and class session.");
  }

  if (!session) {
    const rawCourseId =
      typeof batch.courseId === "object" && batch.courseId
        ? (batch.courseId as unknown as { _id: unknown })._id
        : batch.courseId;
    session = await AttendanceSession.create({
      batchId: batch._id,
      courseId: String(rawCourseId),
      facultyId: facultyUser.facultyId,
      sessionDate: data.sessionDate,
      startTime: batch.startTime,
      endTime: batch.endTime,
      sessionStatus: "Draft",
      remarks: data.remarks ?? "",
    });
  }

  if (data.records?.length) {
    const saved = await saveOrSubmitSessionRecords({
      sessionId: String(session._id),
      entries: data.records,
      actor: facultyUser,
      submit: Boolean(data.submitImmediately),
      remarks: data.remarks,
    });
    const roster = await getEligibleRosterForSession(String(batch._id), data.sessionDate, String(session._id));
    return ok({ ...saved, roster }, { status: 201, message: data.submitImmediately ? "Attendance submitted!" : "Draft saved." });
  }

  const roster = await getEligibleRosterForSession(String(batch._id), data.sessionDate, String(session._id));
  const summary = await summarizeSessionRecords(String(session._id));
  const populated = await AttendanceSession.findById(session._id)
    .populate("batchId", "batchName batchCode classroom startTime endTime daysOfWeek")
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation")
    .lean();

  return ok({
    session: serialize(populated),
    roster,
    summary,
  });
});
