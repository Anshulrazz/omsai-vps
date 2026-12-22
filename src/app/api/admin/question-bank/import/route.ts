import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { requireAdmin, requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { importQuestionsSchema } from "@/lib/validations/exams";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { QuestionBank } from "@/models/QuestionBank";
import { buildSnapshotsAndReferences, syncQuestionUsageCounts } from "@/services/exams";

/** GET returns previous examinations (or a specific test's questions) for reuse without duplicating bank rows. */
export const GET = route(async (req) => {
  try {
    await requireAdmin();
  } catch {
    await requireFaculty();
  }
  await connectDB();

  const examId = req.nextUrl.searchParams.get("examId");
  const courseId = req.nextUrl.searchParams.get("courseId");

  if (examId) {
    const exam = await Examination.findById(examId)
      .select("title testCategory totalQuestions questionSnapshots questionReferences")
      .lean();
    if (!exam) throw Errors.notFound("Examination");
    return ok(
      serialize({
        _id: String(exam._id),
        title: exam.title,
        questions: exam.questionSnapshots.map((q) => ({
          questionId: String(q.sourceQuestionId),
          questionCode: q.questionCode,
          questionText: q.questionText,
          topic: q.topic,
          difficulty: q.difficulty,
          questionType: q.questionType,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
          options: q.options,
          correctAnswers: q.correctAnswers,
          explanation: q.explanation,
        })),
      }),
    );
  }

  const filter: Record<string, unknown> = { totalQuestions: { $gt: 0 } };
  if (courseId) filter.courseId = courseId;

  const exams = await Examination.find(filter)
    .select("title testCategory totalQuestions totalMarks createdAt courseId")
    .populate("courseId", "code title")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return ok(serialize(exams));
});

/** POST imports referenced Question Bank IDs into an existing draft/scheduled exam (no duplicate bank rows). */
export const POST = route(async (req) => {
  await requireAdmin();
  const body = await parseBody(req, importQuestionsSchema);
  await connectDB();

  if (!body.examId) {
    // Preview/resolve selected question IDs into client-ready entries without modifying DB
    const questions = await QuestionBank.find({ _id: { $in: body.questionIds } })
      .populate("courseId", "title code")
      .populate("subjectId", "subjectName subjectCode")
      .lean();
    return ok({ questions: serialize(questions) });
  }

  const exam = await Examination.findById(body.examId);
  if (!exam) throw Errors.notFound("Examination");

  const hasAttempts = await ExaminationAttempt.exists({ examinationId: exam._id });
  if (hasAttempts) {
    throw Errors.badRequest("Cannot import questions into an examination after students have started attempting it.");
  }

  const existingEntries = exam.questionReferences.map((r) => ({
    questionId: String(r.questionId),
    marks: r.marks,
    negativeMarks: r.negativeMarks,
    order: r.order,
  }));
  const existingSet = new Set(existingEntries.map((e) => e.questionId));
  const newlyAddedIds = body.questionIds.filter((id) => !existingSet.has(id));

  if (!newlyAddedIds.length) {
    throw Errors.badRequest("All selected questions are already included in this examination.");
  }

  const combined = [...existingEntries, ...newlyAddedIds.map((id) => ({ questionId: id }))];
  const built = await buildSnapshotsAndReferences(combined, body.allowSimilarConfirmed);

  exam.set("questionReferences", built.questionReferences);
  exam.set("questionSnapshots", built.questionSnapshots);
  exam.totalQuestions = built.totalQuestions;
  exam.totalMarks = built.totalMarks;
  await exam.save();

  await syncQuestionUsageCounts(newlyAddedIds);
  return ok(serialize(exam.toObject()), { message: `Imported ${newlyAddedIds.length} question(s) into examination.` });
});
