import { connectDB } from "@/lib/db";
import { Errors, assertObjectId, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { enquiryUpdateSchema } from "@/lib/validations";
import { Enquiry } from "@/models/Enquiry";
import type { EnquiryDTO } from "@/types";

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Enquiry");

  const data = await parseBody(req, enquiryUpdateSchema);
  await connectDB();

  const updated = await Enquiry.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
  if (!updated) throw Errors.notFound("Enquiry");

  await logAdminAction(admin, "update", "enquiry", id, `Updated enquiry from ${updated.fullName} (${updated.status})`, getClientIp(req));
  return ok(serialize<EnquiryDTO>(updated), { message: "Enquiry updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Enquiry");

  await connectDB();
  const deleted = await Enquiry.findByIdAndDelete(id).lean();
  if (!deleted) throw Errors.notFound("Enquiry");

  await logAdminAction(admin, "delete", "enquiry", id, `Deleted enquiry from ${deleted.fullName}`, getClientIp(req));
  return ok({ deleted: true }, { message: "Enquiry deleted." });
});
