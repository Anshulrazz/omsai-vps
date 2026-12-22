import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { deleteStoredMaterialFile, parseExternalVideoUrl } from "@/lib/material-storage";
import { updateMaterialSchema } from "@/lib/validations/materials";
import { Batch } from "@/models/Batch";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import {
  attachBatchAndStatsToMaterials,
  buildMaterialViewerUrls,
  getLcmsSettings,
  notifyBatchStudentsOfMaterial,
  removeMaterialCompletely,
  resolveTargetBatchIds,
  syncMaterialBatchLinks,
} from "@/services/materials";

async function assertFacultyMaterialAccess(facultyUserId: string, facultyId: string | null | undefined, materialId: string) {
  const mat = await StudyMaterial.findById(materialId);
  if (!mat) throw Errors.notFound("Study material");

  const isOwner = String(mat.uploadedBy) === facultyUserId;
  const facultyBatches = await Batch.find({ facultyId }).select("_id").lean();
  const fBatchIds = facultyBatches.map((b) => b._id);
  const linkedToFacultyBatch = fBatchIds.length
    ? await StudyMaterialBatch.exists({ materialId: mat._id, batchId: { $in: fBatchIds } })
    : null;

  if (!isOwner && !linkedToFacultyBatch) {
    throw Errors.forbidden();
  }
  return mat;
}

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  await assertFacultyMaterialAccess(facultyUser.id, facultyUser.facultyId, id);
  const doc = await StudyMaterial.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();

  const [item] = await attachBatchAndStatsToMaterials([doc]);
  const urls = buildMaterialViewerUrls(item!, facultyUser.id, true);
  return ok({ material: item, ...urls });
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  const body = await parseBody(req, updateMaterialSchema);
  await connectDB();

  const existing = await assertFacultyMaterialAccess(facultyUser.id, facultyUser.facultyId, id);
  if (String(existing.uploadedBy) !== facultyUser.id) {
    throw Errors.forbidden();
  }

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
      facultyId: facultyUser.facultyId,
    });
  }

  const wasPublished = existing.status === "published";
  if (body.title !== undefined) existing.title = body.title;
  if (body.description !== undefined) existing.description = body.description;
  if (body.additionalInstructions !== undefined) existing.additionalInstructions = body.additionalInstructions;
  if (body.contentType !== undefined) existing.contentType = body.contentType;
  if (body.category !== undefined) existing.category = body.category;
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
    editedBy: facultyUser.id,
    action: replacingFile ? "file_replaced" : "updated",
    note: body.editNote || "Updated by faculty",
    at: new Date(),
  });

  await existing.save();

  if (updatedBatchIds) {
    await syncMaterialBatchLinks(id, updatedBatchIds, facultyUser.id);
  }

  if (existing.status === "published" && (!wasPublished || replacingFile)) {
    const links = await StudyMaterialBatch.find({ materialId: existing._id }).select("batchId").lean();
    await notifyBatchStudentsOfMaterial({
      batchIds: links.map((l) => String(l.batchId)),
      title: existing.title,
      contentType: existing.contentType,
      isUpdate: wasPublished,
    });
  }

  const hydrated = await StudyMaterial.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();
  const [item] = await attachBatchAndStatsToMaterials([hydrated]);
  return ok(item, { message: "Study material updated." });
});

export const DELETE = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const facultyUser = await requireFaculty();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  const existing = await StudyMaterial.findById(id).lean();
  if (!existing) throw Errors.notFound("Study material");
  if (String(existing.uploadedBy) !== facultyUser.id) {
    throw Errors.forbidden();
  }
  const lcms = await getLcmsSettings();
  if (!lcms.facultyCanDeleteOwnMaterials) {
    throw Errors.badRequest("Deleting materials is restricted by institute policy. Please unpublish instead or contact Admin.");
  }

  await removeMaterialCompletely(id);
  return ok({ deleted: true }, { message: "Study material deleted." });
});
