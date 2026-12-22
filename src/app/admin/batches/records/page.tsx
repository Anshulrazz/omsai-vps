import { StudentBatchDirectory } from "@/components/dashboard/batches/student-batch-directory";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function StudentBatchRecordsPage(props: { searchParams: Promise<{ batchId?: string }> }) {
  const [{ batchId }, { batches, courses, faculty }] = await Promise.all([
    props.searchParams,
    getBatchAdminBootstrap(),
  ]);
  return (
    <StudentBatchDirectory
      courses={courses}
      batches={batches}
      faculty={faculty}
      initialBatchId={batchId ?? ""}
    />
  );
}
