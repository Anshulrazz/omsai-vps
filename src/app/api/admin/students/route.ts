import { connectDB } from "@/lib/db";
import { getPagination, isValidObjectId, ok, pageMeta, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { formatStudentCode } from "@/lib/batch-time";
import { escapeRegex, serialize } from "@/lib/utils";
import { CourseApplication } from "@/models/CourseApplication";
import { User } from "@/models/User";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = getPagination(sp, { limit: 20, max: 200 });
  const filter: Record<string, unknown> = { role: "student" };

  const status = sp.get("status");
  if (status === "active" || status === "inactive") filter.status = status;

  const q = sp.get("q")?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
    const orClauses: Record<string, unknown>[] = [{ fullName: rx }, { email: rx }, { phone: rx }, { studentCode: rx }];
    if (isValidObjectId(q)) orClauses.push({ _id: q });
    filter.$or = orClauses;
  }

  const [students, total] = await Promise.all([
    User.find(filter)
      .select("fullName email phone studentCode interestedCourse status emailVerified lastLoginAt createdAt")
      .populate("interestedCourse", "title code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const ids = students.map((s) => s._id);
  const includeApps = sp.get("includeApplications") === "true";

  const [appCounts, eligibleApps] = await Promise.all([
    ids.length
      ? CourseApplication.aggregate([
          { $match: { studentId: { $in: ids } } },
          { $group: { _id: "$studentId", total: { $sum: 1 }, approved: { $sum: { $cond: [{ $eq: ["$applicationStatus", "approved"] }, 1, 0] } } } },
        ])
      : [],
    includeApps && ids.length
      ? CourseApplication.find({
          studentId: { $in: ids },
          applicationStatus: { $in: ["pending", "under-review", "approved"] },
        })
          .populate("courseId", "title code slug")
          .lean()
      : [],
  ]);

  const countMap = new Map(appCounts.map((a) => [String(a._id), a]));
  const appsByStudent = new Map<string, unknown[]>();
  for (const app of eligibleApps) {
    const key = String(app.studentId);
    const list = appsByStudent.get(key) ?? [];
    list.push(app);
    appsByStudent.set(key, list);
  }

  const rows = students.map((s) => ({
    ...s,
    studentCode: formatStudentCode({ _id: String(s._id), studentCode: s.studentCode, createdAt: s.createdAt }),
    applicationCount: countMap.get(String(s._id))?.total ?? 0,
    approvedCount: countMap.get(String(s._id))?.approved ?? 0,
    ...(includeApps ? { applications: appsByStudent.get(String(s._id)) ?? [] } : {}),
  }));

  return ok(serialize(rows), { meta: pageMeta(page, limit, total) });
});
