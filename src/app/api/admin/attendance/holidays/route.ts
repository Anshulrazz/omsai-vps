import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { holidaySchema } from "@/lib/validations/attendance";
import { InstituteHoliday } from "@/models/InstituteHoliday";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const docs = await InstituteHoliday.find().sort({ date: -1 }).lean();
  return ok(serialize(docs));
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, holidaySchema);
  await connectDB();

  const conflict = await InstituteHoliday.exists({ date: data.date });
  if (conflict) {
    throw Errors.conflict("A holiday is already configured for this date.", { date: "Holiday already exists" });
  }

  const created = await InstituteHoliday.create({
    ...data,
    createdBy: admin.id,
  });

  await logAdminAction(admin, "create", "holiday", String(created._id), `Added holiday "${created.title}" on ${created.date}`, getClientIp(req));
  return ok(serialize(created.toObject()), { status: 201, message: "Holiday saved." });
});

export const PATCH = route(async (req) => {
  const admin = await requireAdmin();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  assertObjectId(id, "Holiday");

  const data = await parseBody(req, holidaySchema.partial());
  await connectDB();

  const updated = await InstituteHoliday.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
  if (!updated) throw Errors.notFound("Holiday");

  await logAdminAction(admin, "update", "holiday", id, `Updated holiday "${updated.title}"`, getClientIp(req));
  return ok(serialize(updated), { message: "Holiday updated." });
});

export const DELETE = route(async (req) => {
  const admin = await requireAdmin();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  assertObjectId(id, "Holiday");

  await connectDB();
  const deleted = await InstituteHoliday.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Holiday");

  await logAdminAction(admin, "delete", "holiday", id, `Removed holiday "${deleted.title}" (${deleted.date})`, getClientIp(req));
  return ok({ deleted: true }, { message: "Holiday deleted." });
});
