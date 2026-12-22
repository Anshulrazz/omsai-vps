import { AdminTakeAttendance } from "@/components/dashboard/attendance/admin-take-attendance";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AdminTakeAttendancePage(props: {
  searchParams: Promise<{ batchId?: string; date?: string; sessionId?: string }>;
}) {
  const [sp, { batches }] = await Promise.all([props.searchParams, getBatchAdminBootstrap()]);
  return (
    <AdminTakeAttendance
      batches={batches}
      initialBatchId={sp.batchId ?? ""}
      initialDate={sp.date ?? ""}
      initialSessionId={sp.sessionId ?? ""}
    />
  );
}
