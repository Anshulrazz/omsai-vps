import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { bookmarkSchema } from "@/lib/validations/materials";
import { ContentBookmark } from "@/models/ContentBookmark";
import { assertStudentCanAccessMaterial } from "@/services/materials";

export const GET = route(async () => {
  const student = await requireStudent();
  await connectDB();

  const rows = await ContentBookmark.find({ studentId: student.id })
    .populate({
      path: "materialId",
      select: "-storageKey -fileUrl -versionHistory",
      populate: [
        { path: "courseId", select: "title code slug" },
        { path: "subjectId", select: "subjectName subjectCode" },
        { path: "uploadedBy", select: "fullName role" },
      ],
    })
    .sort({ createdAt: -1 })
    .lean();

  const materials = rows
    .filter((r) => r.materialId && typeof r.materialId === "object")
    .map((r) => ({ ...serialize<Record<string, unknown>>(r.materialId), isBookmarked: true }));

  return ok(materials);
});

export const POST = route(async (req) => {
  const student = await requireStudent();
  const body = await parseBody(req, bookmarkSchema);
  await connectDB();

  await assertStudentCanAccessMaterial(student.id, body.materialId);

  const existing = await ContentBookmark.findOne({
    studentId: student.id,
    materialId: body.materialId,
  });

  if (existing) {
    await existing.deleteOne();
    return ok({ materialId: body.materialId, bookmarked: false }, { message: "Removed from Saved Materials." });
  }

  await ContentBookmark.create({ studentId: student.id, materialId: body.materialId });
  return ok({ materialId: body.materialId, bookmarked: true }, { status: 201, message: "Saved to bookmarks." });
});

export const DELETE = route(async (req) => {
  const student = await requireStudent();
  const materialId = req.nextUrl.searchParams.get("materialId") ?? "";
  if (!/^[a-f\d]{24}$/i.test(materialId)) throw Errors.badRequest("Invalid material identifier.");
  await connectDB();

  await ContentBookmark.deleteOne({ studentId: student.id, materialId });
  return ok({ materialId, bookmarked: false }, { message: "Removed from Saved Materials." });
});
