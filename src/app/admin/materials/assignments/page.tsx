import { AssignmentManager } from "@/components/dashboard/materials/assignment-manager";
import { connectDB } from "@/lib/db";
import { getAdminLcmsPageData } from "@/services/materials";

export default async function AdminAssignmentsPage() {
  await connectDB();
  const data = await getAdminLcmsPageData({ includeAssignments: true });
  return (
    <AssignmentManager
      mode="admin"
      initialAssignments={data.assignments}
      courses={data.courses}
      batches={data.batches}
      subjects={data.subjects}
    />
  );
}
