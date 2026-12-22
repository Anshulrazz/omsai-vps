import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { deleteStoredMaterialFile, parseExternalVideoUrl } from "@/lib/material-storage";
import { updateMaterialSchema } from "@/lib/validations/materials";
import { StudyMaterial } from "@/models/StudyMaterial";
import {
  attachBatchAndStatsToMaterials,
  buildMaterialViewerUrls,
  notifyBatchStudentsOfMaterial,
  removeMaterialCompletely,
  resolveTargetBatchIds,
  syncMaterialBatchLinks,
} from "@/services/materials";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  const doc = await StudyMaterial.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();
  if (!doc) throw Errors.notFound("Study material");

  const [item] = await attachBatchAndStatsToMaterials([doc]);
  const urls = buildMaterialViewerUrls(item!, admin.id, true);
  return ok({ material: item, ...urls });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  const body = await parseBody(req, updateMaterialSchema);
  await connectDB();

  const existing = await StudyMaterial.findById(id);
  if (!existing) throw Errors.notFound("Study material");

  if (body.externalVideoUrl) {
    const parsed = parseExternalVideoUrl(body.externalVideoUrl);
    if (!parsed.valid) {
      throw Errors.badRequest("Please provide a valid HTTPS YouTube, Vimeo, or Google Drive video URL.");
    }
  }

  const replacingFile = Boolean(body.storageKey && body.storageKey !== existing.storageKey);
  if (replacingFile && existing.storageKey && existing.storageProvider !== "external") {
    await deleteStoredMaterialFile(existing.storageProvider, existing.storageKey);
  }

  const targetCourseId = body.courseId ?? String(existing.courseId);
  let updatedBatchIds: string[] | null = null;
  if (body.batchIds !== undefined || body.assignAllCourseBatches) {
    updatedBatchIds = await resolveTargetBatchIds({
      courseId: targetCourseId,
      batchIds: body.batchIds ?? [],
      assignAllCourseBatches: body.assignAllCourseBatches,
    });
  }

  const wasPublished = existing.status === "published";
  if (body.title !== undefined) existing.title = body.title;
  if (body.description !== undefined) existing.description = body.description;
  if (body.additionalInstructions !== undefined) existing.additionalInstructions = body.additionalInstructions;
  if (body.contentType !== undefined) existing.contentType = body.contentType;
  if (body.category !== undefined) existing.category = body.category;
  if (body.courseId !== undefined) existing.set("courseId", body.courseId);
  if (body.subjectId !== undefined) existing.set("subjectId", body.subjectId || null);
  if (body.chapter !== undefined) existing.chapter = body.chapter;
  if (body.fileName !== undefined) existing.fileName = body.fileName;
  if (body.originalFileName !== undefined) existing.originalFileName = body.originalFileName;
  if (body.mimeType !== undefined) existing.mimeType = body.mimeType;
  if (body.fileSize !== undefined) existing.fileSize = body.fileSize;
  if (body.storageProvider !== undefined) existing.storageProvider = body.storageProvider;
  if (body.storageKey !== undefined) existing.storageKey = body.storageKey;
  if (body.fileUrl !== undefined) existing.fileUrl = body.fileUrl;
  if (body.thumbnailUrl !== undefined) existing.thumbnailUrl = body.thumbnailUrl;
  if (body.externalVideoUrl !== undefined) existing.externalVideoUrl = body.externalVideoUrl;
  if (body.allowDownload !== undefined) existing.allowDownload = body.allowDownload;
  if (body.visibility !== undefined) existing.visibility = body.visibility;
  if (body.publicationDate !== undefined) {
    const dt = new Date(body.publicationDate);
    if (!Number.isNaN(dt.getTime())) existing.publicationDate = dt;
  }
  if (body.status !== undefined) existing.status = body.status;

  existing.versionHistory.push({
    editedBy: admin.id,
    action: replacingFile ? "file_replaced" : "updated",
    note: body.editNote || (replacingFile ? "File replaced by admin" : "Metadata updated"),
    at: new Date(),
  });

  await existing.save();

  if (updatedBatchIds) {
    await syncMaterialBatchLinks(id, updatedBatchIds, admin.id);
  }

  if (existing.status === "published" && (!wasPublished || replacingFile)) {
    const { StudyMaterialBatch } = await import("@/models/StudyMaterialBatch");
    const links = await StudyMaterialBatch.find({ materialId: existing._id }).select("batchId").lean();
    await notifyBatchStudentsOfMaterial({
      batchIds: links.map((l) => String(l.batchId)),
      title: existing.title,
      contentType: existing.contentType,
      isUpdate: wasPublished,
    });
  }

  await logAdminAction(
    admin,
    "UPDATE_STUDY_MATERIAL",
    "StudyMaterial",
    id,
    `${existing.title}${replacingFile ? " (file replaced)" : ""}`,
    getClientIp(req),
  );

  const hydrated = await StudyMaterial.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();
  const [item] = await attachBatchAndStatsToMaterials([hydrated]);
  return ok(item, { message: "Study material updated." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  await removeMaterialCompletely(id);
  await logAdminAction(admin, "DELETE_STUDY_MATERIAL", "StudyMaterial", id, "Deleted study material", getClientIp(req));
  return ok({ deleted: true }, { message: "Study material deleted." });
});
