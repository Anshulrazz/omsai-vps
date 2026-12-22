import { CreateBatchForm } from "@/components/dashboard/batches/create-batch-form";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function CreateBatchPage() {
  const { courses, faculty, batchConfig } = await getBatchAdminBootstrap();
  return <CreateBatchForm courses={courses} faculty={faculty} batchConfig={batchConfig} />;
}
