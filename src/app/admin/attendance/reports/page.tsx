import { AdminAttendanceReports } from "@/components/dashboard/attendance/admin-attendance-reports";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AdminAttendanceReportsPage() {
  const { courses, batches, faculty } = await getBatchAdminBootstrap();
  return <AdminAttendanceReports courses={courses} batches={batches} faculty={faculty} />;
}
