import { AdminExamsTable } from "@/components/dashboard/exams/admin-exams-table";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Course } from "@/models/Course";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import type { CourseDTO, ExaminationDTO } from "@/types";

export default async function AdminAllExamsPage() {
  await connectDB();
  const [docs, coursesRaw] = await Promise.all([
    Examination.find()
      .select("-questionSnapshots")
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("batchIds", "batchName batchCode startTime endTime")
      .sort({ createdAt: -1 })
      .lean(),
    Course.find().select("_id title code").sort({ order: 1, title: 1 }).lean(),
  ]);

  const ids = docs.map((d) => d._id);
  const counts = ids.length
    ? await ExaminationAttempt.aggregate<{ _id: unknown; count: number }>([
        { $match: { examinationId: { $in: ids } } },
        { $group: { _id: "$examinationId", count: { $sum: 1 } } },
      ])
    : [];
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  const exams = serialize<ExaminationDTO[]>(docs).map((e) => ({ ...e, attemptCount: map.get(e._id) ?? 0 }));

  return (
    <AdminExamsTable
      mode="admin"
      initialExams={exams}
      courses={serialize<Pick<CourseDTO, "_id" | "title" | "code">[]>(coursesRaw)}
    />
  );
}
