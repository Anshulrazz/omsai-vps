import { connectDB } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAdmin, requireFaculty } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { QuestionBank } from "@/models/QuestionBank";
import { findSimilarBankQuestions } from "@/services/exams";
import type { QuestionBankDTO } from "@/types";

export const GET = route(async (req) => {
  // Accessible by Admin or authorized Faculty
  try {
    await requireAdmin();
  } catch {
    await requireFaculty();
  }
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const checkText = (sp.get("checkText") ?? "").trim();
  const courseId = sp.get("courseId") ?? "";

  if (checkText) {
    const similar = await findSimilarBankQuestions(checkText, courseId || undefined);
    return ok({ similar: serialize(similar) });
  }

  const q = (sp.get("q") ?? "").trim();
  const subjectId = sp.get("subjectId") ?? "";
  const topic = (sp.get("topic") ?? "").trim();
  const difficulty = sp.get("difficulty") ?? "";
  const questionType = sp.get("questionType") ?? "";

  const filter: Record<string, unknown> = { status: "active" };
  if (courseId) filter.courseId = courseId;
  if (subjectId) filter.subjectId = subjectId;
  if (topic) filter.topic = { $regex: topic, $options: "i" };
  if (difficulty) filter.difficulty = difficulty;
  if (questionType) filter.questionType = questionType;
  if (q) {
    filter.$or = [
      { questionText: { $regex: q, $options: "i" } },
      { questionCode: { $regex: q, $options: "i" } },
      { topic: { $regex: q, $options: "i" } },
    ];
  }

  const docs = await QuestionBank.find(filter)
    .populate("courseId", "title code slug")
    .populate("subjectId", "subjectName subjectCode")
    .populate("createdBy", "fullName role")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return ok(serialize<QuestionBankDTO[]>(docs));
});
