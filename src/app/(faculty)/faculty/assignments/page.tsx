import { AssignmentManager } from "@/components/dashboard/materials/assignment-manager";
import { requireFacultyPage } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { getFacultyLcmsPageData } from "@/services/materials";

export default async function FacultyAssignmentsPage() {
  const facultyUser = await requireFacultyPage();
  await connectDB();
  const data = await getFacultyLcmsPageData(facultyUser.facultyId, facultyUser.id);
  return (
    <AssignmentManager
      mode="faculty"
      initialAssignments={data.assignments}
      courses={data.courses}
      batches={data.batches}
      subjects={data.subjects}
    />
  );
}
