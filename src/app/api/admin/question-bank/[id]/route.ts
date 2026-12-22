import { connectDB } from "@/lib/db";
import { assertObjectId, Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { questionBankUpdateSchema } from "@/lib/validations/exams";
import { QuestionBank } from "@/models/QuestionBank";
import { generateQuestionCode, normalizeQuestionText } from "@/services/exams";
import type { QuestionBankDTO } from "@/types";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Question");
  await connectDB();

  const doc = await QuestionBank.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .lean();
  if (!doc) throw Errors.notFound("Question");
  return ok(serialize<QuestionBankDTO>(doc));
});

export const PATCH = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Question");
  const body = await parseBody(req, questionBankUpdateSchema);
  await connectDB();

  const existing = await QuestionBank.findById(id);
  if (!existing) throw Errors.notFound("Question");

  if (body.questionText !== undefined) {
    existing.questionText = body.questionText;
    existing.normalizedText = normalizeQuestionText(body.questionText);
  }
  if (body.questionImage !== undefined) existing.questionImage = body.questionImage;
  if (body.courseId !== undefined) existing.set("courseId", body.courseId);
  if (body.subjectId !== undefined) existing.set("subjectId", body.subjectId || null);
  if (body.topic !== undefined) existing.topic = body.topic;
  if (body.difficulty !== undefined) existing.difficulty = body.difficulty;
  if (body.questionType !== undefined) existing.questionType = body.questionType;
  if (body.options !== undefined) existing.set("options", body.options);
  if (body.correctAnswers !== undefined) existing.set("correctAnswers", body.correctAnswers);
  if (body.explanation !== undefined) existing.explanation = body.explanation;
  if (body.defaultMarks !== undefined) existing.defaultMarks = body.defaultMarks;
  if (body.defaultNegativeMarks !== undefined) existing.defaultNegativeMarks = body.defaultNegativeMarks;
  if (body.status !== undefined) existing.status = body.status;

  await existing.save();

  await logAdminAction(
    admin,
    "UPDATE_QUESTION",
    "QuestionBank",
    id,
    `${existing.questionCode} (${existing.status})`,
    getClientIp(req),
  );

  const hydrated = await QuestionBank.findById(id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .lean();
  return ok(serialize<QuestionBankDTO>(hydrated), { message: "Question updated (existing published exams keep their immutable snapshot)." });
});

/** POST duplicates a question as a new entry in the bank for fast authoring variants. */
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Question");
  await connectDB();

  const src = await QuestionBank.findById(id).lean();
  if (!src) throw Errors.notFound("Question");

  const questionCode = await generateQuestionCode();
  const dupText = `${src.questionText} (Copy)`;
  const created = await QuestionBank.create({
    questionCode,
    questionText: dupText,
    normalizedText: normalizeQuestionText(dupText),
    questionImage: src.questionImage,
    courseId: src.courseId,
    subjectId: src.subjectId,
    topic: src.topic,
    difficulty: src.difficulty,
    questionType: src.questionType,
    options: src.options,
    correctAnswers: src.correctAnswers,
    explanation: src.explanation,
    defaultMarks: src.defaultMarks,
    defaultNegativeMarks: src.defaultNegativeMarks,
    createdBy: admin.id,
    status: "active",
    usageCount: 0,
  });

  await logAdminAction(admin, "DUPLICATE_QUESTION", "QuestionBank", String(created._id), `${src.questionCode} -> ${questionCode}`, getClientIp(req));

  const hydrated = await QuestionBank.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .lean();
  return ok(serialize<QuestionBankDTO>(hydrated), { status: 201, message: "Question duplicated in Question Bank." });
});

export const DELETE = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Question");
  await connectDB();

  const deleted = await QuestionBank.findByIdAndDelete(id);
  if (!deleted) throw Errors.notFound("Question");

  await logAdminAction(admin, "DELETE_QUESTION", "QuestionBank", id, deleted.questionCode, getClientIp(req));
  return ok({ deleted: true }, { message: "Question removed from Question Bank." });
});
