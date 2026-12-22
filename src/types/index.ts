/** Plain, JSON-serialisable shapes passed from the server to client components. */

export type Role = "student" | "faculty" | "admin";

export type DurationOption = { label: string; months: number; fee: number };
export type FeeOption = { label: string; fee: number };
export type SyllabusModule = { title: string; topics: string[] };

export type CourseDTO = {
  _id: string;
  title: string;
  slug: string;
  code: string;
  shortDescription: string;
  description: string;
  category: string;
  learningAreas: string[];
  durationOptions: DurationOption[];
  feeOptions?: FeeOption[];
  syllabus: SyllabusModule[];
  learningOutcomes: string[];
  highlights: string[];
  eligibility: string;
  thumbnail: string;
  icon: string;
  featured: boolean;
  order: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FacultyDTO = {
  _id: string;
  name: string;
  slug: string;
  designation: string;
  qualification: string;
  experience: string;
  specialization: string[];
  biography: string;
  image: string;
  order: number;
  isPublished: boolean;
  userId?: string | null;
  portalEmail?: string;
  portalPhone?: string;
  examPermissions?: FacultyExamPermissionsDTO;
};

export type GalleryDTO = {
  _id: string;
  title: string;
  description: string;
  imageUrl: string;
  width: number;
  height: number;
  category: string;
  mediaType: "image" | "video";
  videoUrl: string;
  isPublished: boolean;
  uploadedAt: string;
};

export type EnquiryDTO = {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  courseInterested: string;
  subject: string;
  message: string;
  status: "pending" | "contacted" | "resolved";
  adminNotes: string;
  createdAt: string;
};

export type ApplicationDTO = {
  _id: string;
  studentId: string | { _id: string; fullName: string; email: string; phone: string };
  courseId: string | { _id: string; title: string; slug: string; code: string } | null;
  selectedDuration: string;
  selectedFee: number;
  applicationStatus: "pending" | "under-review" | "approved" | "rejected" | "cancelled";
  adminRemarks: string;
  studentNote: string;
  appliedAt: string;
  updatedAt: string;
};

export type NotificationDTO = {
  _id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning";
  link: string;
  read: boolean;
  createdAt: string;
};

export type SessionUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  emailVerified: boolean;
  facultyId?: string | null;
};

export type SiteSettingsDTO = {
  announcement: { enabled: boolean; text: string; linkLabel: string; linkHref: string };
  contact: { phones: string[]; email: string; whatsapp: string; address: string; mapEmbedUrl: string };
  businessHours: { day: string; hours: string }[];
  social: { facebook: string; instagram: string; youtube: string; linkedin: string; x: string };
  home: { heroTitle: string; heroDescription: string; introTitle: string; introText: string; ctaTitle: string; ctaText: string };
  about: { introduction: string; story: string; founders: string; mission: string; vision: string; philosophy: string };
  courseCategories: string[];
  galleryCategories: string[];
  batchConfig: BatchConfigDTO;
  lcms?: LcmsSettingsDTO;
  examSettings?: ExamSettingsDTO;
};

export type BatchSlotConfig = { label: string; startTime: string; endTime: string };
export type BatchConfigDTO = { openingTime: string; closingTime: string; defaultSlots: BatchSlotConfig[] };

export type BatchDTO = {
  _id: string;
  batchName: string;
  batchCode: string;
  courseId: { _id: string; title: string; slug: string; code: string } | string | null;
  startTime: string;
  endTime: string;
  facultyId: { _id: string; name: string; designation: string; slug: string } | string | null;
  classroom: string;
  capacity: number;
  assignedCount: number;
  availableSeats?: number;
  occupancyPercent?: number;
  availabilityStatus?: "available" | "almost-full" | "full" | "inactive";
  daysOfWeek: string[];
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
};

export type BatchAssignmentDTO = {
  _id: string;
  studentId:
    | { _id: string; fullName: string; email: string; phone: string; studentCode?: string; createdAt?: string }
    | string
    | null;
  batchId: BatchDTO | string | null;
  courseId: { _id: string; title: string; slug: string; code: string } | string | null;
  joiningDate: string;
  assignmentStatus: "active" | "suspended" | "completed" | "removed";
  assignedBy: { _id: string; fullName: string } | string | null;
  adminRemarks: string;
  assignedAt: string;
  updatedAt: string;
};

