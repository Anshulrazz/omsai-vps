import "server-only";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { AdminActivityLog } from "@/models/AdminActivityLog";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { Course } from "@/models/Course";
import { CourseApplication } from "@/models/CourseApplication";
import { Enquiry } from "@/models/Enquiry";
import { Faculty } from "@/models/Faculty";
import { Gallery } from "@/models/Gallery";
import { User } from "@/models/User";

function lastSixMonthKeys() {
  const now = new Date();
  const months: { key: string; label: string; start: Date }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    months.push({ key, label, start: d });
  }
  return months;
}

export async function getAdminDashboardData() {
  await connectDB();
  const months = lastSixMonthKeys();
  const since = months[0]!.start;

  const [
    totalStudents,
    activeStudents,
    totalCourses,
    publishedCourses,
    totalEnquiries,
    pendingEnquiries,
    totalApplications,
    pendingApplications,
    approvedApplications,
    publishedFaculty,
    totalGallery,
    totalBatches,
    activeBatches,
    activeBatchAssignments,
    recentStudents,
    recentEnquiries,
    recentApplications,
    recentActivity,
    studentMonthlyAgg,
    enquiryMonthlyAgg,
    applicationMonthlyAgg,
    statusAgg,
  ] = await Promise.all([
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "student", status: "active" }),
    Course.countDocuments(),
    Course.countDocuments({ isPublished: true }),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ status: "pending" }),
    CourseApplication.countDocuments(),
    CourseApplication.countDocuments({ applicationStatus: { $in: ["pending", "under-review"] } }),
    CourseApplication.countDocuments({ applicationStatus: "approved" }),
    Faculty.countDocuments({ isPublished: true }),
    Gallery.countDocuments(),
    Batch.countDocuments(),
    Batch.countDocuments({ status: "active" }),
    BatchAssignment.countDocuments({ assignmentStatus: "active" }),
    User.find({ role: "student" }).select("fullName email phone status createdAt").sort({ createdAt: -1 }).limit(6).lean(),
    Enquiry.find().select("fullName phone courseInterested status createdAt").sort({ createdAt: -1 }).limit(6).lean(),
    CourseApplication.find()
      .populate("studentId", "fullName phone")
      .populate("courseId", "title code")
      .sort({ appliedAt: -1 })
      .limit(6)
      .lean(),
    AdminActivityLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    User.aggregate([
      { $match: { role: "student", createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
    ]),
    Enquiry.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
    ]),
    CourseApplication.aggregate([
      { $match: { appliedAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$appliedAt" } }, count: { $sum: 1 } } },
    ]),
    CourseApplication.aggregate([{ $group: { _id: "$applicationStatus", count: { $sum: 1 } } }]),
  ]);

  const toMap = (rows: { _id: string; count: number }[]) => new Map(rows.map((r) => [r._id, r.count]));
  const sMap = toMap(studentMonthlyAgg);
  const eMap = toMap(enquiryMonthlyAgg);
  const aMap = toMap(applicationMonthlyAgg);

  const monthlyActivity = months.map((m) => ({
    month: m.label,
    students: sMap.get(m.key) ?? 0,
    enquiries: eMap.get(m.key) ?? 0,
    applications: aMap.get(m.key) ?? 0,
  }));

  const statusMap = toMap(statusAgg);
  const applicationsByStatus = [
    { status: "Pending", count: statusMap.get("pending") ?? 0 },
    { status: "Under Review", count: statusMap.get("under-review") ?? 0 },
    { status: "Approved", count: statusMap.get("approved") ?? 0 },
    { status: "Rejected", count: statusMap.get("rejected") ?? 0 },
    { status: "Cancelled", count: statusMap.get("cancelled") ?? 0 },
  ];

  return serialize<{
    counts: {
      totalStudents: number;
      activeStudents: number;
      totalCourses: number;
      publishedCourses: number;
      totalEnquiries: number;
      pendingEnquiries: number;
      totalApplications: number;
      pendingApplications: number;
      approvedApplications: number;
      publishedFaculty: number;
      totalGallery: number;
      totalBatches: number;
      activeBatches: number;
      activeBatchAssignments: number;
    };
    monthlyActivity: { month: string; students: number; enquiries: number; applications: number }[];
    applicationsByStatus: { status: string; count: number }[];
    recentStudents: { _id: string; fullName: string; email: string; phone: string; status: string; createdAt: string }[];
    recentEnquiries: { _id: string; fullName: string; phone: string; courseInterested: string; status: string; createdAt: string }[];
    recentApplications: {
      _id: string;
      studentId: { fullName: string; phone: string } | null;
      courseId: { title: string; code: string } | null;
      selectedDuration: string;
      applicationStatus: string;
      appliedAt: string;
    }[];
    recentActivity: { _id: string; adminName: string; action: string; entity: string; details: string; createdAt: string }[];
  }>({
    counts: {
      totalStudents,
      activeStudents,
      totalCourses,
      publishedCourses,
      totalEnquiries,
      pendingEnquiries,
      totalApplications,
      pendingApplications,
      approvedApplications,
      publishedFaculty,
      totalGallery,
      totalBatches,
      activeBatches,
      activeBatchAssignments,
    },
    monthlyActivity,
    applicationsByStatus,
    recentStudents,
    recentEnquiries,
    recentApplications,
    recentActivity,
  });
}
