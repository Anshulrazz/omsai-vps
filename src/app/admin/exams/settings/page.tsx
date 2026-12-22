import { AdminExamSettings } from "@/components/dashboard/exams/admin-exam-settings";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Faculty } from "@/models/Faculty";
import { getExamSettings } from "@/services/exams";

export default async function AdminExamSettingsPage() {
  await connectDB();
  const [examSettings, facultyDocs] = await Promise.all([
    getExamSettings(),
    Faculty.find({ userId: { $ne: null } })
      .select("_id name designation examPermissions")
      .sort({ name: 1 })
      .lean(),
  ]);

  const faculty = serialize<
    {
      _id: string;
      name: string;
      designation: string;
      examPermissions: { canCreateQuestions: boolean; canCreateTests: boolean; canScheduleTests: boolean };
    }[]
  >(
    facultyDocs.map((f) => ({
      _id: String(f._id),
      name: f.name,
      designation: f.designation,
      examPermissions: {
        canCreateQuestions: f.examPermissions?.canCreateQuestions ?? true,
        canCreateTests: f.examPermissions?.canCreateTests ?? true,
        canScheduleTests: f.examPermissions?.canScheduleTests ?? true,
      },
    })),
  );

  return <AdminExamSettings initialSettings={examSettings} initialFaculty={faculty} />;
}
