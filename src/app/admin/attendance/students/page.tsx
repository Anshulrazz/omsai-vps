import { AdminStudentAttendance } from "@/components/dashboard/attendance/admin-student-attendance";
import { getBatchAdminBootstrap } from "@/services/batch-page-data";

export default async function AdminStudentAttendancePage() {
  const { courses, batches } = await getBatchAdminBootstrap();
  return <AdminStudentAttendance courses={courses} batches={batches} />;
}
