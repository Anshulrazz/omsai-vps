import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { formatTimeRange } from "@/lib/batch-time";
import { escapeRegex } from "@/lib/utils";
import { batchCreateSchema, generateDefaultBatchesSchema } from "@/lib/validations/batch";
import { Batch } from "@/models/Batch";
import { Course } from "@/models/Course";
import { Faculty } from "@/models/Faculty";
import { enrichBatchDTO } from "@/services/batches";
import { getSettings } from "@/services/settings";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};

  const courseId = sp.get("courseId");
  if (courseId) filter.courseId = courseId;

  const facultyId = sp.get("facultyId");
  if (facultyId) filter.facultyId = facultyId;

  const status = sp.get("status");
  if (status === "active" || status === "inactive") filter.status = status;

  const classroom = sp.get("classroom")?.trim();
  if (classroom) filter.classroom = new RegExp(escapeRegex(classroom), "i");

  const startTime = sp.get("startTime")?.trim();
  if (startTime) filter.startTime = startTime;

  const day = sp.get("day")?.trim();
  if (day) filter.daysOfWeek = day;

  const q = sp.get("q")?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
    filter.$or = [{ batchName: rx }, { batchCode: rx }, { classroom: rx }];
  }

  const docs = await Batch.find(filter)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .sort({ startTime: 1, batchName: 1 })
    .lean();

  return ok(docs.map(enrichBatchDTO));
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  let raw: Record<string, unknown>;
  try {
    raw = (await req.json()) as Record<string, unknown>;
  } catch {
    throw Errors.badRequest("Invalid JSON body.");
  }

  await connectDB();

  // Mode 1: Generate default hourly batches (Batch 1 – Batch 10) from SiteSettings
  if (raw?.mode === "generate-defaults") {
    const data = generateDefaultBatchesSchema.parse(raw);
    const course = await Course.findById(data.courseId).select("title code").lean();
    if (!course) throw Errors.notFound("Course");

    if (data.facultyId) {
      const facExists = await Faculty.exists({ _id: data.facultyId });
      if (!facExists) throw Errors.notFound("Faculty member");
    }

    const settings = await getSettings();
    const slots = settings.batchConfig.defaultSlots;
    const prefix = data.namePrefix || course.code;

    const created: unknown[] = [];
    const skipped: string[] = [];

    for (let i = 0; i < slots.length; i += 1) {
      const slot = slots[i]!;
      const slotNum = i + 1;
      const batchCode = `${course.code.toUpperCase().replace(/[^A-Z0-9]/g, "")}-B${slotNum}`;
      const batchName = `${prefix} ${slot.label} (${formatTimeRange(slot.startTime, slot.endTime)})`;

      const exists = await Batch.exists({ batchCode });
      if (exists) {
        skipped.push(batchCode);
        continue;
      }

      const doc = await Batch.create({
        batchName,
        batchCode,
        courseId: data.courseId,
        startTime: slot.startTime,
        endTime: slot.endTime,
        facultyId: data.facultyId || null,
        classroom: data.classroom,
        capacity: data.capacity,
        assignedCount: 0,
        daysOfWeek: data.daysOfWeek,
        status: "active",
      });
      const populated = await Batch.findById(doc._id)
        .populate("courseId", "title code slug")
        .populate("facultyId", "name designation slug")
        .lean();
      created.push(enrichBatchDTO(populated));
    }

    await logAdminAction(
      admin,
      "generate-defaults",
      "batch",
      String(data.courseId),
      `Generated ${created.length} hourly batches for ${course.code} (skipped ${skipped.length})`,
      getClientIp(req),
    );

    return ok(
      { created, skipped },
      {
        status: 201,
        message: `Created ${created.length} batch(es)${skipped.length ? `, skipped ${skipped.length} existing` : ""}.`,
      },
    );
  }

  // Mode 2: Create single / custom batch
  const data = batchCreateSchema.parse(raw);

  const courseExists = await Course.exists({ _id: data.courseId });
  if (!courseExists) throw Errors.notFound("Course");

  if (data.facultyId) {
    const facExists = await Faculty.exists({ _id: data.facultyId });
    if (!facExists) throw Errors.notFound("Faculty member");
  }

  const codeConflict = await Batch.exists({ batchCode: data.batchCode });
  if (codeConflict) {
    throw Errors.conflict("A batch with this batch code already exists.", { batchCode: "Batch code already in use" });
  }

  const created = await Batch.create({
    ...data,
    facultyId: data.facultyId || null,
    assignedCount: 0,
  });

  await logAdminAction(
    admin,
    "create",
    "batch",
    String(created._id),
    `Created batch ${created.batchCode} (${created.batchName})`,
    getClientIp(req),
  );

  const populated = await Batch.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("facultyId", "name designation slug")
    .lean();

  return ok(enrichBatchDTO(populated), { status: 201, message: "Batch created successfully." });
});
