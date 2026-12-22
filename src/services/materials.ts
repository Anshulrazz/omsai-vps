import "server-only";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { Errors } from "@/lib/api";
import { uploadImage } from "@/lib/storage";
import { sendMaterialNotificationEmail } from "@/lib/email";
import {
  assembleUploadChunks,
  createFileAccessToken,
  deleteStoredMaterialFile,
  getDefaultUploadLimits,
  parseExternalVideoUrl,
  saveUploadChunk,
  storeValidatedMaterialBuffer,
} from "@/lib/material-storage";
import { serialize, slugify } from "@/lib/utils";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import { Course } from "@/models/Course";
import { CourseApplication } from "@/models/CourseApplication";
import { MaterialAccessLog } from "@/models/MaterialAccessLog";
import { Notification } from "@/models/Notification";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { Subject } from "@/models/Subject";
import { User } from "@/models/User";
import { enrichBatchDTO } from "@/services/batches";
import { getSettings } from "@/services/settings";
import type { AssignmentDTO, BatchDTO, CourseDTO, LcmsSettingsDTO, StudyMaterialDTO, SubjectDTO } from "@/types";

export async function getLcmsSettings(): Promise<LcmsSettingsDTO> {
  const settings = await getSettings();
  return (
    settings.lcms ?? {
      allowPreviousBatchMaterialsAfterTransfer: false,
      facultyCanDeleteOwnMaterials: true,
      emailNotificationsEnabled: false,
      maxDocSizeMb: 25,
      maxImageSizeMb: 10,
      maxVideoSizeMb: 500,
      categories: [
        "Lecture Notes",
        "Lab Manuals",
        "Reference Guides",
        "Recorded Classes",
        "Practice Sheets",
        "Exam Preparation",
      ],
    }
  );
}

export async function buildUniqueMaterialSlug(title: string): Promise<string> {
  const base = slugify(title) || "study-material";
  const existing = await StudyMaterial.exists({ slug: base });
  if (!existing) return base;
  return `${base}-${randomUUID().slice(0, 6)}`;
}

/**
 * Resolves batch IDs for a study material and enforces faculty batch ownership
 * whenever `facultyId` is supplied.
 */
export async function resolveTargetBatchIds(opts: {
  courseId: string;
  batchIds?: string[];
  assignAllCourseBatches?: boolean;
  facultyId?: string | null;
}): Promise<string[]> {
  const { courseId, batchIds = [], assignAllCourseBatches = false, facultyId } = opts;

  let targetIds: string[] = [];
  if (assignAllCourseBatches) {
    const query: Record<string, unknown> = { courseId, status: "active" };
    if (facultyId) query.facultyId = facultyId;
    const courseBatches = await Batch.find(query).select("_id").lean();
    targetIds = courseBatches.map((b) => String(b._id));
  } else {
    targetIds = Array.from(new Set(batchIds.filter(Boolean)));
  }

  if (targetIds.length === 0) {
    throw Errors.badRequest("Please select at least one batch.");
  }

  const found = await Batch.find({ _id: { $in: targetIds } })
    .select("_id courseId facultyId batchName")
    .lean();

  if (found.length !== targetIds.length) {
    throw Errors.badRequest("One or more selected batches could not be found.");
  }

  for (const b of found) {
    if (String(b.courseId) !== courseId) {
      throw Errors.badRequest(`Batch "${b.batchName}" does not belong to the selected course.`);
    }
    if (facultyId && String(b.facultyId ?? "") !== facultyId) {
      throw Errors.forbidden();
    }
  }

  return targetIds;
}

/**
 * Returns active batch IDs (and optionally previous-batch IDs if admin policy
 * allows retaining access after a batch transfer).
 */
