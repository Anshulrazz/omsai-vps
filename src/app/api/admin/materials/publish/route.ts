import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { publishMaterialSchema } from "@/lib/validations/materials";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { notifyBatchStudentsOfMaterial, removeMaterialCompletely } from "@/services/materials";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, publishMaterialSchema);
  await connectDB();

  if (body.action === "delete") {
    for (const mid of body.materialIds) {
      await removeMaterialCompletely(mid).catch(() => {});
    }
    await logAdminAction(
      admin,
      "BULK_DELETE_MATERIALS",
      "StudyMaterial",
      body.materialIds.join(","),
      `Deleted ${body.materialIds.length} materials`,
      getClientIp(req),
    );
    return ok({ processed: body.materialIds.length }, { message: `${body.materialIds.length} item(s) deleted.` });
  }

  const nextStatus =
    body.action === "publish"
      ? "published"
      : body.action === "unpublish"
        ? "draft"
        : body.action === "schedule"
          ? "scheduled"
          : "archived";

  const updateFields: Record<string, unknown> = { status: nextStatus };
  if (body.action === "schedule" && body.publicationDate) {
    const dt = new Date(body.publicationDate);
    if (!Number.isNaN(dt.getTime())) updateFields.publicationDate = dt;
  }
  if (body.action === "publish" && !body.publicationDate) {
    updateFields.publicationDate = new Date();
  }

  await StudyMaterial.updateMany({ _id: { $in: body.materialIds } }, { $set: updateFields });

  if (body.action === "publish" && body.notifyStudents) {
    const mats = await StudyMaterial.find({ _id: { $in: body.materialIds } }).select("title contentType").lean();
    for (const m of mats) {
      const links = await StudyMaterialBatch.find({ materialId: m._id }).select("batchId").lean();
      await notifyBatchStudentsOfMaterial({
        batchIds: links.map((l) => String(l.batchId)),
        title: m.title,
        contentType: m.contentType,
      });
    }
  }

  await logAdminAction(
    admin,
    `BULK_${body.action.toUpperCase()}_MATERIALS`,
    "StudyMaterial",
    body.materialIds.join(","),
    `${body.action} applied to ${body.materialIds.length} item(s)`,
    getClientIp(req),
  );

  return ok({ processed: body.materialIds.length, status: nextStatus }, { message: "Materials updated." });
});
