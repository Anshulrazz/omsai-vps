import { z } from "zod";
import { EXAM_CATEGORIES, QUESTION_DIFFICULTIES, QUESTION_TYPES, RESULT_RELEASE_MODES } from "@/types";

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier.");

export const questionOptionSchema = z.object({
  optionId: z.string().trim().min(1).max(40),
  optionText: z.string().trim().min(1, "Option text is required.").max(1000),
  optionImage: z.string().trim().max(1000).optional().default(""),
});

const questionBankBaseSchema = z.object({
  questionText: z.string().trim().min(3, "Question text is required.").max(3000),
  questionImage: z.string().trim().max(1000).optional().default(""),
  courseId: objectIdString,
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  topic: z.string().trim().min(1).max(160).optional().default("General"),
  difficulty: z.enum(QUESTION_DIFFICULTIES).default("medium"),
  questionType: z.enum(QUESTION_TYPES).default("single"),
  options: z.array(questionOptionSchema).min(2, "At least 2 options are required.").max(8),
  correctAnswers: z.array(z.string().trim().min(1)).min(1, "Select at least one correct answer."),
  explanation: z.string().trim().max(3000).optional().default(""),
  defaultMarks: z.number().min(0.25).max(100).default(1),
  defaultNegativeMarks: z.number().min(0).max(50).default(0),
  status: z.enum(["active", "archived"]).optional().default("active"),
  confirmDuplicate: z.boolean().optional().default(false),
});

export const questionBankSchema = questionBankBaseSchema.superRefine((val, ctx) => {
    const optIds = new Set(val.options.map((o) => o.optionId));
    for (const ans of val.correctAnswers) {
      if (!optIds.has(ans)) {
        ctx.addIssue({
          code: "custom",
          path: ["correctAnswers"],
          message: "Correct answer must match one of the provided options.",
        });
      }
    }
    if (val.questionType === "single" && val.correctAnswers.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["correctAnswers"],
        message: "Single-correct questions must have exactly 1 correct answer.",
      });
    }
  });

export const questionBankUpdateSchema = questionBankBaseSchema.partial();

export const examQuestionEntrySchema = z.object({
  questionId: objectIdString,
  marks: z.number().min(0.25).max(100).optional(),
  negativeMarks: z.number().min(0).max(50).optional(),
  order: z.number().int().min(1).optional(),
});

export const createExamSchema = z.object({
  title: z.string().trim().min(3, "Test title is required.").max(200),
  description: z.string().trim().max(2000).optional().default(""),
  instructions: z.string().trim().max(5000).optional().default(""),
  testCategory: z.enum(EXAM_CATEGORIES).default("Weekly Test"),
  courseId: objectIdString,
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  topic: z.string().trim().max(160).optional().default(""),
  batchIds: z.array(objectIdString).optional().default([]),
  assignAllCourseBatches: z.boolean().optional().default(false),
  individualStudentIds: z.array(objectIdString).optional().default([]),
  questions: z.array(examQuestionEntrySchema).min(1, "Add at least one MCQ question to the test."),
  durationMinutes: z.number().int().min(1).max(480),
  passingMarks: z.number().min(0),
  negativeMarkingEnabled: z.boolean().optional().default(false),
  randomizeQuestions: z.boolean().optional().default(false),
  randomizeOptions: z.boolean().optional().default(false),
  allowBackNavigation: z.boolean().optional().default(true),
  showOneQuestionAtATime: z.boolean().optional().default(true),
  maxAttempts: z.number().int().min(1).max(20).optional().default(1),
  startDateTime: z.string().min(4, "Start date and time is required."),
  endDateTime: z.string().min(4, "End date and time is required."),
  resultReleaseMode: z.enum(RESULT_RELEASE_MODES).optional().default("immediate"),
  showCorrectAnswersAfterSubmission: z.boolean().optional().default(true),
  allowResultReview: z.boolean().optional().default(true),
  status: z.enum(["draft", "scheduled", "published"]).optional().default("draft"),
  allowSimilarConfirmed: z.boolean().optional().default(false),
});