export async function getStudentEligibleBatchContext(studentId: string) {
  const [lcms, activeAssignments, histories, approvedApps] = await Promise.all([
    getLcmsSettings(),
    BatchAssignment.find({ studentId, assignmentStatus: "active" })
      .populate({
        path: "batchId",
        select: "batchName batchCode startTime endTime daysOfWeek classroom status courseId facultyId",
        populate: [
          { path: "courseId", select: "title code slug" },
          { path: "facultyId", select: "name designation" },
        ],
      })
      .lean(),
    BatchAssignmentHistory.find({ studentId }).select("previousBatchId").lean(),
    CourseApplication.find({ studentId, applicationStatus: "approved" }).select("courseId").lean(),
  ]);

  const approvedCourseIds = Array.from(new Set(approvedApps.map((a) => String(a.courseId)).filter(Boolean)));
  const approvedSet = new Set(approvedCourseIds);

  const activeBatchIds: string[] = [];
  const activeCourseIds: string[] = [...approvedCourseIds];
  const activeBatches: unknown[] = [];

  for (const a of activeAssignments) {
    const courseIdStr = a.courseId ? String(a.courseId) : "";
    // If admission is approved, restrict to the admitted course(s) only.
    if (approvedSet.size > 0 && courseIdStr && !approvedSet.has(courseIdStr)) {
      continue;
    }
    if (a.batchId && typeof a.batchId === "object" && "_id" in a.batchId) {
      const b = a.batchId as unknown as { _id: unknown; status?: string; courseId?: { _id: unknown } | unknown };
      if (b.status !== "inactive") {
        activeBatchIds.push(String(b._id));
        activeBatches.push(b);
      }
    }
    if (courseIdStr) activeCourseIds.push(courseIdStr);
  }

  const eligibleBatchSet = new Set(activeBatchIds);
  if (lcms.allowPreviousBatchMaterialsAfterTransfer) {
    for (const h of histories) {
      if (h.previousBatchId) eligibleBatchSet.add(String(h.previousBatchId));
    }
  }

  return {
    lcms,
    activeBatchIds: Array.from(new Set(activeBatchIds)),
    activeCourseIds: Array.from(new Set(activeCourseIds)),
    eligibleBatchIds: Array.from(eligibleBatchSet),
    activeBatches,
  };
}

/**
 * Checks whether a student is authorized to view/download a StudyMaterial.
 */
export async function assertStudentCanAccessMaterial(studentId: string, materialId: string) {
  const material = await StudyMaterial.findById(materialId)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .lean();

  if (!material) throw Errors.notFound("Study material");

  const now = new Date();
  const isLiveStatus =
    material.status === "published" ||
    (material.status === "scheduled" && new Date(material.publicationDate) <= now);

  if (!isLiveStatus || new Date(material.publicationDate) > now) {
    throw Errors.forbidden();
  }

  const ctx = await getStudentEligibleBatchContext(studentId);
  const materialCourseId =
    material.courseId && typeof material.courseId === "object" && "_id" in material.courseId
      ? String((material.courseId as { _id: unknown })._id)
      : String(material.courseId);

  const batchLink = ctx.eligibleBatchIds.length
    ? await StudyMaterialBatch.findOne({
        materialId: material._id,
        batchId: { $in: ctx.eligibleBatchIds },
      }).lean()
    : null;

  const allowedCourseWide =
    (material.visibility === "course_wide" || material.visibility === "public_enrolled") &&
    ctx.activeCourseIds.includes(materialCourseId);

  if (!batchLink && !allowedCourseWide) {
    throw Errors.forbidden();
  }

  return { material, ctx, matchedBatchId: batchLink ? String(batchLink.batchId) : ctx.activeBatchIds[0] ?? null };
}

export async function syncMaterialBatchLinks(
  materialId: string,
  batchIds: string[],
  assignedBy: string,
) {
  const desired = new Set(batchIds);
  const existing = await StudyMaterialBatch.find({ materialId }).lean();
  const existingIds = new Set(existing.map((e) => String(e.batchId)));

  const toRemove = existing.filter((e) => !desired.has(String(e.batchId))).map((e) => e._id);
  if (toRemove.length) {
    await StudyMaterialBatch.deleteMany({ _id: { $in: toRemove } });
  }

  const toInsert = Array.from(desired)
    .filter((bid) => !existingIds.has(bid))
    .map((bid) => ({
      materialId,
      batchId: bid,
      assignedBy,
      assignedAt: new Date(),
    }));

  if (toInsert.length) {
    await StudyMaterialBatch.insertMany(toInsert, { ordered: false });
  }
}

