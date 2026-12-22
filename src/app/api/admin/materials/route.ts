import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { parseExternalVideoUrl } from "@/lib/material-storage";
import { createMaterialSchema } from "@/lib/validations/materials";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import {
  attachBatchAndStatsToMaterials,
  buildUniqueMaterialSlug,
  notifyBatchStudentsOfMaterial,
  resolveTargetBatchIds,
  syncMaterialBatchLinks,
} from "@/services/materials";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const courseId = sp.get("courseId") ?? "";
  const batchId = sp.get("batchId") ?? "";
  const subjectId = sp.get("subjectId") ?? "";
  const contentType = sp.get("contentType") ?? "";
  const status = sp.get("status") ?? "";
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });

  const filter: Record<string, unknown> = {};
  if (courseId) filter.courseId = courseId;
  if (subjectId) filter.subjectId = subjectId;
  if (contentType) filter.contentType = contentType;
  if (status) filter.status = status;
  if (q) {
    filter.$or = [
      { title: { $regex: q, $options: "i" } },
      { chapter: { $regex: q, $options: "i" } },
      { description: { $regex: q, $options: "i" } },
    ];
  }

  if (batchId) {
    const links = await StudyMaterialBatch.find({ batchId }).select("materialId").lean();
    filter._id = { $in: links.map((l) => l.materialId) };
  }

  const [docs, total] = await Promise.all([
    StudyMaterial.find(filter)
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("uploadedBy", "fullName role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StudyMaterial.countDocuments(filter),
  ]);

  const enriched = await attachBatchAndStatsToMaterials(docs);
  return ok(enriched, { meta: pageMeta(page, limit, total) });
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, createMaterialSchema);
  await connectDB();

  if (body.externalVideoUrl) {
    const parsed = parseExternalVideoUrl(body.externalVideoUrl);
    if (!parsed.valid) {
      throw Errors.badRequest("Please provide a valid HTTPS YouTube, Vimeo, or Google Drive video URL.");
    }
  }

  if (!body.storageKey && !body.externalVideoUrl) {
    throw Errors.badRequest("Please upload a study file or enter an external video URL.");
  }

  const targetBatchIds = await resolveTargetBatchIds({
    courseId: body.courseId,
    batchIds: body.batchIds,
    assignAllCourseBatches: body.assignAllCourseBatches,
  });

  const slug = await buildUniqueMaterialSlug(body.title);
  const pubDate = body.publicationDate ? new Date(body.publicationDate) : new Date();
  const parsedVideo = body.externalVideoUrl ? parseExternalVideoUrl(body.externalVideoUrl) : null;

  const created = await StudyMaterial.create({
    title: body.title,
    slug,
    description: body.description,
    additionalInstructions: body.additionalInstructions,
    contentType: body.contentType,
    category: body.category,
    courseId: body.courseId,
    subjectId: body.subjectId || null,
    chapter: body.chapter || "General",
    uploadedBy: admin.id,
    fileName: body.fileName || "",
    originalFileName: body.originalFileName || "",
    mimeType: body.mimeType || "",
    fileSize: body.fileSize || 0,
    storageProvider: body.externalVideoUrl && !body.storageKey ? "external" : body.storageProvider,
    storageKey: body.storageKey || "",
    fileUrl: body.fileUrl || "",
    thumbnailUrl: body.thumbnailUrl || parsedVideo?.thumbnailUrl || "",
    externalVideoUrl: body.externalVideoUrl || "",
    allowDownload: body.allowDownload,
    visibility: body.visibility,
    publicationDate: Number.isNaN(pubDate.getTime()) ? new Date() : pubDate,
    status: body.status,
    versionHistory: [{ editedBy: admin.id, action: "created", note: "Initial upload", at: new Date() }],
  });

  await syncMaterialBatchLinks(String(created._id), targetBatchIds, admin.id);

  if (created.status === "published" && body.notifyStudents && created.publicationDate <= new Date()) {
    await notifyBatchStudentsOfMaterial({
      batchIds: targetBatchIds,
      title: created.title,
      contentType: created.contentType,
    });
  }

  await logAdminAction(
    admin,
    "CREATE_STUDY_MATERIAL",
    "StudyMaterial",
    String(created._id),
    `${created.title} (${created.contentType}) -> ${targetBatchIds.length} batch(es)`,
    getClientIp(req),
  );

  const hydrated = await StudyMaterial.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();

  const [item] = await attachBatchAndStatsToMaterials([hydrated]);
  return ok(item, { status: 201, message: "Study material saved." });
});
