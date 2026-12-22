import { connectDB } from "@/lib/db";
import { assertObjectId, ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { ContentBookmark } from "@/models/ContentBookmark";
import { MaterialAccessLog } from "@/models/MaterialAccessLog";
import { assertStudentCanAccessMaterial, buildMaterialViewerUrls } from "@/services/materials";
import type { StudyMaterialDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  const { material, matchedBatchId } = await assertStudentCanAccessMaterial(student.id, id);

  const [isBookmarked, lastWatch] = await Promise.all([
    ContentBookmark.exists({ studentId: student.id, materialId: id }),
    MaterialAccessLog.findOne({
      studentId: student.id,
      materialId: id,
      action: { $in: ["VideoStarted", "VideoCompleted"] },
    })
      .sort({ accessedAt: -1 })
      .select("watchProgressSeconds durationSeconds action")
      .lean(),
  ]);

  const urls = buildMaterialViewerUrls(
    {
      _id: String(material._id),
      storageProvider: material.storageProvider,
      storageKey: material.storageKey,
      externalVideoUrl: material.externalVideoUrl,
      allowDownload: material.allowDownload,
    },
    student.id,
    Boolean(material.allowDownload),
  );

  // Strip private storage keys/URLs before returning to student client
  const dto = serialize<StudyMaterialDTO>({
    ...material,
    storageKey: "",
    fileUrl: "",
    isBookmarked: Boolean(isBookmarked),
  });

  return ok({
    material: dto,
    matchedBatchId,
    viewUrl: urls.viewUrl,
    downloadUrl: urls.downloadUrl,
    embedVideoUrl: urls.embedVideoUrl,
    externalProvider: urls.externalProvider,
    lastWatchSeconds: lastWatch?.action === "VideoCompleted" ? 0 : (lastWatch?.watchProgressSeconds ?? 0),
  });
});