export async function notifyBatchStudentsOfMaterial(opts: {
  batchIds: string[];
  title: string;
  contentType: string;
  isUpdate?: boolean;
}) {
  if (!opts.batchIds.length) return;
  const assignments = await BatchAssignment.find({
    batchId: { $in: opts.batchIds },
    assignmentStatus: "active",
  })
    .select("studentId")
    .lean();

  const studentIds = Array.from(new Set(assignments.map((a) => String(a.studentId))));
  if (!studentIds.length) return;

  const heading = opts.isUpdate
    ? `Study Material Updated: ${opts.title}`
    : `New ${opts.contentType}: ${opts.title}`;
  const message = opts.isUpdate
    ? `Updated learning resource "${opts.title}" (${opts.contentType}) is now available in your Learning Resources.`
    : `New ${opts.contentType.toLowerCase()} "${opts.title}" has been published to your batch Learning Resources.`;

  await Notification.insertMany(
    studentIds.map((studentId) => ({
      userId: studentId,
      title: heading.slice(0, 160),
      message: message.slice(0, 1000),
      type: "info",
      link: "/student/materials",
      read: false,
    })),
  );

  const lcms = await getLcmsSettings();
  if (lcms.emailNotificationsEnabled) {
    const users = await User.find({ _id: { $in: studentIds }, status: "active" })
      .select("email fullName")
      .lean();
    await Promise.allSettled(
      users.map((u) =>
        sendMaterialNotificationEmail(u.email, u.fullName, heading, message, "/student/materials"),
      ),
    );
  }
}

export async function notifyBatchStudentsOfAssignment(opts: {
  batchId: string;
  title: string;
  dueDate: Date;
}) {
  const assignments = await BatchAssignment.find({
    batchId: opts.batchId,
    assignmentStatus: "active",
  })
    .select("studentId")
    .lean();
  const studentIds = Array.from(new Set(assignments.map((a) => String(a.studentId))));
  if (!studentIds.length) return;

  const dueLabel = opts.dueDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const title = `New Assignment: ${opts.title}`.slice(0, 160);
  const message = `Assignment "${opts.title}" has been issued to your batch. Submission due on ${dueLabel}.`.slice(
    0,
    1000,
  );

  await Notification.insertMany(
    studentIds.map((studentId) => ({
      userId: studentId,
      title,
      message,
      type: "warning",
      link: "/student/materials?tab=assignments",
      read: false,
    })),
  );

  const lcms = await getLcmsSettings();
  if (lcms.emailNotificationsEnabled) {
    const users = await User.find({ _id: { $in: studentIds }, status: "active" })
      .select("email fullName")
      .lean();
    await Promise.allSettled(
      users.map((u) =>
        sendMaterialNotificationEmail(
          u.email,
          u.fullName,
          title,
          message,
          "/student/materials?tab=assignments",
        ),
      ),
    );
  }
}

export async function attachBatchAndStatsToMaterials(materialsRaw: unknown[]): Promise<StudyMaterialDTO[]> {
  const docs = serialize<StudyMaterialDTO[]>(materialsRaw);
  if (!docs.length) return [];

  const materialObjectIds = docs.map((d) => new Types.ObjectId(d._id));
  const [batchLinks, logAgg] = await Promise.all([
    StudyMaterialBatch.find({ materialId: { $in: materialObjectIds } })
      .populate("batchId", "batchName batchCode startTime endTime")
      .lean(),
    MaterialAccessLog.aggregate<{
      _id: { materialId: Types.ObjectId; action: string };
      count: number;
    }>([
      { $match: { materialId: { $in: materialObjectIds } } },
      { $group: { _id: { materialId: "$materialId", action: "$action" }, count: { $sum: 1 } } },
    ]),
  ]);

  const batchMap = new Map<string, { _id: string; batchName: string; batchCode: string; startTime?: string; endTime?: string }[]>();
  for (const link of batchLinks) {
    if (!link.batchId || typeof link.batchId !== "object" || !("_id" in link.batchId)) continue;
    const mid = String(link.materialId);
    const b = serialize<{ _id: string; batchName: string; batchCode: string; startTime?: string; endTime?: string }>(
      link.batchId,
    );
    const list = batchMap.get(mid) ?? [];
    list.push(b);
    batchMap.set(mid, list);
  }

  const statMap = new Map<string, { views: number; downloads: number; videoStarts: number; videoCompletions: number }>();
  for (const row of logAgg) {
    const mid = String(row._id.materialId);
    const cur = statMap.get(mid) ?? { views: 0, downloads: 0, videoStarts: 0, videoCompletions: 0 };
    if (row._id.action === "Viewed") cur.views = row.count;
    else if (row._id.action === "Downloaded") cur.downloads = row.count;
    else if (row._id.action === "VideoStarted") cur.videoStarts = row.count;
    else if (row._id.action === "VideoCompleted") cur.videoCompletions = row.count;
    statMap.set(mid, cur);
  }

  return docs.map((m) => ({
    ...m,
    batches: batchMap.get(m._id) ?? [],
    stats: statMap.get(m._id) ?? { views: 0, downloads: 0, videoStarts: 0, videoCompletions: 0 },
  }));
}

