import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { BatchAssignment } from "@/models/BatchAssignment";
import { BatchAssignmentHistory } from "@/models/BatchAssignmentHistory";
import { User } from "@/models/User";
import type { BatchAssignmentDTO, BatchHistoryDTO } from "@/types";

export const GET = route(async () => {
  const session = await requireStudent();
  await connectDB();

  const [studentDoc, assignments, history] = await Promise.all([
    User.findById(session.id).select("fullName email phone studentCode createdAt").lean(),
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
  ]);

  return ok({
    student: studentDoc
      ? {
          _id: String(studentDoc._id),
          fullName: studentDoc.fullName,
          email: studentDoc.email,
          phone: studentDoc.phone,
          studentCode: formatStudentCode({
            _id: String(studentDoc._id),
            studentCode: studentDoc.studentCode,
            createdAt: studentDoc.createdAt,
          }),
        }
      : null,
    assignments: serialize<BatchAssignmentDTO[]>(assignments),
    history: serialize<BatchHistoryDTO[]>(history),
  });
});