export type BatchHistoryDTO = {
  _id: string;
  assignmentId: string;
  studentId: string;
  courseId: { _id: string; title: string; code: string } | string | null;
  actionType: string;
  previousBatchId: { _id: string; batchName: string; batchCode: string } | string | null;
  newBatchId: { _id: string; batchName: string; batchCode: string } | string | null;
  previousStartTime: string;
  previousEndTime: string;
  newStartTime: string;
  newEndTime: string;
  previousFacultyName: string;
  newFacultyName: string;
  previousClassroom: string;
  newClassroom: string;
  changedBy: { _id: string; fullName: string } | string | null;
  changeReason: string;
  changedAt: string;
};

export type BatchNotificationDTO = {
  _id: string;
  studentId: string;
  title: string;
  message: string;
  notificationType: string;
  isRead: boolean;
  createdAt: string;
};

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Leave";
export type AttendanceSessionStatus = "Draft" | "Submitted" | "Locked" | "Cancelled";

export type AttendanceSessionDTO = {
  _id: string;
  batchId: { _id: string; batchName: string; batchCode: string; classroom: string; startTime: string; endTime: string; daysOfWeek: string[] } | string | null;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  facultyId: { _id: string; name: string; designation: string } | string | null;
  sessionDate: string; // YYYY-MM-DD (Asia/Kolkata)
  startTime: string;
  endTime: string;
  sessionStatus: AttendanceSessionStatus;
  submittedBy: { _id: string; fullName: string } | string | null;
  submittedAt: string | null;
  remarks: string;
  overrideReason?: string;
  summary?: { total: number; present: number; absent: number; late: number; leave: number };
  createdAt: string;
  updatedAt: string;
};

export type AttendanceRecordDTO = {
  _id: string;
  sessionId: string | AttendanceSessionDTO;
  batchId: string | { _id: string; batchName: string; batchCode: string };
  studentId:
    | string
    | { _id: string; fullName: string; email: string; phone: string; studentCode?: string; createdAt?: string };
  status: AttendanceStatus;
  remarks: string;
  markedBy: { _id: string; fullName: string } | string | null;
  markedAt: string;
  updatedAt: string;
};

export type AttendanceAuditLogDTO = {
  _id: string;
  attendanceRecordId: string;
  sessionId: string;
  studentId: { _id: string; fullName: string; studentCode?: string } | string | null;
  previousStatus: string;
  newStatus: string;
  previousRemarks: string;
  newRemarks: string;
  changedBy: { _id: string; fullName: string; role?: string } | string | null;
  changeReason: string;
  changedAt: string;
};

export type AttendanceSettingsDTO = {
  minimumAttendancePercentage: number;
  facultyEditWindow: number; // hours
  allowAdminOverride: boolean;
  calculationPolicy: string;
  notificationSettings: {
    notifyStudentOnMark: boolean;
    notifyStudentOnCorrection: boolean;
    notifyLowAttendance: boolean;
    notifyAdminOnSubmit: boolean;
    notifyAdminOnCorrection: boolean;
  };
  reportSettings: {
    includeRemarksForStudents: boolean;
    showInstituteHeader: boolean;
  };
  timezone: string;
  updatedAt?: string;
};

export type InstituteHolidayDTO = {
  _id: string;
  title: string;
  date: string; // YYYY-MM-DD
  description: string;
  isActive: boolean;
  createdAt: string;
};

export const MATERIAL_CONTENT_TYPES = [
  "PDF Notes",
  "Study Documents",
  "Video Lectures",
  "YouTube Videos",
  "Images",
  "PowerPoint Presentations",
  "Word Documents",
  "Excel Documents",
  "Assignments",
  "Practical Exercises",
  "Other Learning Resources",
] as const;

