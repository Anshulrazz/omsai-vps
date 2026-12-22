import { BatchTimetableView } from "@/components/dashboard/batches/batch-timetable-view";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function BatchTimetablePage() {
  const { batches, courses, faculty, batchConfig } = await getBatchAdminBootstrap();
  return <BatchTimetableView batches={batches} courses={courses} faculty={faculty} batchConfig={batchConfig} />;
}
