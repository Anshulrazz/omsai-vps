import { connectDB } from "@/lib/db";
import { Errors, getClientIp, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { questionBankSchema } from "@/lib/validations/exams";
import { QuestionBank } from "@/models/QuestionBank";
import {
  findSimilarBankQuestions,
  generateQuestionCode,
  normalizeQuestionText,
} from "@/services/exams";
import type { QuestionBankDTO } from "@/types";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const courseId = sp.get("courseId") ?? "";
  const subjectId = sp.get("subjectId") ?? "";
  const topic = (sp.get("topic") ?? "").trim();
  const difficulty = sp.get("difficulty") ?? "";
  const questionType = sp.get("questionType") ?? "";
  const createdBy = sp.get("createdBy") ?? "";
  const status = sp.get("status") ?? "";
  const usageFilter = sp.get("usage") ?? ""; // unused | used
  const { page, limit, skip } = getPagination(sp, { limit: 25, max: 100 });

  const filter: Record<string, unknown> = {};
  if (courseId) filter.courseId = courseId;
  if (subjectId) filter.subjectId = subjectId;
  if (topic) filter.topic = { $regex: topic, $options: "i" };
  if (difficulty) filter.difficulty = difficulty;
  if (questionType) filter.questionType = questionType;
  if (createdBy) filter.createdBy = createdBy;
  if (status) filter.status = status;
  if (usageFilter === "unused") filter.usageCount = 0;
  else if (usageFilter === "used") filter.usageCount = { $gt: 0 };
  if (q) {
    filter.$or = [
      { questionText: { $regex: q, $options: "i" } },
      { questionCode: { $regex: q, $options: "i" } },
      { topic: { $regex: q, $options: "i" } },
    ];
  }

  const [docs, total] = await Promise.all([
    QuestionBank.find(filter)
      .populate("courseId", "title code slug")
      .populate("subjectId", "subjectName subjectCode")
      .populate("createdBy", "fullName role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    QuestionBank.countDocuments(filter),
  ]);

  return ok(serialize<QuestionBankDTO[]>(docs), { meta: pageMeta(page, limit, total) });
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, questionBankSchema);
  await connectDB();

  const normalizedText = normalizeQuestionText(body.questionText);
  if (!body.confirmDuplicate) {
    const similar = await findSimilarBankQuestions(body.questionText, body.courseId);
    if (similar.length > 0) {
      throw Errors.conflict(
        `Similar question already exists (${similar[0]!.questionCode}). Confirm if you still want to add it.`,
        { questionText: "Potential duplicate question detected" },
      );
    }
  }

  const questionCode = await generateQuestionCode();
  const created = await QuestionBank.create({
    questionCode,
    questionText: body.questionText,
    normalizedText,
    questionImage: body.questionImage || "",
    courseId: body.courseId,
    subjectId: body.subjectId || null,
    topic: body.topic || "General",
    difficulty: body.difficulty,
    questionType: body.questionType,
    options: body.options,
    correctAnswers: body.correctAnswers,
    explanation: body.explanation || "",
    defaultMarks: body.defaultMarks,
    defaultNegativeMarks: body.defaultNegativeMarks,
    createdBy: admin.id,
    status: body.status ?? "active",
  });

  await logAdminAction(admin, "CREATE_QUESTION", "QuestionBank", String(created._id), questionCode, getClientIp(req));

  const hydrated = await QuestionBank.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .lean();

  return ok(serialize<QuestionBankDTO>(hydrated), { status: 201, message: "Question saved to Question Bank." });
});
