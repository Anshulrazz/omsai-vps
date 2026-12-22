import { StudentPortal } from "@/components/dashboard/student-portal";
import { requireStudentPage } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import { BatchNotification } from "@/models/BatchNotification";
import { CourseApplication } from "@/models/CourseApplication";
import { Enquiry } from "@/models/Enquiry";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";
import { computeStudentAttendanceSummary } from "@/services/attendance";
import { listCourses } from "@/services/content";
import type {
  ApplicationDTO,
  BatchAssignmentDTO,
  BatchHistoryDTO,
  BatchNotificationDTO,
  EnquiryDTO,
  NotificationDTO,
} from "@/types";

export default async function StudentDashboardPage(props: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requireStudentPage();
  const { tab } = await props.searchParams;
  await connectDB();

  const [
    profileDoc,
    applications,
    batchAssignments,
    batchHistory,
    batchNotifications,
    attendanceSummary,
    enquiries,
    notifications,
    courses,
  ] = await Promise.all([
    User.findById(session.id)
      .select("fullName email phone studentCode interestedCourse emailVerified createdAt")
      .populate("interestedCourse", "title code slug")
      .lean(),
    CourseApplication.find({ studentId: session.id })
      .populate("courseId", "title slug code durationOptions")
      .sort({ appliedAt: -1 })
      .lean(),
    BatchAssignment.find({
      studentId: session.id,
      assignmentStatus: { $in: ["active", "suspended"] },
    })
      .populate({
        path: "batchId",
        populate: [
          { path: "courseId", select: "title code slug" },
          { path: "facultyId", select: "name designation slug" },
        ],
      })
      .populate("courseId", "title code slug")
      .sort({ assignedAt: -1 })
      .lean(),
    BatchAssignmentHistory.find({ studentId: session.id })
      .populate("courseId", "title code")
      .populate("previousBatchId", "batchName batchCode")
      .populate("newBatchId", "batchName batchCode")
      .sort({ changedAt: -1 })
      .limit(30)
      .lean(),
    BatchNotification.find({ studentId: session.id }).sort({ createdAt: -1 }).limit(30).lean(),
    computeStudentAttendanceSummary(session.id),
    Enquiry.find({
      $or: [{ userId: session.id }, { email: session.email }, { phone: session.phone }],
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    Notification.find({ userId: session.id }).sort({ createdAt: -1 }).limit(30).lean(),
    listCourses(),
  ]);

  const studentCode = profileDoc
    ? formatStudentCode({
        _id: String(profileDoc._id),
        studentCode: profileDoc.studentCode,
        createdAt: profileDoc.createdAt,
      })
    : "";

  const approvedApps = applications.filter((a) => a.applicationStatus === "approved");
  const approvedCourseIds = new Set(
    approvedApps
      .map((a) =>
        a.courseId && typeof a.courseId === "object" && "_id" in a.courseId
          ? String((a.courseId as { _id: unknown })._id)
          : String(a.courseId),
      )
      .filter(Boolean),
  );
  const hasApprovedAdmission = approvedCourseIds.size > 0;
  const visibleApplications = hasApprovedAdmission ? approvedApps : applications;
  const visibleCourses = hasApprovedAdmission
    ? courses.filter((c) => approvedCourseIds.has(c._id))
    : courses;
  const visibleBatchAssignments = hasApprovedAdmission
    ? batchAssignments.filter((b) => approvedCourseIds.has(String(b.courseId && typeof b.courseId === "object" && "_id" in b.courseId ? (b.courseId as { _id: unknown })._id : b.courseId)))
    : batchAssignments;
  const visibleBatchHistory = hasApprovedAdmission
    ? batchHistory.filter((h) => approvedCourseIds.has(String(h.courseId && typeof h.courseId === "object" && "_id" in h.courseId ? (h.courseId as { _id: unknown })._id : h.courseId)))
    : batchHistory;

  const validTab =
    tab === "batch" ||
    tab === "attendance" ||
    tab === "materials" ||
    tab === "exams" ||
    tab === "enquiries" ||
    tab === "notifications" ||
    tab === "profile"
      ? tab
      : "overview";

  return (
    <StudentPortal
      initialTab={validTab}
      initialProfile={serialize(profileDoc)}
      studentCode={studentCode}
      initialApplications={serialize<ApplicationDTO[]>(visibleApplications)}
      initialBatchAssignments={serialize<BatchAssignmentDTO[]>(visibleBatchAssignments)}
      initialBatchHistory={serialize<BatchHistoryDTO[]>(visibleBatchHistory)}
      initialBatchNotifications={serialize<BatchNotificationDTO[]>(batchNotifications)}
      initialAttendance={attendanceSummary}
      initialEnquiries={serialize<EnquiryDTO[]>(enquiries)}
      initialNotifications={serialize<NotificationDTO[]>(notifications)}
      courses={visibleCourses}
    />
  );
}
