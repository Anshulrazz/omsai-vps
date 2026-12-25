import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { bulkImportQuestionsSchema } from "@/lib/validations/exams";
import { bulkImportQuestionsToBank } from "@/services/exams";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, bulkImportQuestionsSchema);
  await connectDB();

  const result = await bulkImportQuestionsToBank({
    courseId: body.courseId,
    subjectId: body.subjectId || null,
    skipDuplicates: body.skipDuplicates,
    createdBy: admin.id,
    questions: body.questions,
  });

  await logAdminAction(
    admin,
    "IMPORT_QUESTIONS_JSON",
    "QuestionBank",
    body.courseId,
    `Imported ${result.importedCount} question(s), skipped ${result.skippedCount}`,
    getClientIp(req),
  );

  return ok(result, {
    status: 201,
    message: `Imported ${result.importedCount} question(s)${result.skippedCount ? ` (${result.skippedCount} duplicate(s) skipped)` : ""}.`,
  });
});
