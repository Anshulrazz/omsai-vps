import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { batchAssignmentMaterialSchema } from "@/lib/validations/materials";
import { StudyMaterial } from "@/models/StudyMaterial";
import { notifyBatchStudentsOfMaterial, resolveTargetBatchIds, syncMaterialBatchLinks } from "@/services/materials";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, batchAssignmentMaterialSchema);
  await connectDB();

  const material = await StudyMaterial.findById(body.materialId).lean();
  if (!material) throw Errors.notFound("Study material");

  const targetBatchIds = await resolveTargetBatchIds({
    courseId: String(material.courseId),
    batchIds: body.batchIds,
    assignAllCourseBatches: body.assignAllCourseBatches,
  });

  await syncMaterialBatchLinks(body.materialId, targetBatchIds, admin.id);

  if (body.notifyStudents && material.status === "published") {
    await notifyBatchStudentsOfMaterial({
      batchIds: targetBatchIds,
      title: material.title,
      contentType: material.contentType,
    });
  }

  await logAdminAction(
    admin,
    "UPDATE_MATERIAL_BATCHES",
    "StudyMaterial",
    body.materialId,
    `Assigned ${material.title} to ${targetBatchIds.length} batch(es)`,
    getClientIp(req),
  );

  return ok({ materialId: body.materialId, batchIds: targetBatchIds }, { message: "Batch associations updated." });
});

export const PUT = POST;
