import { AssignStudentsManager } from "@/components/dashboard/batches/assign-students-manager";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AssignStudentsPage(props: { searchParams: Promise<{ batchId?: string }> }) {
  const [{ batchId }, { batches, courses }] = await Promise.all([props.searchParams, getBatchAdminBootstrap()]);
  return <AssignStudentsManager courses={courses} batches={batches} initialBatchId={batchId ?? ""} />;
}
