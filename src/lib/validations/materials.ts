import { z } from "zod";
import { MATERIAL_CONTENT_TYPES } from "@/types";

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier.");

export const subjectSchema = z.object({
  subjectName: z.string().trim().min(2, "Subject name is required.").max(140),
  subjectCode: z
    .string()
    .trim()
    .min(2, "Subject code is required.")
    .max(32)
    .transform((v) => v.toUpperCase()),
  courseId: objectIdString,
  description: z.string().trim().max(600).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export const subjectUpdateSchema = subjectSchema.partial();

export const createMaterialSchema = z.object({
  title: z.string().trim().min(2, "Content title is required.").max(200),
  description: z.string().trim().max(2000).optional().default(""),
  additionalInstructions: z.string().trim().max(2000).optional().default(""),
  contentType: z.enum(MATERIAL_CONTENT_TYPES),
  category: z.string().trim().min(1).max(100).optional().default("Lecture Notes"),
  courseId: objectIdString,
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  chapter: z.string().trim().min(1).max(140).optional().default("General"),
  fileName: z.string().trim().max(200).optional().default(""),
  originalFileName: z.string().trim().max(200).optional().default(""),
  mimeType: z.string().trim().max(120).optional().default(""),
  fileSize: z.number().int().min(0).optional().default(0),
  storageProvider: z.enum(["local", "external"]).optional().default("local"),
  storageKey: z.string().trim().max(500).optional().default(""),
  fileUrl: z.string().trim().max(1000).optional().default(""),
  thumbnailUrl: z.string().trim().max(1000).optional().default(""),
  externalVideoUrl: z.string().trim().max(1000).optional().default(""),
  allowDownload: z.boolean().optional().default(true),
  visibility: z.enum(["batch_only", "course_wide", "public_enrolled"]).optional().default("batch_only"),
  publicationDate: z.string().optional(),
  status: z.enum(["draft", "scheduled", "published", "archived"]).optional().default("published"),
  batchIds: z.array(objectIdString).optional().default([]),
  assignAllCourseBatches: z.boolean().optional().default(false),
  notifyStudents: z.boolean().optional().default(true),
});

export const updateMaterialSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  additionalInstructions: z.string().trim().max(2000).optional(),
  contentType: z.enum(MATERIAL_CONTENT_TYPES).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  courseId: objectIdString.optional(),
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  chapter: z.string().trim().min(1).max(140).optional(),
  fileName: z.string().trim().max(200).optional(),
  originalFileName: z.string().trim().max(200).optional(),
  mimeType: z.string().trim().max(120).optional(),
  fileSize: z.number().int().min(0).optional(),
  storageProvider: z.enum(["local", "external"]).optional(),
  storageKey: z.string().trim().max(500).optional(),
  fileUrl: z.string().trim().max(1000).optional(),
  thumbnailUrl: z.string().trim().max(1000).optional(),
  externalVideoUrl: z.string().trim().max(1000).optional(),
  allowDownload: z.boolean().optional(),
  visibility: z.enum(["batch_only", "course_wide", "public_enrolled"]).optional(),
  publicationDate: z.string().optional(),
  status: z.enum(["draft", "scheduled", "published", "archived"]).optional(),
  batchIds: z.array(objectIdString).optional(),
  assignAllCourseBatches: z.boolean().optional(),
  editNote: z.string().trim().max(300).optional(),
});

export const publishMaterialSchema = z.object({
  materialIds: z.array(objectIdString).min(1, "Select at least one material."),
  action: z.enum(["publish", "unpublish", "schedule", "archive", "delete"]),
  publicationDate: z.string().optional(),
  notifyStudents: z.boolean().optional().default(true),
});

export const batchAssignmentMaterialSchema = z.object({
  materialId: objectIdString,
  batchIds: z.array(objectIdString).optional().default([]),
  assignAllCourseBatches: z.boolean().optional().default(false),
  notifyStudents: z.boolean().optional().default(false),
});

export const lcmsSettingsSchema = z.object({
  allowPreviousBatchMaterialsAfterTransfer: z.boolean(),
  facultyCanDeleteOwnMaterials: z.boolean(),
  emailNotificationsEnabled: z.boolean(),
  maxDocSizeMb: z.number().int().min(1).max(100),
  maxImageSizeMb: z.number().int().min(1).max(50),
  maxVideoSizeMb: z.number().int().min(10).max(2048),
  categories: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
});

const attachmentSchema = z.object({
  fileName: z.string().trim().min(1),
  originalFileName: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
  fileSize: z.number().int().min(0),
  storageProvider: z.enum(["local"]),
  storageKey: z.string().trim().min(1),
});

export const createAssignmentSchema = z.object({
  title: z.string().trim().min(2, "Assignment title is required.").max(200),
  description: z.string().trim().max(2000).optional().default(""),
  instructions: z.string().trim().max(4000).optional().default(""),
  courseId: objectIdString,
  batchId: objectIdString,
  subjectId: objectIdString.optional().nullable().or(z.literal("")),
  attachmentIds: z.array(objectIdString).optional().default([]),
  attachments: z.array(attachmentSchema).optional().default([]),
  issueDate: z.string().optional(),
  dueDate: z.string().min(4, "Due date is required."),
  maximumMarks: z.number().int().min(1).max(1000).optional().default(100),
  status: z.enum(["draft", "published", "closed"]).optional().default("published"),
  notifyStudents: z.boolean().optional().default(true),
});

export const updateAssignmentSchema = createAssignmentSchema.partial();

export const evaluateSubmissionSchema = z.object({
  submissionId: objectIdString,
  marksAwarded: z.number().min(0).max(1000),
  facultyRemarks: z.string().trim().max(1500).optional().default(""),
  submissionStatus: z.enum(["evaluated", "resubmission_requested"]).optional().default("evaluated"),
});

export const accessLogSchema = z.object({
  action: z.enum(["Viewed", "Downloaded", "VideoStarted", "VideoCompleted"]),
  batchId: objectIdString.optional().nullable(),
  watchProgressSeconds: z.number().min(0).optional().default(0),
  durationSeconds: z.number().min(0).optional().default(0),
});

export const bookmarkSchema = z.object({
  materialId: objectIdString,
});
