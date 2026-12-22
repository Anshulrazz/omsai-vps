import { AdminAllBatchAttendance } from "@/components/dashboard/attendance/admin-all-batch-attendance";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AdminAllBatchAttendancePage() {
  const { courses, faculty, batches } = await getBatchAdminBootstrap();
  return <AdminAllBatchAttendance courses={courses} faculty={faculty} batches={batches} />;
}
