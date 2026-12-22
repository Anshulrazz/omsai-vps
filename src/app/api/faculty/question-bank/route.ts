import { connectDB } from "@/lib/db";
import { Errors, getPagination, ok, pageMeta, parseBody, route } from "@/lib/api";
import { requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { questionBankSchema } from "@/lib/validations/exams";
import { Batch } from "@/models/Batch";
import { QuestionBank } from "@/models/QuestionBank";
import {
  assertFacultyExamPermission,
  findSimilarBankQuestions,
  generateQuestionCode,
  normalizeQuestionText,
} from "@/services/exams";
import type { QuestionBankDTO } from "@/types";

export const GET = route(async (req) => {
  const facultyUser = await requireFaculty();
  await connectDB();

  const assignedBatches = await Batch.find({ facultyId: facultyUser.facultyId }).select("courseId").lean();
  const courseIds = Array.from(new Set(assignedBatches.map((b) => String(b.courseId))));

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim();
  const courseId = sp.get("courseId") ?? "";
  const subjectId = sp.get("subjectId") ?? "";
  const difficulty = sp.get("difficulty") ?? "";
  const { page, limit, skip } = getPagination(sp, { limit: 25, max: 100 });

  if (courseId && !courseIds.includes(courseId)) throw Errors.forbidden();

  const filter: Record<string, unknown> = {
    courseId: courseId ? courseId : { $in: courseIds },
    status: "active",
  };
  if (subjectId) filter.subjectId = subjectId;
  if (difficulty) filter.difficulty = difficulty;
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
  const facultyUser = await requireFaculty();
  await connectDB();
  await assertFacultyExamPermission(facultyUser.facultyId, "canCreateQuestions");

  const body = await parseBody(req, questionBankSchema);
  const hasCourse = await Batch.exists({ facultyId: facultyUser.facultyId, courseId: body.courseId });
  if (!hasCourse) throw Errors.forbidden();

  const normalizedText = normalizeQuestionText(body.questionText);
  if (!body.confirmDuplicate) {
    const similar = await findSimilarBankQuestions(body.questionText, body.courseId);
    if (similar.length > 0) {
      throw Errors.conflict(
        `Similar question already exists (${similar[0]!.questionCode}). Confirm to save anyway.`,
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
    createdBy: facultyUser.id,
    status: "active",
  });

  const hydrated = await QuestionBank.findById(created._id)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .lean();

  return ok(serialize<QuestionBankDTO>(hydrated), { status: 201, message: "Question added to Question Bank." });
});
