import { AdminExamsTable } from "@/components/dashboard/exams/admin-exams-table";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { getFacultyLcmsPageData } from "@/services/materials";
import type { ExaminationDTO } from "@/types";

export default async function FacultyExamsPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();

  const ref = await getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id);
  const myBatchIds = ref.batches.map((b) => b._id);

  const docs = await Examination.find({
    $or: [{ createdBy: facultyUser.id }, ...(myBatchIds.length ? [{ batchIds: { $in: myBatchIds } }] : [])],
  })
    .select("-questionSnapshots")
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode startTime endTime")
    .sort({ createdAt: -1 })
    .lean();

  const ids = docs.map((d) => d._id);
  const counts = ids.length
    ? await ExaminationAttempt.aggregate<{ _id: unknown; count: number }>([
        { $match: { examinationId: { $in: ids } } },
        { $group: { _id: "$examinationId", count: { $sum: 1 } } },
      ])
    : [];
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  const exams = serialize<ExaminationDTO[]>(docs).map((e) => ({ ...e, attemptCount: map.get(e._id) ?? 0 }));

  return <AdminExamsTable mode="faculty" initialExams={exams} courses={ref.courses} />;
}
