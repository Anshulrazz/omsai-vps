import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { BatchAssignment } from "@/models/BatchAssignment";
import { CourseApplication } from "@/models/CourseApplication";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { canStudentViewResult } from "@/services/exams";

export const GET = route(async () => {
  const student = await requireStudent();
  await connectDB();

  const [assignments, approvedApps] = await Promise.all([
    BatchAssignment.find({ studentId: student.id, assignmentStatus: "active" }).select("batchId").lean(),
    CourseApplication.find({ studentId: student.id, applicationStatus: "approved" }).select("courseId").lean(),
  ]);
  const activeBatchIds = assignments.map((a) => a.batchId);
  const approvedCourseIds = approvedApps.map((a) => a.courseId);

  const examFilter: Record<string, unknown> = {
    status: { $in: ["scheduled", "published", "active", "paused", "completed"] },
    $or: [{ batchIds: { $in: activeBatchIds } }, { individualStudentIds: student.id }],
  };
  if (approvedCourseIds.length > 0) {
    examFilter.courseId = { $in: approvedCourseIds };
  }

  const exams = await Examination.find(examFilter)
    .select("-questionSnapshots -questionReferences")
    .populate("courseId", "title code")
    .populate("subjectId", "subjectName subjectCode")
    .populate("batchIds", "batchName batchCode")
    .sort({ startDateTime: 1 })
    .lean();

  const examIds = exams.map((e) => e._id);
  const [attempts, results] = examIds.length
    ? await Promise.all([
        ExaminationAttempt.find({ studentId: student.id, examinationId: { $in: examIds } })
          .sort({ attemptNumber: -1 })
          .lean(),
        ExaminationResult.find({ studentId: student.id, examinationId: { $in: examIds } })
          .sort({ createdAt: -1 })
          .lean(),
      ])
    : [[], []];

  const now = new Date();
  const items = exams.map((ex) => {
    const exId = String(ex._id);
    const exAttempts = attempts.filter((a) => String(a.examinationId) === exId);
    const inProgress = exAttempts.find((a) => a.attemptStatus === "in_progress" && now <= new Date(a.expiresAt));
    const latestResult = results.find((r) => String(r.examinationId) === exId) ?? null;

    const start = new Date(ex.startDateTime);
    const end = new Date(ex.endDateTime);
    const usedAttempts = exAttempts.length;
    const remainingAttempts = Math.max(0, ex.maxAttempts - usedAttempts);

    let studentStatus: "upcoming" | "available" | "in_progress" | "completed" | "expired" = "available";
    if (inProgress) {
      studentStatus = "in_progress";
    } else if (now < start && ex.status !== "active") {
      studentStatus = "upcoming";
    } else if (ex.status === "completed" || now > end) {
      studentStatus = usedAttempts > 0 ? "completed" : "expired";
    } else if (remainingAttempts <= 0) {
      studentStatus = "completed";
    } else if (["scheduled", "published", "active"].includes(ex.status)) {
      studentStatus = "available";
    } else if (ex.status === "paused") {
      studentStatus = "upcoming";
    }

    const resultVisible = canStudentViewResult(ex, latestResult);
    const canStart =
      ["scheduled", "published", "active"].includes(ex.status) &&
      (ex.status === "active" || now >= start) &&
      now <= end &&
      remainingAttempts > 0;

    return {
      ...serialize<Record<string, unknown>>(ex),
      usedAttempts,
      attemptsUsed: usedAttempts,
      remainingAttempts,
      studentStatus,
      studentState: studentStatus,
      canStart,
      inProgressAttemptId: inProgress ? String(inProgress._id) : null,
      resultVisible,
      latestResult: resultVisible && latestResult ? serialize(latestResult) : null,
      latestScore:
        resultVisible && latestResult
          ? {
              marksObtained: latestResult.marksObtained,
              totalMarks: latestResult.totalMarks,
              percentage: latestResult.percentage,
              resultStatus: latestResult.resultStatus,
            }
          : null,
    };
  });

  return ok({ exams: items });
});
