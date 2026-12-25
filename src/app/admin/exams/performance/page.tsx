import { ExamPerformanceAnalytics } from "@/components/dashboard/exams/exam-performance-analytics";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { getAdminExamDashboardData } from "@/services/exam-analytics";

export default async function AdminExamPerformancePage() {
  await connectDB();
  const [dashboard, studentsRaw] = await Promise.all([
    getAdminExamDashboardData(),
    User.find({ role: "student", status: "active" })
      .select("_id fullName phone studentCode createdAt")
      .sort({ fullName: 1 })
      .limit(300)
      .lean(),
  ]);

  const students = studentsRaw.map((s) => ({
    _id: String(s._id),
    fullName: s.fullName,
    phone: s.phone ?? "",
    studentCode: formatStudentCode({ _id: String(s._id), studentCode: s.studentCode, createdAt: s.createdAt }),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Student &amp; Batch Performance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitor batch pass rates, average scores, strong topics, and individual student exam histories.
        </p>
      </div>
      <ExamPerformanceAnalytics batchPerformance={dashboard.batchPerformance} students={students} />
    </div>
  );
}
