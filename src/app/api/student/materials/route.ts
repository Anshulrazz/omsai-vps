import { connectDB } from "@/lib/db";
import { Errors, getPagination, ok, pageMeta, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { ContentBookmark } from "@/models/ContentBookmark";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { Subject } from "@/models/Subject";
import { User } from "@/models/User";
import { getStudentEligibleBatchContext } from "@/services/materials";
import type { StudyMaterialDTO } from "@/types";

export const GET = route(async (req) => {
  const student = await requireStudent();
  await connectDB();

  const ctx = await getStudentEligibleBatchContext(student.id);
  const sp = req.nextUrl.searchParams;
  const batchId = sp.get("batchId") ?? "";
  const subjectId = sp.get("subjectId") ?? "";
  const contentType = sp.get("contentType") ?? "";
  const tab = sp.get("tab") ?? "all"; // all | pdf | videos | docs | presentations | assignments | recent | saved
  const sort = sp.get("sort") ?? "newest"; // newest | oldest | alpha
  const q = (sp.get("q") ?? "").trim();
  const { page, limit, skip } = getPagination(sp, { limit: 24, max: 100 });

  if (batchId && !ctx.eligibleBatchIds.includes(batchId)) {
    throw Errors.forbidden();
  }

  const targetBatchIds = batchId ? [batchId] : ctx.eligibleBatchIds;
  const [batchLinks, bookmarks] = await Promise.all([
    targetBatchIds.length
      ? StudyMaterialBatch.find({ batchId: { $in: targetBatchIds } }).select("materialId").lean()
      : [],
    ContentBookmark.find({ studentId: student.id }).select("materialId").lean(),
  ]);

  const linkedIds = batchLinks.map((l) => l.materialId);
  const bookmarkedIds = bookmarks.map((b) => b.materialId);
  const bookmarkedSet = new Set(bookmarkedIds.map(String));

  const now = new Date();
  const visibilityOr: Record<string, unknown>[] = [{ _id: { $in: linkedIds } }];
  if (!batchId && ctx.activeCourseIds.length) {
    visibilityOr.push({
      courseId: { $in: ctx.activeCourseIds },
      visibility: { $in: ["course_wide", "public_enrolled"] },
    });
  }

  const baseFilter: Record<string, unknown> = {
    $and: [
      {
        $or: [
          { status: "published", publicationDate: { $lte: now } },
          { status: "scheduled", publicationDate: { $lte: now } },
        ],
      },
      { $or: visibilityOr },
    ],
  };

  if (subjectId) baseFilter.subjectId = subjectId;
  if (contentType) baseFilter.contentType = contentType;

  if (tab === "pdf") baseFilter.contentType = "PDF Notes";
  else if (tab === "videos") baseFilter.contentType = { $in: ["Video Lectures", "YouTube Videos"] };
  else if (tab === "docs") baseFilter.contentType = { $in: ["Study Documents", "Word Documents", "Excel Documents"] };
  else if (tab === "presentations") baseFilter.contentType = "PowerPoint Presentations";
  else if (tab === "saved") {
    (baseFilter.$and as Record<string, unknown>[]).push({ _id: { $in: bookmarkedIds } });
  } else if (tab === "recent") {
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    baseFilter.publicationDate = { $gte: fourteenDaysAgo, $lte: now };
  }

  if (q) {
    const [matchingUsers, matchingSubjects] = await Promise.all([
      User.find({ fullName: { $regex: q, $options: "i" }, role: { $in: ["faculty", "admin"] } })
        .select("_id")
        .lean(),
      Subject.find({ subjectName: { $regex: q, $options: "i" } })
        .select("_id")
        .lean(),
    ]);
    (baseFilter.$and as Record<string, unknown>[]).push({
      $or: [
        { title: { $regex: q, $options: "i" } },
        { chapter: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
        ...(matchingUsers.length ? [{ uploadedBy: { $in: matchingUsers.map((u) => u._id) } }] : []),
        ...(matchingSubjects.length ? [{ subjectId: { $in: matchingSubjects.map((s) => s._id) } }] : []),
      ],
    });
  }

  const sortOrder: Record<string, 1 | -1> =
    sort === "oldest" ? { publicationDate: 1 } : sort === "alpha" ? { title: 1 } : { publicationDate: -1 };

  const [docs, total] = await Promise.all([
    StudyMaterial.find(baseFilter)
      .select("-storageKey -fileUrl -versionHistory")
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("uploadedBy", "fullName role")
      .sort(sortOrder)
      .skip(skip)
      .limit(limit)
      .lean(),
    StudyMaterial.countDocuments(baseFilter),
  ]);

  const items = serialize<StudyMaterialDTO[]>(docs).map((m) => ({
    ...m,
    isBookmarked: bookmarkedSet.has(m._id),
  }));

  return ok(
    {
      materials: items,
      activeBatches: serialize(ctx.activeBatches),
      eligibleBatchCount: ctx.eligibleBatchIds.length,
    },
    { meta: pageMeta(page, limit, total) },
  );
});
