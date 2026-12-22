import "server-only";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { Course } from "@/models/Course";
import { Faculty } from "@/models/Faculty";
import { enrichBatchDTO } from "@/services/batches";
import { getSettings } from "@/services/settings";
import type { BatchConfigDTO, BatchDTO } from "@/types";

export type CourseRef = { _id: string; title: string; code: string; slug: string };
export type FacultyRef = { _id: string; name: string; designation: string; slug: string };

export async function getBatchAdminBootstrap(): Promise<{
  batches: BatchDTO[];
  courses: CourseRef[];
  faculty: FacultyRef[];
  batchConfig: BatchConfigDTO;
}> {
  await connectDB();
  const [batchDocs, courseDocs, facultyDocs, settings] = await Promise.all([
    Batch.find()
      .populate("courseId", "title code slug")
      .populate("facultyId", "name designation slug")
      .sort({ startTime: 1, batchName: 1 })
      .lean(),
    Course.find().select("title code slug").sort({ order: 1, title: 1 }).lean(),
    Faculty.find().select("name designation slug").sort({ order: 1, name: 1 }).lean(),
    getSettings(),
  ]);

  return {
    batches: batchDocs.map(enrichBatchDTO),
    courses: serialize<CourseRef[]>(courseDocs),
    faculty: serialize<FacultyRef[]>(facultyDocs),
    batchConfig: settings.batchConfig,
  };
}
