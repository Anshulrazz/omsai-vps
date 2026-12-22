import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { accessLogSchema } from "@/lib/validations/materials";
import { MaterialAccessLog } from "@/models/MaterialAccessLog";
import { assertStudentCanAccessMaterial } from "@/services/materials";

export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  const body = await parseBody(req, accessLogSchema);
  await connectDB();

  const { material, matchedBatchId } = await assertStudentCanAccessMaterial(student.id, id);
  if (body.action === "Downloaded" && !material.allowDownload) {
    throw Errors.forbidden();
  }

  const created = await MaterialAccessLog.create({
    materialId: material._id,
    studentId: student.id,
    batchId: body.batchId || matchedBatchId || null,
    action: body.action,
    watchProgressSeconds: body.watchProgressSeconds ?? 0,
    durationSeconds: body.durationSeconds ?? 0,
    accessedAt: new Date(),
  });

  return ok({ logged: true, id: String(created._id) }, { status: 201 });
});