export const updateExamSchema = createExamSchema.partial();

export const examPublishSchema = z.object({
  action: z.enum(["publish", "unpublish", "schedule", "start", "pause", "end", "archive"]),
  startDateTime: z.string().optional(),
  endDateTime: z.string().optional(),
  notifyStudents: z.boolean().optional().default(true),
});

export const examQuestionsUpdateSchema = z.object({
  questions: z.array(examQuestionEntrySchema).min(1, "At least one question is required."),
  allowSimilarConfirmed: z.boolean().optional().default(false),
});

export const importQuestionsSchema = z.object({
  examId: objectIdString.optional(),
  questionIds: z.array(objectIdString).min(1, "Select at least one question."),
  allowSimilarConfirmed: z.boolean().optional().default(false),
});

export const saveAnswerSchema = z.object({
  attemptId: objectIdString,
  questionSnapshotId: z.string().trim().min(1).optional(),
  selectedOptionIds: z.array(z.string().trim().min(1)).optional(),
  isMarkedForReview: z.boolean().optional(),
  visited: z.boolean().optional(),
  tabSwitchEvent: z.boolean().optional(),
});

export const submitExamSchema = z.object({
  attemptId: objectIdString.optional(),
});

export const publishResultsSchema = z.object({
  resultIds: z.array(objectIdString).optional(),
  examinationId: objectIdString.optional(),
  isPublished: z.boolean(),
  notifyStudents: z.boolean().optional().default(true),
});

export const examSettingsSchema = z.object({
  warnOnTabSwitch: z.boolean(),
  recordTabSwitchEvents: z.boolean(),
  limitSimultaneousSessions: z.boolean(),
  defaultResultReleaseMode: z.enum(RESULT_RELEASE_MODES),
  gracePeriodSeconds: z.number().int().min(0).max(300),
  notifyStudentsOnPublish: z.boolean(),
  notifyStudentsOnResult: z.boolean(),
  notifyFacultyOnSubmit: z.boolean(),
  notifyAdminOnSubmit: z.boolean(),
});

export const facultyExamPermissionsSchema = z.object({
  facultyId: objectIdString,
  canCreateQuestions: z.boolean(),
  canCreateTests: z.boolean(),
  canScheduleTests: z.boolean(),
});

export const bulkImportQuestionItemSchema = z
  .object({
    questionText: z.string().trim().min(3, "Question text is required.").max(3000),
    questionImage: z.string().trim().max(1000).optional().default(""),
    topic: z.string().trim().min(1).max(160).optional().default("General"),
    difficulty: z.enum(QUESTION_DIFFICULTIES).optional().default("medium"),
    questionType: z.enum(QUESTION_TYPES).optional().default("single"),
    options: z.array(questionOptionSchema).min(2, "At least 2 options are required.").max(8),
    correctAnswers: z.array(z.string().trim().min(1)).min(1, "Select at least one correct answer."),
    explanation: z.string().trim().max(3000).optional().default(""),
    defaultMarks: z.number().min(0.25).max(100).optional().default(1),
    defaultNegativeMarks: z.number().min(0).max(50).optional().default(0),
  })
  .superRefine((val, ctx) => {
    const optIds = new Set(val.options.map((o) => o.optionId));
    for (const ans of val.correctAnswers) {
      if (!optIds.has(ans)) {
        ctx.addIssue({
          code: "custom",
          path: ["correctAnswers"],
          message: "Correct answer must match one of the provided options.",
        });
      }
    }
    if (val.questionType === "single" && val.correctAnswers.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["correctAnswers"],
        message: "Single-correct questions must have exactly 1 correct answer.",
      });
    }
  });

export const bulkImportQuestionsSchema = z.object({
  courseId: objectIdString,
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  skipDuplicates: z.boolean().optional().default(true),
  questions: z.array(bulkImportQuestionItemSchema).min(1, "Provide at least 1 question.").max(500, "Maximum 500 questions per import."),
});

export type BulkImportQuestionsInput = z.infer<typeof bulkImportQuestionsSchema>;
