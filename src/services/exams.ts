import "server-only";
import { randomUUID } from "node:crypto";
import { Errors } from "@/lib/api";
import { serialize, slugify } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { Examination, type ExaminationDoc } from "@/models/Examination";
import { ExaminationAttempt, type ExaminationAttemptDoc } from "@/models/ExaminationAttempt";
import { ExaminationAuditLog } from "@/models/ExaminationAuditLog";
import { ExaminationResult } from "@/models/ExaminationResult";
import { Faculty } from "@/models/Faculty";
import { Notification } from "@/models/Notification";
import { QuestionBank } from "@/models/QuestionBank";
import { User } from "@/models/User";
import { getSettings } from "@/services/settings";
import type {
  ExamSettingsDTO,
  ExaminationDTO,
  FacultyExamPermissionsDTO,
  QuestionBankDTO,
  QuestionSnapshotDTO,
  SessionUser,
} from "@/types";

export function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parses an ISO timestamp or HTML datetime-local string as Asia/Kolkata (+05:30). */
export function parseISTDateTime(raw: string): Date {
  const s = raw.trim();
  if (!s) throw Errors.badRequest("Invalid date/time.");
  if (s.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(s)) {
    const dt = new Date(s);
    if (Number.isNaN(dt.getTime())) throw Errors.badRequest("Invalid date/time format.");
    return dt;
  }
  const normalized = s.length === 16 ? `${s}:00+05:30` : `${s}+05:30`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) throw Errors.badRequest("Invalid date/time format.");
  return dt;
}

export async function generateQuestionCode(): Promise<string> {
  const count = await QuestionBank.countDocuments();
  let seq = count + 1;
  while (true) {
    const code = `QB-${String(seq).padStart(4, "0")}`;
    const exists = await QuestionBank.exists({ questionCode: code });
    if (!exists) return code;
    seq += 1;
  }
}

export async function buildUniqueExamSlug(title: string): Promise<string> {
  const base = slugify(title) || "online-exam";
  const exists = await Examination.exists({ slug: base });
  if (!exists) return base;
  return `${base}-${randomUUID().slice(0, 6)}`;
}

export async function getExamSettings(): Promise<ExamSettingsDTO> {
  const settings = await getSettings();
  return (
    settings.examSettings ?? {
      warnOnTabSwitch: true,
      recordTabSwitchEvents: true,
      limitSimultaneousSessions: true,
      defaultResultReleaseMode: "immediate",
      gracePeriodSeconds: 15,
      notifyStudentsOnPublish: true,
      notifyStudentsOnResult: true,
      notifyFacultyOnSubmit: true,
      notifyAdminOnSubmit: false,
    }
  );
}

export async function getFacultyExamPermissions(facultyId: string | null | undefined): Promise<FacultyExamPermissionsDTO> {
  if (!facultyId) {
    return { canCreateQuestions: false, canCreateTests: false, canScheduleTests: false };
  }
  const fac = await Faculty.findById(facultyId).select("examPermissions").lean();
  return {
    canCreateQuestions: fac?.examPermissions?.canCreateQuestions ?? true,
    canCreateTests: fac?.examPermissions?.canCreateTests ?? true,
    canScheduleTests: fac?.examPermissions?.canScheduleTests ?? true,
  };
}

export async function assertFacultyExamPermission(
  facultyId: string | null | undefined,
  perm: keyof FacultyExamPermissionsDTO,
) {
  const perms = await getFacultyExamPermissions(facultyId);
  if (!perms[perm]) {
    throw Errors.forbidden();
  }
  return perms;
}

export async function findSimilarBankQuestions(questionText: string, courseId?: string, excludeId?: string) {
  const norm = normalizeQuestionText(questionText);
  if (!norm) return [];
  const filter: Record<string, unknown> = { normalizedText: norm, status: { $ne: "archived" } };
  if (courseId) filter.courseId = courseId;
  if (excludeId) filter._id = { $ne: excludeId };
  return QuestionBank.find(filter)
    .select("_id questionCode questionText topic difficulty")
    .limit(5)
    .lean();
}