export function buildMaterialViewerUrls(
  material: {
    _id: string;
    storageProvider: string;
    storageKey: string;
    externalVideoUrl?: string;
    allowDownload?: boolean;
  },
  userId: string,
  allowDownloadForUser: boolean,
) {
  const hasStoredFile = Boolean(material.storageKey && material.storageProvider !== "external");
  const viewUrl = hasStoredFile
    ? `/api/materials/file/${material._id}?token=${encodeURIComponent(
        createFileAccessToken({
          kind: "material",
          id: material._id,
          fileKey: material.storageKey,
          userId,
          disposition: "inline",
        }),
      )}`
    : null;

  const downloadUrl =
    hasStoredFile && allowDownloadForUser
      ? `/api/materials/file/${material._id}?token=${encodeURIComponent(
          createFileAccessToken({
            kind: "material",
            id: material._id,
            fileKey: material.storageKey,
            userId,
            disposition: "attachment",
          }),
        )}`
      : null;

  const parsedExternal = material.externalVideoUrl ? parseExternalVideoUrl(material.externalVideoUrl) : null;

  return {
    viewUrl,
    downloadUrl,
    embedVideoUrl: parsedExternal?.valid ? parsedExternal.embedUrl : null,
    externalProvider: parsedExternal?.provider ?? null,
    autoThumbnailUrl: parsedExternal?.thumbnailUrl ?? null,
  };
}

export async function removeMaterialCompletely(materialId: string) {
  const mat = await StudyMaterial.findById(materialId);
  if (!mat) throw Errors.notFound("Study material");

  if (mat.storageKey && mat.storageProvider !== "external") {
    await deleteStoredMaterialFile(mat.storageProvider, mat.storageKey);
  }
  await Promise.all([
    StudyMaterialBatch.deleteMany({ materialId: mat._id }),
    MaterialAccessLog.deleteMany({ materialId: mat._id }),
    import("@/models/ContentBookmark").then(({ ContentBookmark }) =>
      ContentBookmark.deleteMany({ materialId: mat._id }),
    ),
    mat.deleteOne(),
  ]);
}

