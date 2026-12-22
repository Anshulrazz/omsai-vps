import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getPagination, isValidObjectId, ok, pageMeta, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { formatISTDate, formatStudentCode, formatTimeRange } from "@/lib/batch-time";
import { escapeRegex, serialize } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { BatchAssignment, BATCH_ASSIGNMENT_STATUSES } from "@/models/BatchAssignment";
import { User } from "@/models/User";
import type { BatchAssignmentDTO } from "@/types";

function csvCell(v: unknown) {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format");
  const filter: Record<string, unknown> = {};

  const status = sp.get("status");
  if (status && (BATCH_ASSIGNMENT_STATUSES as readonly string[]).includes(status)) {
    filter.assignmentStatus = status;
  }

  const courseId = sp.get("courseId");
  if (courseId && isValidObjectId(courseId)) filter.courseId = courseId;

  const batchId = sp.get("batchId");
  if (batchId && isValidObjectId(batchId)) filter.batchId = batchId;

  const facultyId = sp.get("facultyId");
  if (facultyId && isValidObjectId(facultyId)) {
    const facBatches = await Batch.find({ facultyId }).select("_id").lean();
    filter.batchId = { $in: facBatches.map((b) => b._id) };
  }

  const q = sp.get("q")?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
    const studentQuery: Record<string, unknown>[] = [{ fullName: rx }, { phone: rx }, { email: rx }, { studentCode: rx }];
    if (isValidObjectId(q)) studentQuery.push({ _id: q });

    const [students, batches] = await Promise.all([
      User.find({ role: "student", $or: studentQuery }).select("_id").lean(),
      Batch.find({ $or: [{ batchName: rx }, { batchCode: rx }] }).select("_id").lean(),
    ]);

    filter.$or = [
      { studentId: { $in: students.map((s) => s._id) } },
      { batchId: { $in: batches.map((b) => b._id) } },
    ];
  }

  const sortKey = sp.get("sort") || "newest";
  const allDocs = await BatchAssignment.find(filter)
    .populate("studentId", "fullName email phone studentCode createdAt")
    .populate({
      path: "batchId",
      populate: [
        { path: "courseId", select: "title code slug" },
        { path: "facultyId", select: "name designation slug" },
      ],
    })
    .populate("courseId", "title code slug")
    .populate("assignedBy", "fullName")
    .sort({ assignedAt: -1 })
    .lean();

  let items = serialize<BatchAssignmentDTO[]>(allDocs);

  if (sortKey === "joining") {
    items = [...items].sort((a, b) => new Date(b.joiningDate).getTime() - new Date(a.joiningDate).getTime());
  } else if (sortKey === "name") {
    items = [...items].sort((a, b) => {
      const nA = typeof a.studentId === "object" && a.studentId ? a.studentId.fullName : "";
      const nB = typeof b.studentId === "object" && b.studentId ? b.studentId.fullName : "";
      return nA.localeCompare(nB);
    });
  } else if (sortKey === "timing") {
    items = [...items].sort((a, b) => {
      const tA = typeof a.batchId === "object" && a.batchId ? a.batchId.startTime : "";
      const tB = typeof b.batchId === "object" && b.batchId ? b.batchId.startTime : "";
      return tA.localeCompare(tB);
    });
  }

  if (format === "csv") {
    const header = [
      "Student ID",
      "Student Name",
      "Mobile Number",
      "Email",
      "Enrolled Course",
      "Assigned Batch",
      "Batch Code",
      "Timing",
      "Faculty",
      "Classroom",
      "Joining Date",
      "Status",
      "Admin Remarks",
    ];
    const rows = items.map((row) => {
      const stu = typeof row.studentId === "object" && row.studentId ? row.studentId : null;
      const cr = typeof row.courseId === "object" && row.courseId ? row.courseId : null;
      const bt = typeof row.batchId === "object" && row.batchId ? row.batchId : null;
      const fac = bt && typeof bt.facultyId === "object" && bt.facultyId ? bt.facultyId.name : "Not Assigned";
      return [
        stu ? formatStudentCode(stu) : "",
        stu?.fullName ?? "",
        stu?.phone ?? "",
        stu?.email ?? "",
        cr ? `${cr.title} (${cr.code})` : "",
        bt?.batchName ?? "",
        bt?.batchCode ?? "",
        bt ? formatTimeRange(bt.startTime, bt.endTime) : "",
        fac,
        bt?.classroom ?? "",
        formatISTDate(row.joiningDate),
        row.assignmentStatus,
        row.adminRemarks ?? "",
      ]
        .map(csvCell)
        .join(",");
    });
    const csv = [header.map(csvCell).join(","), ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="student-batch-records.csv"',
      },
    });
  }

  const { page, limit, skip } = getPagination(sp, { limit: 25, max: 200 });
  const total = items.length;
  const paged = items.slice(skip, skip + limit);

  return ok(paged, { meta: pageMeta(page, limit, total) });
});
