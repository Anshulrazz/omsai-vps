import { connectDB } from "@/lib/db";
import { Errors, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { parseExternalVideoUrl } from "@/lib/material-storage";
import { createMaterialSchema } from "@/lib/validations/materials";
import { Batch } from "@/models/Batch";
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
  const facultyUser = await requireFaculty();
  await connectDB();

  const myBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("_id").lean();
  const myBatchIds = myBatches.map((b) => String(b._id));

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const batchId = sp.get("batchId") ?? "";
  const subjectId = sp.get("subjectId") ?? "";
  const contentType = sp.get("contentType") ?? "";
  const mineOnly = sp.get("mine") === "1";
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 100 });

  if (batchId && !myBatchIds.includes(batchId)) {
    throw Errors.forbidden();
  }

  const targetBatchIds = batchId ? [batchId] : myBatchIds;
  const links = targetBatchIds.length
    ? await StudyMaterialBatch.find({ batchId: { $in: targetBatchIds } }).select("materialId").lean()
    : [];
  const linkedMaterialIds = links.map((l) => l.materialId);

  const filter: Record<string, unknown> = mineOnly
    ? { uploadedBy: facultyUser.id }
    : {
        $or: [{ uploadedBy: facultyUser.id }, { _id: { $in: linkedMaterialIds } }],
      };

  if (batchId) {
    filter._id = { $in: linkedMaterialIds };
    delete filter.$or;
  }
  if (subjectId) filter.subjectId = subjectId;
  if (contentType) filter.contentType = contentType;
  if (q) {
    filter.$and = [
      {
        $or: [
          { title: { $regex: q, $options: "i" } },
          { chapter: { $regex: q, $options: "i" } },
          { description: { $regex: q, $options: "i" } },
        ],
      },
    ];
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
  const facultyUser = await requireFaculty();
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
    facultyId: facultyUser.facultyId,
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
    uploadedBy: facultyUser.id,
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
    versionHistory: [{ editedBy: facultyUser.id, action: "created", note: "Uploaded by faculty", at: new Date() }],
  });

  await syncMaterialBatchLinks(String(created._id), targetBatchIds, facultyUser.id);

  if (created.status === "published" && body.notifyStudents && created.publicationDate <= new Date()) {
    await notifyBatchStudentsOfMaterial({
      batchIds: targetBatchIds,
      title: created.title,
      contentType: created.contentType,
    });
  }

  const hydrated = await StudyMaterial.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();
  const [item] = await attachBatchAndStatsToMaterials([hydrated]);
  return ok(item, { status: 201, message: "Study material published to selected batch(es)." });
});