export async function getAdminMaterialsAnalytics() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalMaterials,
    totalPdfs,
    totalVideos,
    totalAssignmentsCount,
    uploadedThisMonth,
    mostViewedAgg,
    mostDownloadedAgg,
    batchDistAgg,
    facultyAgg,
  ] = await Promise.all([
    StudyMaterial.countDocuments(),
    StudyMaterial.countDocuments({ contentType: "PDF Notes" }),
    StudyMaterial.countDocuments({ contentType: { $in: ["Video Lectures", "YouTube Videos"] } }),
    Assignment.countDocuments(),
    StudyMaterial.countDocuments({ createdAt: { $gte: monthStart } }),
    MaterialAccessLog.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { action: { $in: ["Viewed", "VideoStarted"] } } },
      { $group: { _id: "$materialId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    MaterialAccessLog.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { action: "Downloaded" } },
      { $group: { _id: "$materialId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    StudyMaterialBatch.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $group: { _id: "$batchId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 12 },
    ]),
    StudyMaterial.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $group: { _id: "$uploadedBy", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const topMatIds = Array.from(
    new Set([...mostViewedAgg.map((m) => String(m._id)), ...mostDownloadedAgg.map((m) => String(m._id))]),
  );
  const topMats = topMatIds.length
    ? await StudyMaterial.find({ _id: { $in: topMatIds } })
        .select("title contentType courseId")
        .populate("courseId", "code title")
        .lean()
    : [];
  const matMap = new Map(topMats.map((m) => [String(m._id), m]));

  const batchIds = batchDistAgg.map((b) => b._id);
  const batchDocs = batchIds.length ? await Batch.find({ _id: { $in: batchIds } }).select("batchName batchCode").lean() : [];
  const batchDocMap = new Map(batchDocs.map((b) => [String(b._id), b]));

  const userIds = facultyAgg.map((f) => f._id);
  const users = userIds.length ? await User.find({ _id: { $in: userIds } }).select("fullName role").lean() : [];
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  return serialize<{
    counts: {
      totalMaterials: number;
      totalPdfs: number;
      totalVideos: number;
      totalAssignments: number;
      uploadedThisMonth: number;
    };
    mostViewed: { _id: string; title: string; contentType: string; courseCode: string; count: number }[];
    mostDownloaded: { _id: string; title: string; contentType: string; courseCode: string; count: number }[];
    batchDistribution: { batch: string; batchName: string; count: number }[];
    facultyUploads: { name: string; role: string; count: number }[];
  }>({
    counts: {
      totalMaterials,
      totalPdfs,
      totalVideos,
      totalAssignments: totalAssignmentsCount,
      uploadedThisMonth,
    },
    mostViewed: mostViewedAgg.map((r) => {
      const m = matMap.get(String(r._id));
      const c = m?.courseId as unknown as { code?: string } | null;
      return {
        _id: String(r._id),
        title: m?.title ?? "Material",
        contentType: m?.contentType ?? "Resource",
        courseCode: c?.code ?? "",
        count: r.count,
      };
    }),
    mostDownloaded: mostDownloadedAgg.map((r) => {
      const m = matMap.get(String(r._id));
      const c = m?.courseId as unknown as { code?: string } | null;
      return {
        _id: String(r._id),
        title: m?.title ?? "Material",
        contentType: m?.contentType ?? "Resource",
        courseCode: c?.code ?? "",
        count: r.count,
      };
    }),
    batchDistribution: batchDistAgg.map((r) => {
      const b = batchDocMap.get(String(r._id));
      return {
        batch: b?.batchCode ?? "Batch",
        batchName: b?.batchName ?? "Batch",
        count: r.count,
      };
    }),
    facultyUploads: facultyAgg.map((r) => {
      const u = userMap.get(String(r._id));
      return {
        name: u?.fullName ?? "User",
        role: u?.role ?? "faculty",
        count: r.count,
      };
    }),
  });
}

/**
 * Shared multipart/chunked upload processor for Admin and Faculty upload routes.
 */
export async function handleMaterialFormUpload(req: Request, defaultFolder: "materials" | "assignments" = "materials") {
  const form = await req.formData();
  const lcms = await getLcmsSettings();
  const limits = getDefaultUploadLimits(lcms);
  const kind = String(form.get("kind") || "file");
  const folderRaw = String(form.get("folder") || defaultFolder);
  const folder: "materials" | "assignments" = folderRaw === "assignments" ? "assignments" : "materials";

  // Thumbnail upload (public safe image)
  if (kind === "thumbnail") {
    const thumb = form.get("file");
    if (!(thumb instanceof File)) throw Errors.badRequest("Please choose an image thumbnail.");
    const res = await uploadImage(thumb, "courses");
    return {
      mode: "thumbnail" as const,
      thumbnailUrl: res.url,
      publicId: res.publicId,
    };
  }

  // Chunked upload finalize
  const action = String(form.get("action") || "single");
  if (action === "chunk") {
    const chunk = form.get("chunk");
    const uploadId = String(form.get("uploadId") || "");
    const chunkIndex = Number.parseInt(String(form.get("chunkIndex") ?? "-1"), 10);
    if (!(chunk instanceof File)) throw Errors.badRequest("Missing chunk binary.");
    const buf = Buffer.from(await chunk.arrayBuffer());
    await saveUploadChunk(uploadId, chunkIndex, buf);
    return { mode: "chunk" as const, uploadId, chunkIndex };
  }

  if (action === "finalize") {
    const uploadId = String(form.get("uploadId") || "");
    const totalChunks = Number.parseInt(String(form.get("totalChunks") ?? "0"), 10);
    const originalFileName = String(form.get("originalFileName") || "material.bin");
    const stored = await assembleUploadChunks(uploadId, totalChunks, originalFileName, folder, limits);
    return { mode: "file" as const, ...stored };
  }

  // Standard single multipart file upload
  const file = form.get("file");
  if (!(file instanceof File)) throw Errors.badRequest("Please attach a file to upload.");
  const buf = Buffer.from(await file.arrayBuffer());
  const stored = await storeValidatedMaterialBuffer(buf, file.name, folder, limits);
  return { mode: "file" as const, ...stored };
}

export async function getAdminLcmsPageData(opts?: { includeMaterials?: boolean; includeAssignments?: boolean }) {
  const [coursesRaw, batchesRaw, subjectsRaw, lcms] = await Promise.all([
    Course.find().select("_id title code").sort({ order: 1, title: 1 }).lean(),
    Batch.find().populate("courseId", "title code slug").populate("facultyId", "name designation slug").sort({ startTime: 1 }).lean(),
    Subject.find().populate("courseId", "title code slug").sort({ subjectName: 1 }).lean(),
    getLcmsSettings(),
  ]);

  let materials: StudyMaterialDTO[] = [];
  if (opts?.includeMaterials) {
    const matsRaw = await StudyMaterial.find()
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("uploadedBy", "fullName role")
      .sort({ createdAt: -1 })
      .lean();
    materials = await attachBatchAndStatsToMaterials(matsRaw);
  }

  let assignments: AssignmentDTO[] = [];
  if (opts?.includeAssignments) {
    const docs = await Assignment.find()
      .populate("courseId", "title code slug")
      .populate("batchId", "batchName batchCode startTime endTime")
      .populate("subjectId", "subjectName subjectCode")
      .populate("issuedBy", "fullName role")
      .sort({ createdAt: -1 })
      .lean();
    const ids = docs.map((d) => d._id);
    const counts = ids.length
      ? await AssignmentSubmission.aggregate<{ _id: unknown; count: number }>([
          { $match: { assignmentId: { $in: ids } } },
          { $group: { _id: "$assignmentId", count: { $sum: 1 } } },
        ])
      : [];
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    assignments = serialize<AssignmentDTO[]>(docs).map((a) => ({ ...a, submissionCount: map.get(a._id) ?? 0 }));
  }

  return {
    courses: serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(coursesRaw),
    batches: batchesRaw.map(enrichBatchDTO) as BatchDTO[],
    subjects: serialize<SubjectDTO[]>(subjectsRaw),
    lcms,
    materials,
    assignments,
  };
}

export async function getFacultyLcmsPageData(facultyId: string | null | undefined, userId: string) {
  const batchesRaw = facultyId
    ? await Batch.find({ facultyId })
        .populate("courseId", "title code slug")
        .populate("facultyId", "name designation slug")
        .sort({ startTime: 1, batchName: 1 })
        .lean()
    : [];
  const batches = batchesRaw.map(enrichBatchDTO) as BatchDTO[];
  const courseIds = Array.from(
    new Set(
      batchesRaw
        .map((b) => (b.courseId && typeof b.courseId === "object" && "_id" in b.courseId ? String((b.courseId as { _id: unknown })._id) : String(b.courseId ?? "")))
        .filter(Boolean),
    ),
  );
  const myBatchIds = batchesRaw.map((b) => b._id);

  const [coursesRaw, subjectsRaw, lcms, links] = await Promise.all([
    courseIds.length ? Course.find({ _id: { $in: courseIds } }).select("_id title code").sort({ title: 1 }).lean() : [],
    courseIds.length ? Subject.find({ courseId: { $in: courseIds }, isActive: true }).populate("courseId", "title code slug").sort({ subjectName: 1 }).lean() : [],
    getLcmsSettings(),
    myBatchIds.length ? StudyMaterialBatch.find({ batchId: { $in: myBatchIds } }).select("materialId").lean() : [],
  ]);

  const linkedIds = links.map((l) => l.materialId);
  const matsRaw = await StudyMaterial.find({
    $or: [{ uploadedBy: userId }, ...(linkedIds.length ? [{ _id: { $in: linkedIds } }] : [])],
  })
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("uploadedBy", "fullName role")
    .sort({ createdAt: -1 })
    .lean();

  const materials = await attachBatchAndStatsToMaterials(matsRaw);

  const assignDocs = myBatchIds.length
    ? await Assignment.find({ batchId: { $in: myBatchIds } })
        .populate("courseId", "title code slug")
        .populate("batchId", "batchName batchCode startTime endTime")
        .populate("subjectId", "subjectName subjectCode")
        .populate("issuedBy", "fullName role")
        .sort({ createdAt: -1 })
        .lean()
    : [];
  const aIds = assignDocs.map((d) => d._id);
  const counts = aIds.length
    ? await AssignmentSubmission.aggregate<{ _id: unknown; count: number }>([
        { $match: { assignmentId: { $in: aIds } } },
        { $group: { _id: "$assignmentId", count: { $sum: 1 } } },
      ])
    : [];
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const assignments = serialize<AssignmentDTO[]>(assignDocs).map((a) => ({
    ...a,
    submissionCount: countMap.get(a._id) ?? 0,
  }));

  return {
    courses: serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(coursesRaw),
    batches,
    subjects: serialize<SubjectDTO[]>(subjectsRaw),
    lcms,
    materials,
    assignments,
  };
}