export async function resolveExamBatchIds(opts: {
  courseId: string;
  batchIds?: string[];
  assignAllCourseBatches?: boolean;
  facultyId?: string | null;
}): Promise<string[]> {
  let targetIds: string[] = [];
  if (opts.assignAllCourseBatches) {
    const q: Record<string, unknown> = { courseId: opts.courseId, status: "active" };
    if (opts.facultyId) q.facultyId = opts.facultyId;
    const docs = await Batch.find(q).select("_id").lean();
    targetIds = docs.map((d) => String(d._id));
  } else {
    targetIds = Array.from(new Set((opts.batchIds ?? []).filter(Boolean)));
  }

  if (targetIds.length > 0) {
    const found = await Batch.find({ _id: { $in: targetIds } })
      .select("_id courseId facultyId batchName")
      .lean();
    if (found.length !== targetIds.length) {
      throw Errors.badRequest("One or more selected batches could not be found.");
    }
    for (const b of found) {
      if (String(b.courseId) !== opts.courseId) {
        throw Errors.badRequest(`Batch "${b.batchName}" belongs to a different course.`);
      }
      if (opts.facultyId && String(b.facultyId ?? "") !== opts.facultyId) {
        throw Errors.forbidden();
      }
    }
  }
  return targetIds;
}

/**
 * Resolves QuestionBank items into immutable questionSnapshots & questionReferences,
 * enforcing within-test deduplication and incrementing permanent bank usage counts.
 */
export async function buildSnapshotsAndReferences(
  entries: { questionId: string; marks?: number; negativeMarks?: number; order?: number }[],
  allowSimilarConfirmed = false,
) {
  const seenIds = new Set<string>();
  for (const e of entries) {
    if (seenIds.has(e.questionId)) {
      throw Errors.badRequest("Duplicate question detected in test: the same Question Bank item cannot be added twice.");
    }
    seenIds.add(e.questionId);
  }

  const bankDocs = await QuestionBank.find({ _id: { $in: Array.from(seenIds) } }).lean();
  const bankMap = new Map(bankDocs.map((d) => [String(d._id), d]));

  if (bankDocs.length !== seenIds.size) {
    throw Errors.badRequest("One or more selected Question Bank items no longer exist.");
  }

  // Normalized-text duplicate detection across different bank records in the same test
  const normSeen = new Map<string, string>();
  const similarConflicts: { codeA: string; codeB: string; text: string }[] = [];
  for (const e of entries) {
    const q = bankMap.get(e.questionId)!;
    const existingCode = normSeen.get(q.normalizedText);
    if (existingCode) {
      similarConflicts.push({ codeA: existingCode, codeB: q.questionCode, text: q.questionText });
    } else {
      normSeen.set(q.normalizedText, q.questionCode);
    }
  }
  if (similarConflicts.length > 0 && !allowSimilarConfirmed) {
    throw Errors.conflict(
      `Similar question text detected (${similarConflicts[0]!.codeA} & ${similarConflicts[0]!.codeB}). Confirm to include both.`,
      { questions: "Similar duplicate detected" },
    );
  }

  const sorted = entries.map((e, idx) => ({
    ...e,
    order: e.order ?? idx + 1,
  }));

  const questionReferences: {
    questionId: string;
    snapshotId: string;
    order: number;
    marks: number;
    negativeMarks: number;
  }[] = [];

  const questionSnapshots: QuestionSnapshotDTO[] = [];
  let totalMarks = 0;

  for (let i = 0; i < sorted.length; i += 1) {
    const item = sorted[i]!;
    const bank = bankMap.get(item.questionId)!;
    const snapshotId = `snap_${randomUUID().slice(0, 12)}`;
    const marks = item.marks ?? bank.defaultMarks ?? 1;
    const negativeMarks = item.negativeMarks ?? bank.defaultNegativeMarks ?? 0;
    const order = i + 1;

    questionReferences.push({
      questionId: String(bank._id),
      snapshotId,
      order,
      marks,
      negativeMarks,
    });

    questionSnapshots.push({
      snapshotId,
      sourceQuestionId: String(bank._id),
      questionCode: bank.questionCode,
      questionText: bank.questionText,
      questionImage: bank.questionImage ?? "",
      topic: bank.topic ?? "General",
      difficulty: bank.difficulty,
      questionType: bank.questionType,
      options: bank.options.map((o) => ({
        optionId: o.optionId,
        optionText: o.optionText,
        optionImage: o.optionImage ?? "",
      })),
      correctAnswers: [...bank.correctAnswers],
      explanation: bank.explanation ?? "",
      marks,
      negativeMarks,
      order,
    });

    totalMarks += marks;
  }

  return {
    questionReferences,
    questionSnapshots,
    totalQuestions: questionSnapshots.length,
    totalMarks: Number(totalMarks.toFixed(2)),
    referencedQuestionIds: Array.from(seenIds),
  };
}

