import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { Subject } from "@/models/Subject";
import { getStudentEligibleBatchContext } from "@/services/materials";
import type { SubjectDTO } from "@/types";

export const GET = route(async (req) => {
  const student = await requireStudent();
  await connectDB();

  const ctx = await getStudentEligibleBatchContext(student.id);
  const batchId = req.nextUrl.searchParams.get("batchId");
  const targetBatchIds =
    batchId && ctx.eligibleBatchIds.includes(batchId) ? [batchId] : ctx.eligibleBatchIds;

  const links = targetBatchIds.length
    ? await StudyMaterialBatch.find({ batchId: { $in: targetBatchIds } }).select("materialId").lean()
    : [];
  const matIds = links.map((l) => l.materialId);

  const now = new Date();
  const materials = matIds.length
    ? await StudyMaterial.find({
        _id: { $in: matIds },
        status: { $in: ["published", "scheduled"] },
        publicationDate: { $lte: now },
      })
        .select("subjectId chapter")
        .lean()
    : [];

  const countBySubject = new Map<string, { count: number; chapters: Set<string> }>();
  for (const m of materials) {
    if (!m.subjectId) continue;
    const sid = String(m.subjectId);
    const entry = countBySubject.get(sid) ?? { count: 0, chapters: new Set<string>() };
    entry.count += 1;
    if (m.chapter) entry.chapters.add(m.chapter);
    countBySubject.set(sid, entry);
  }

  const subjects = ctx.activeCourseIds.length
    ? await Subject.find({ courseId: { $in: ctx.activeCourseIds }, isActive: true })
        .populate("courseId", "title code slug")
        .sort({ subjectName: 1 })
        .lean()
    : [];

  const rows = serialize<SubjectDTO[]>(subjects).map((s) => {
    const agg = countBySubject.get(s._id);
    return {
      ...s,
      materialCount: agg?.count ?? 0,
      chapterCount: agg?.chapters.size ?? 0,
    };
  });

  return ok(rows);
});
