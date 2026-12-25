import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { bulkImportQuestionsSchema } from "@/lib/validations/exams";
import { Batch } from "@/models/Batch";
import { assertFacultyExamPermission, bulkImportQuestionsToBank } from "@/services/exams";

export const POST = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();
  await assertFacultyExamPermission(facultyUser.facultyId, "canCreateQuestions");

  const body = await parseBody(req, bulkImportQuestionsSchema);
  const hasCourse = await Batch.exists({ facultyId: facultyUser.facultyId, courseId: body.courseId });
  if (!hasCourse) throw Errors.forbidden();

  const result = await bulkImportQuestionsToBank({
    courseId: body.courseId,
    subjectId: body.subjectId || null,
    skipDuplicates: body.skipDuplicates,
    createdBy: facultyUser.id,
    questions: body.questions,
  });

  return ok(result, {
    status: 201,
    message: `Imported ${result.importedCount} question(s)${result.skippedCount ? ` (${result.skippedCount} duplicate(s) skipped)` : ""}.`,
  });
});