export async function syncQuestionUsageCounts(addedIds: string[], removedIds: string[] = []) {
  if (addedIds.length) {
    await QuestionBank.updateMany({ _id: { $in: addedIds } }, { $inc: { usageCount: 1 } });
  }
  if (removedIds.length) {
    await QuestionBank.updateMany({ _id: { $in: removedIds }, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
  }
}

export async function writeExamAuditLog(opts: {
  examinationId: string;
  attemptId?: string | null;
  studentId?: string | null;
  actorId?: string | null;
  action: string;
  details?: string;
  ipAddress?: string;
}) {
  await ExaminationAuditLog.create({
    examinationId: opts.examinationId,
    attemptId: opts.attemptId ?? null,
    studentId: opts.studentId ?? null,
    actorId: opts.actorId ?? null,
    action: opts.action,
    details: (opts.details ?? "").slice(0, 1000),
    ipAddress: opts.ipAddress ?? "",
    createdAt: new Date(),
  }).catch(() => {});
}

export async function getEligibleStudentIdsForExam(exam: {
  batchIds: unknown[];
  individualStudentIds?: unknown[];
}) {
  const bIds = (exam.batchIds ?? []).map(String);
  const directIds = (exam.individualStudentIds ?? []).map(String);
  const assignments = bIds.length
    ? await BatchAssignment.find({ batchId: { $in: bIds }, assignmentStatus: "active" })
        .select("studentId")
        .lean()
    : [];
  return Array.from(new Set([...assignments.map((a) => String(a.studentId)), ...directIds]));
}

export async function notifyExamPublished(exam: {
  _id: unknown;
  title: string;
  testCategory: string;
  startDateTime: Date;
  batchIds: unknown[];
  individualStudentIds?: unknown[];
}) {
  const settings = await getExamSettings();
  if (!settings.notifyStudentsOnPublish) return;
  const studentIds = await getEligibleStudentIdsForExam(exam);
  if (!studentIds.length) return;

  const isPractice = exam.testCategory === "Practice Test";
  const when = new Date(exam.startDateTime).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  await Notification.insertMany(
    studentIds.map((userId) => ({
      userId,
      title: `${isPractice ? "Practice Test" : "New Exam"}: ${exam.title}`.slice(0, 160),
      message: `${exam.testCategory} scheduled starting ${when} IST. Visit Online Tests & Exams to check instructions.`.slice(0, 1000),
      type: "info",
      link: `/student/exams/${String(exam._id)}`,
      read: false,
    })),
  );
}

export async function checkStudentExamEligibility(studentId: string, exam: {
  batchIds: unknown[];
  individualStudentIds?: unknown[];
}): Promise<{ eligible: boolean; matchedBatchId: string | null }> {
  const extractId = (val: unknown) =>
    val && typeof val === "object" && "_id" in val ? String((val as { _id: unknown })._id) : String(val);
  const bIds = (exam.batchIds ?? []).map(extractId).filter(Boolean);
  const direct = (exam.individualStudentIds ?? []).map(extractId).filter(Boolean);

  if (bIds.length) {
    const match = await BatchAssignment.findOne({
      studentId,
      batchId: { $in: bIds },
      assignmentStatus: "active",
    })
      .select("batchId")
      .lean();
    if (match) return { eligible: true, matchedBatchId: String(match.batchId) };
  }

  if (direct.includes(studentId)) {
    const anyAssign = await BatchAssignment.findOne({ studentId, assignmentStatus: "active" })
      .select("batchId")
      .lean();
    return { eligible: true, matchedBatchId: anyAssign ? String(anyAssign.batchId) : null };
  }

  return { eligible: false, matchedBatchId: null };
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Strips correctAnswers & explanation strictly before returning to student runner. */
export function sanitizeQuestionsForAttempt(
  exam: Pick<ExaminationDoc, "questionSnapshots">,
  attempt: Pick<ExaminationAttemptDoc, "questionOrder" | "optionOrderMap">,
) {
  const snapMap = new Map(exam.questionSnapshots.map((q) => [q.snapshotId, q]));
  const orderedIds = attempt.questionOrder?.length
    ? attempt.questionOrder
    : exam.questionSnapshots.map((q) => q.snapshotId);
  const optMap = (attempt.optionOrderMap ?? {}) as Record<string, string[]>;

  return orderedIds
    .map((sid, idx) => {
      const q = snapMap.get(sid);
      if (!q) return null;
      const optOrder = optMap[sid];
      const opts = optOrder?.length
        ? optOrder
            .map((oid) => q.options.find((o) => o.optionId === oid))
            .filter((x): x is NonNullable<typeof x> => Boolean(x))
        : q.options;

      return {
        index: idx + 1,
        snapshotId: q.snapshotId,
        questionCode: q.questionCode,
        questionText: q.questionText,
        questionImage: q.questionImage ?? "",
        topic: q.topic ?? "General",
        difficulty: q.difficulty,
        questionType: q.questionType,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        options: opts.map((o) => ({
          optionId: o.optionId,
          optionText: o.optionText,
          optionImage: o.optionImage ?? "",
        })),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
}

export function canStudentViewResult(
  exam: {
    resultReleaseMode: string;
    endDateTime: Date | string;
    resultsPublished?: boolean;
  },
  result: { isPublished?: boolean } | null,
) {
  if (!result) return false;
  if (exam.resultReleaseMode === "never") return false;
  if (result.isPublished || exam.resultsPublished) return true;
  if (exam.resultReleaseMode === "immediate") return true;
  if (exam.resultReleaseMode === "after_end") {
    return new Date() >= new Date(exam.endDateTime);
  }
  return false;
}

export function canStudentViewAnswerKey(
  exam: {
    resultReleaseMode: string;
    endDateTime: Date | string;
    resultsPublished?: boolean;
    showCorrectAnswersAfterSubmission?: boolean;
    allowResultReview?: boolean;
  },
  result: { isPublished?: boolean } | null,
) {
  if (!canStudentViewResult(exam, result)) return false;
  return Boolean(exam.showCorrectAnswersAfterSubmission && exam.allowResultReview);
}

/**
 * Evaluates and finalizes an in-progress ExaminationAttempt atomically (idempotent).
 */
export async function finalizeExaminationAttempt(
  attemptId: string,
  mode: "submitted" | "auto_submitted" = "submitted",
  ipAddress = "",
) {
  const existing = await ExaminationAttempt.findById(attemptId).lean();
  if (!existing) throw Errors.notFound("Examination attempt");

  if (existing.attemptStatus !== "in_progress") {
    const existingResult = await ExaminationResult.findOne({ attemptId: existing._id }).lean();
    return { attempt: existing, result: existingResult, alreadyFinalized: true };
  }

  const exam = await Examination.findById(existing.examinationId).lean();
  if (!exam) throw Errors.notFound("Examination");

  const answerMap = new Map(existing.answers.map((a) => [a.questionSnapshotId, a]));

  let totalAttempted = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalUnanswered = 0;
  let marksObtained = 0;

  for (const q of exam.questionSnapshots) {
    const ans = answerMap.get(q.snapshotId);
    const selected = Array.from(new Set(ans?.selectedOptionIds ?? [])).sort();
    if (selected.length === 0) {
      totalUnanswered += 1;
      continue;
    }

    totalAttempted += 1;
    const expected = Array.from(new Set(q.correctAnswers ?? [])).sort();
    const isExactMatch =
      selected.length === expected.length && selected.every((val, idx) => val === expected[idx]);

    if (isExactMatch) {
      totalCorrect += 1;
      marksObtained += q.marks;
    } else {
      totalIncorrect += 1;
      if (exam.negativeMarkingEnabled && q.negativeMarks > 0) {
        marksObtained -= q.negativeMarks;
      }
    }
  }

  marksObtained = Number(marksObtained.toFixed(2));
  const maximumMarks = exam.totalMarks || exam.questionSnapshots.reduce((acc, q) => acc + q.marks, 0);
  const percentage = maximumMarks > 0 ? Number(((marksObtained / maximumMarks) * 100).toFixed(2)) : 0;
  const resultStatus: "pass" | "fail" = marksObtained >= exam.passingMarks ? "pass" : "fail";
  const now = new Date();

  const updatedAttempt = await ExaminationAttempt.findOneAndUpdate(
    { _id: existing._id, attemptStatus: "in_progress" },
    {
      $set: {
        attemptStatus: mode,
        submittedAt: now,
        totalAttempted,
        totalCorrect,
        totalIncorrect,
        totalUnanswered,
        marksObtained,
        maximumMarks,
        percentage,
        resultStatus,
      },
    },
    { new: true },
  ).lean();

  if (!updatedAttempt) {
    // Concurrent submission already finalized it
    const finalAttempt = await ExaminationAttempt.findById(existing._id).lean();
    const finalResult = await ExaminationResult.findOne({ attemptId: existing._id }).lean();
    return { attempt: finalAttempt, result: finalResult, alreadyFinalized: true };
  }

  const autoPublish =
    exam.resultReleaseMode === "immediate" ||
    Boolean(exam.resultsPublished) ||
    (exam.resultReleaseMode === "after_end" && now >= new Date(exam.endDateTime));

  const resultDoc = await ExaminationResult.findOneAndUpdate(
    { attemptId: existing._id },
    {
      $setOnInsert: {
        examinationId: exam._id,
        studentId: existing.studentId,
        attemptId: existing._id,
        batchId: existing.batchId ?? null,
        courseId: exam.courseId,
        totalMarks: maximumMarks,
        marksObtained,
        percentage,
        correctAnswers: totalCorrect,
        incorrectAnswers: totalIncorrect,
        unansweredQuestions: totalUnanswered,
        resultStatus,
        isPublished: autoPublish,
        publishedAt: autoPublish ? now : null,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();

  await writeExamAuditLog({
    examinationId: String(exam._id),
    attemptId: String(existing._id),
    studentId: String(existing.studentId),
    actorId: String(existing.studentId),
    action: mode === "auto_submitted" ? "timer_expired_auto_submit" : "exam_submitted",
    details: `Marks: ${marksObtained}/${maximumMarks} (${percentage}%) [${resultStatus.toUpperCase()}]`,
    ipAddress,
  });

  // Notifications on submission
  const settings = await getExamSettings();
  const notificationsToInsert: {
    userId: unknown;
    title: string;
    message: string;
    type: "info" | "success" | "warning";
    link: string;
    read: boolean;
  }[] = [];

  if (autoPublish && settings.notifyStudentsOnResult) {
    notificationsToInsert.push({
      userId: existing.studentId,
      title: `Result Available: ${exam.title}`.slice(0, 160),
      message: `Score: ${marksObtained}/${maximumMarks} (${percentage}%) — ${resultStatus.toUpperCase()}.`,
      type: resultStatus === "pass" ? "success" : "warning",
      link: `/student/exams/${String(exam._id)}/result`,
      read: false,
    });
  }

  if (settings.notifyFacultyOnSubmit && exam.batchIds?.length) {
    const batches = await Batch.find({ _id: { $in: exam.batchIds } })
      .populate("facultyId", "userId")
      .lean();
    const stu = await User.findById(existing.studentId).select("fullName").lean();
    const facUserIds = new Set<string>();
    for (const b of batches) {
      const f = b.facultyId as unknown as { userId?: unknown } | null;
      if (f?.userId) facUserIds.add(String(f.userId));
    }
    for (const fuid of facUserIds) {
      notificationsToInsert.push({
        userId: fuid,
        title: `Exam Submitted: ${exam.title}`.slice(0, 160),
        message: `${stu?.fullName ?? "A student"} completed the exam (${marksObtained}/${maximumMarks}).`,
        type: "info",
        link: "/faculty/exams",
        read: false,
      });
    }
  }

  if (settings.notifyAdminOnSubmit) {
    const admins = await User.find({ role: "admin", status: "active" }).select("_id").lean();
    for (const adm of admins) {
      notificationsToInsert.push({
        userId: adm._id,
        title: `Student Exam Submission: ${exam.title}`.slice(0, 160),
        message: `Scored ${marksObtained}/${maximumMarks} (${percentage}%).`,
        type: "info",
        link: `/admin/exams/results`,
        read: false,
      });
    }
  }

  if (notificationsToInsert.length) {
    await Notification.insertMany(notificationsToInsert).catch(() => {});
  }

  return { attempt: updatedAttempt, result: resultDoc, alreadyFinalized: false };
}

export async function startOrResumeAttempt(student: SessionUser, examId: string, ipAddress = "") {
  const exam = await Examination.findById(examId).lean();
  if (!exam) throw Errors.notFound("Examination");

  if (!["scheduled", "published", "active"].includes(exam.status)) {
    throw Errors.badRequest(
      exam.status === "paused"
        ? "This examination is currently paused by the administrator."
        : "This examination is not open for attempts.",
    );
  }

  const now = new Date();
  if (exam.status !== "active" && now < new Date(exam.startDateTime)) {
    throw Errors.badRequest("This examination has not started yet.");
  }

  const eligibility = await checkStudentExamEligibility(student.id, exam);
  if (!eligibility.eligible) throw Errors.forbidden();

  const existingAttempts = await ExaminationAttempt.find({
    examinationId: exam._id,
    studentId: student.id,
  })
    .sort({ attemptNumber: 1 })
    .lean();

  // Handle any existing in_progress attempt first
  const activeAttempt = existingAttempts.find((a) => a.attemptStatus === "in_progress");
  const settings = await getExamSettings();

  if (activeAttempt) {
    if (now > new Date(activeAttempt.expiresAt)) {
      await finalizeExaminationAttempt(String(activeAttempt._id), "auto_submitted", ipAddress);
    } else {
      if (now > new Date(exam.endDateTime)) {
        await finalizeExaminationAttempt(String(activeAttempt._id), "auto_submitted", ipAddress);
      } else {
        // Refresh sessionToken on resume so a single active session stays valid across reload
        const sessionToken = randomUUID();
        const resumed = await ExaminationAttempt.findByIdAndUpdate(
          activeAttempt._id,
          { $set: { sessionToken } },
          { new: true },
        ).lean();
        return { exam, attempt: resumed ?? activeAttempt, resumed: true, warnOnTabSwitch: settings.warnOnTabSwitch };
      }
    }
  }

  if (now > new Date(exam.endDateTime)) {
    throw Errors.badRequest("This examination window has ended.");
  }

  const refreshedAttempts = await ExaminationAttempt.countDocuments({
    examinationId: exam._id,
    studentId: student.id,
  });

  if (refreshedAttempts >= exam.maxAttempts) {
    throw Errors.badRequest(`You have reached the maximum allowed attempts (${exam.maxAttempts}) for this examination.`);
  }

  if (!exam.questionSnapshots.length) {
    throw Errors.badRequest("This examination has no configured questions.");
  }

  const baseQuestionIds = exam.questionSnapshots.map((q) => q.snapshotId);
  const questionOrder = exam.randomizeQuestions ? shuffleArray(baseQuestionIds) : baseQuestionIds;
  const optionOrderMap: Record<string, string[]> = {};
  for (const q of exam.questionSnapshots) {
    const oids = q.options.map((o) => o.optionId);
    optionOrderMap[q.snapshotId] = exam.randomizeOptions ? shuffleArray(oids) : oids;
  }

  // Server-controlled timer: minimum of (startedAt + durationMinutes) and exam endDateTime
  const rawExpiry = new Date(now.getTime() + exam.durationMinutes * 60 * 1000);
  const windowEnd = new Date(exam.endDateTime);
  const expiresAt = rawExpiry < windowEnd ? rawExpiry : windowEnd;

  const created = await ExaminationAttempt.create({
    examinationId: exam._id,
    studentId: student.id,
    batchId: eligibility.matchedBatchId,
    attemptNumber: refreshedAttempts + 1,
    sessionToken: randomUUID(),
    questionOrder,
    optionOrderMap,
    startedAt: now,
    expiresAt,
    attemptStatus: "in_progress",
    answers: [],
    maximumMarks: exam.totalMarks,
  });

  await writeExamAuditLog({
    examinationId: String(exam._id),
    attemptId: String(created._id),
    studentId: student.id,
    actorId: student.id,
    action: "exam_started",
    details: `Attempt #${created.attemptNumber} started. Expires at ${expiresAt.toISOString()}`,
    ipAddress,
  });

  return { exam, attempt: created.toObject(), resumed: false, warnOnTabSwitch: settings.warnOnTabSwitch };
}

export async function sanitizeExamForListing(examRaw: unknown) {
  const dto = serialize<ExaminationDTO>(examRaw);
  return {
    ...dto,
    questionSnapshots: [],
  };
}

export async function bulkImportQuestionsToBank(params: {
  courseId: string;
  subjectId?: string | null;
  skipDuplicates?: boolean;
  createdBy: string;
  questions: {
    questionText: string;
    questionImage?: string;
    topic?: string;
    difficulty?: "easy" | "medium" | "hard";
    questionType?: "single" | "multiple";
    options: { optionId: string; optionText: string; optionImage?: string }[];
    correctAnswers: string[];
    explanation?: string;
    defaultMarks?: number;
    defaultNegativeMarks?: number;
  }[];
}) {
  const existingDocs = params.skipDuplicates
    ? await QuestionBank.find({ courseId: params.courseId, status: { $ne: "archived" } })
        .select("normalizedText questionCode")
        .lean()
    : [];
  const existingNormalized = new Set(existingDocs.map((d) => d.normalizedText));

  let seq = (await QuestionBank.countDocuments()) + 1;
  const nextCode = async () => {
    while (true) {
      const code = `QB-${String(seq).padStart(4, "0")}`;
      seq += 1;
      const exists = await QuestionBank.exists({ questionCode: code });
      if (!exists) return code;
    }
  };

  const toInsert: Record<string, unknown>[] = [];
  const skipped: { index: number; questionText: string; reason: string }[] = [];

  for (let i = 0; i < params.questions.length; i += 1) {
    const q = params.questions[i]!;
    const norm = normalizeQuestionText(q.questionText);
    if (params.skipDuplicates && existingNormalized.has(norm)) {
      skipped.push({ index: i + 1, questionText: q.questionText, reason: "Duplicate question in course" });
      continue;
    }
    existingNormalized.add(norm);
    const questionCode = await nextCode();
    toInsert.push({
      questionCode,
      questionText: q.questionText,
      normalizedText: norm,
      questionImage: q.questionImage || "",
      courseId: params.courseId,
      subjectId: params.subjectId || null,
      topic: q.topic || "General",
      difficulty: q.difficulty ?? "medium",
      questionType: q.questionType ?? "single",
      options: q.options,
      correctAnswers: q.correctAnswers,
      explanation: q.explanation || "",
      defaultMarks: q.defaultMarks ?? 1,
      defaultNegativeMarks: q.defaultNegativeMarks ?? 0,
      createdBy: params.createdBy,
      status: "active",
    });
  }

  const inserted = toInsert.length ? await QuestionBank.insertMany(toInsert) : [];
  const insertedIds = inserted.map((d) => d._id);
  const populated = insertedIds.length
    ? await QuestionBank.find({ _id: { $in: insertedIds } })
        .populate("courseId", "title code slug")
        .populate("subjectId", "subjectName subjectCode")
        .populate("createdBy", "fullName role")
        .sort({ createdAt: -1 })
        .lean()
    : [];

  return {
    importedCount: populated.length,
    skippedCount: skipped.length,
    skipped,
    questions: serialize<QuestionBankDTO[]>(populated),
  };
}