export type MaterialContentType = (typeof MATERIAL_CONTENT_TYPES)[number];
export type MaterialVisibility = "batch_only" | "course_wide" | "public_enrolled";
export type MaterialStatus = "draft" | "scheduled" | "published" | "archived";
export type MaterialAccessAction = "Viewed" | "Downloaded" | "VideoStarted" | "VideoCompleted";
export type AssignmentStatus = "draft" | "published" | "closed";
export type SubmissionStatus = "submitted" | "late" | "evaluated" | "resubmission_requested";

export type LcmsSettingsDTO = {
  allowPreviousBatchMaterialsAfterTransfer: boolean;
  facultyCanDeleteOwnMaterials: boolean;
  emailNotificationsEnabled: boolean;
  maxDocSizeMb: number;
  maxImageSizeMb: number;
  maxVideoSizeMb: number;
  categories: string[];
};

export type SubjectDTO = {
  _id: string;
  subjectName: string;
  subjectCode: string;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StudyMaterialDTO = {
  _id: string;
  title: string;
  slug: string;
  description: string;
  additionalInstructions: string;
  contentType: MaterialContentType;
  category: string;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  subjectId: { _id: string; subjectName: string; subjectCode: string } | string | null;
  chapter: string;
  uploadedBy: { _id: string; fullName: string; role?: string } | string | null;
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: "local" | "external";
  storageKey: string;
  fileUrl: string;
  thumbnailUrl: string;
  externalVideoUrl: string;
  allowDownload: boolean;
  visibility: MaterialVisibility;
  publicationDate: string;
  status: MaterialStatus;
  batches?: { _id: string; batchName: string; batchCode: string; startTime?: string; endTime?: string }[];
  stats?: { views: number; downloads: number; videoStarts: number; videoCompletions: number };
  isBookmarked?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StoredAttachmentDTO = {
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: "local";
  storageKey: string;
  url?: string;
};

export type AssignmentDTO = {
  _id: string;
  title: string;
  description: string;
  instructions: string;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  batchId: { _id: string; batchName: string; batchCode: string; startTime?: string; endTime?: string } | string | null;
  subjectId: { _id: string; subjectName: string; subjectCode: string } | string | null;
  attachmentIds?: StudyMaterialDTO[];
  attachments: StoredAttachmentDTO[];
  issuedBy: { _id: string; fullName: string; role?: string } | string | null;
  issueDate: string;
  dueDate: string;
  maximumMarks: number;
  status: AssignmentStatus;
  submissionCount?: number;
  mySubmission?: AssignmentSubmissionDTO | null;
  createdAt: string;
  updatedAt: string;
};

export type AssignmentSubmissionDTO = {
  _id: string;
  assignmentId: string;
  studentId: { _id: string; fullName: string; email?: string; phone?: string; studentCode?: string } | string | null;
  submissionFiles: StoredAttachmentDTO[];
  studentNote: string;
  submittedAt: string;
  submissionStatus: SubmissionStatus;
  marksAwarded: number | null;
  facultyRemarks: string;
  evaluatedBy: { _id: string; fullName: string } | string | null;
  evaluatedAt: string | null;
};

export const EXAM_CATEGORIES = [
  "Practice Test",
  "Weekly Test",
  "Monthly Test",
  "Chapter Test",
  "Mock Test",
  "Final Examination",
] as const;

export const QUESTION_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const QUESTION_TYPES = ["single", "multiple"] as const;
export const RESULT_RELEASE_MODES = ["immediate", "after_end", "manual", "never"] as const;
export const EXAM_STATUSES = [
  "draft",
  "scheduled",
  "published",
  "active",
  "paused",
  "completed",
  "archived",
] as const;

export type ExamCategory = (typeof EXAM_CATEGORIES)[number];
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];
export type QuestionType = (typeof QUESTION_TYPES)[number];
export type ResultReleaseMode = (typeof RESULT_RELEASE_MODES)[number];
export type ExamStatus = (typeof EXAM_STATUSES)[number];

export type FacultyExamPermissionsDTO = {
  canCreateQuestions: boolean;
  canCreateTests: boolean;
  canScheduleTests: boolean;
};

export type ExamSettingsDTO = {
  warnOnTabSwitch: boolean;
  recordTabSwitchEvents: boolean;
  limitSimultaneousSessions: boolean;
  defaultResultReleaseMode: ResultReleaseMode;
  gracePeriodSeconds: number;
  notifyStudentsOnPublish: boolean;
  notifyStudentsOnResult: boolean;
  notifyFacultyOnSubmit: boolean;
  notifyAdminOnSubmit: boolean;
};

export type QuestionOptionDTO = {
  optionId: string;
  optionText: string;
  optionImage: string;
};

export type QuestionBankDTO = {
  _id: string;
  questionCode: string;
  questionText: string;
  questionImage: string;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  subjectId: { _id: string; subjectName: string; subjectCode: string } | string | null;
  topic: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  options: QuestionOptionDTO[];
  correctAnswers: string[];
  explanation: string;
  defaultMarks: number;
  defaultNegativeMarks: number;
  createdBy: { _id: string; fullName: string; role?: string } | string | null;
  status: "active" | "archived";
  usageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type QuestionSnapshotDTO = {
  snapshotId: string;
  sourceQuestionId: string;
  questionCode: string;
  questionText: string;
  questionImage: string;
  topic: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  options: QuestionOptionDTO[];
  correctAnswers?: string[];
  explanation?: string;
  marks: number;
  negativeMarks: number;
  order: number;
};

export type ExaminationDTO = {
  _id: string;
  title: string;
  slug: string;
  description: string;
  instructions: string;
  testCategory: ExamCategory;
  courseId: { _id: string; title: string; code: string; slug: string } | string | null;
  subjectId: { _id: string; subjectName: string; subjectCode: string } | string | null;
  topic: string;
  batchIds: ({ _id: string; batchName: string; batchCode: string; startTime?: string; endTime?: string } | string)[];
  individualStudentIds: string[];
  questionReferences: {
    questionId: string;
    snapshotId: string;
    order: number;
    marks: number;
    negativeMarks: number;
  }[];
  questionSnapshots: QuestionSnapshotDTO[];
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  passingMarks: number;
  negativeMarkingEnabled: boolean;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  allowBackNavigation: boolean;
  showOneQuestionAtATime: boolean;
  maxAttempts: number;
  startDateTime: string;
  endDateTime: string;
  resultReleaseMode: ResultReleaseMode;
  showCorrectAnswersAfterSubmission: boolean;
  allowResultReview: boolean;
  resultsPublished: boolean;
  resultsPublishedAt: string | null;
  status: ExamStatus;
  createdBy: { _id: string; fullName: string; role?: string } | string | null;
  publishedAt: string | null;
  attemptCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type AttemptAnswerDTO = {
  questionSnapshotId: string;
  selectedOptionIds: string[];
  isMarkedForReview: boolean;
  visited: boolean;
  answeredAt: string | null;
};

export type ExaminationAttemptDTO = {
  _id: string;
  examinationId: string | ExaminationDTO;
  studentId: { _id: string; fullName: string; email?: string; phone?: string; studentCode?: string } | string | null;
  batchId: { _id: string; batchName: string; batchCode: string } | string | null;
  attemptNumber: number;
  questionOrder: string[];
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  attemptStatus: "in_progress" | "submitted" | "auto_submitted" | "expired";
  answers: AttemptAnswerDTO[];
  tabSwitchCount: number;
  totalAttempted: number;
  totalCorrect: number;
  totalIncorrect: number;
  totalUnanswered: number;
  marksObtained: number;
  maximumMarks: number;
  percentage: number;
  resultStatus: "pending" | "pass" | "fail";
  createdAt: string;
  updatedAt: string;
};

export type ExaminationResultDTO = {
  _id: string;
  examinationId: string | ExaminationDTO;
  studentId: { _id: string; fullName: string; email?: string; phone?: string; studentCode?: string } | string | null;
  attemptId: string;
  batchId: { _id: string; batchName: string; batchCode: string } | string | null;
  courseId: { _id: string; title: string; code: string } | string | null;
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  resultStatus: "pass" | "fail";
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
};

export type ApiSuccess<T> = { success: true; data: T; message?: string; meta?: PaginationMeta };
export type ApiFailure = { success: false; error: { message: string; code: string; fields?: Record<string, string> } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
export type PaginationMeta = { page: number; limit: number; total: number; totalPages: number };
