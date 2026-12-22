import { AdminBatchesManager } from "@/components/dashboard/batches/admin-batches-manager";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AdminBatchesPage() {
  const { batches, courses, faculty, batchConfig } = await getBatchAdminBootstrap();
  return (
    <AdminBatchesManager
      initialBatches={batches}
      courses={courses}
      faculty={faculty}
      initialConfig={batchConfig}
    />
  );
}
