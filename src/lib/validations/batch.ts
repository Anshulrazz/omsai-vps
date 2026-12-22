import { z } from "zod";
import { DAYS_OF_WEEK, normalizeTime24, timeToMinutes, WEEKDAYS_MON_SAT } from "@/lib/batch-time";
import { objectIdSchema, optionalObjectId } from "./common";

const timeString = z
  .string()
  .trim()
  .transform((v) => normalizeTime24(v) ?? "")
  .refine((v) => v !== "", "Enter a valid time (e.g. 09:00 or 09:00 AM)");

export const batchBaseSchema = z.object({
  batchName: z.string().trim().min(2, "Batch name is required").max(140),
  batchCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Batch code / number is required")
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "Use letters, numbers, hyphens or underscores"),
  courseId: objectIdSchema,
  startTime: timeString,
  endTime: timeString,
  facultyId: optionalObjectId,
  classroom: z.string().trim().min(1, "Classroom / Lab is required").max(80),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(500),
  daysOfWeek: z.array(z.enum(DAYS_OF_WEEK)).min(1, "Select at least one day").default([...WEEKDAYS_MON_SAT]),
  status: z.enum(["active", "inactive"]).default("active"),
});

export const batchCreateSchema = batchBaseSchema.refine(
  (d) => timeToMinutes(d.endTime) > timeToMinutes(d.startTime),
  { path: ["endTime"], message: "End time must be after start time" },
);

export const batchUpdateSchema = batchBaseSchema
  .partial()
  .extend({
    changeReason: z.string().trim().max(500).optional().default(""),
  })
  .refine(
    (d) => {
      if (d.startTime && d.endTime) return timeToMinutes(d.endTime) > timeToMinutes(d.startTime);
      return true;
    },
    { path: ["endTime"], message: "End time must be after start time" },
  );

export const generateDefaultBatchesSchema = z.object({
  mode: z.literal("generate-defaults"),
  courseId: objectIdSchema,
  facultyId: optionalObjectId,
  classroom: z.string().trim().min(1, "Classroom / Lab is required").max(80),
  capacity: z.coerce.number().int().min(1).max(500).default(20),
  daysOfWeek: z.array(z.enum(DAYS_OF_WEEK)).min(1).default([...WEEKDAYS_MON_SAT]),
  namePrefix: z.string().trim().max(60).optional().default(""),
});

export const batchAssignSchema = z
  .object({
    studentId: objectIdSchema.optional(),
    studentIds: z.array(objectIdSchema).min(1).max(200).optional(),
    courseId: objectIdSchema,
    batchId: objectIdSchema,
    joiningDate: z.string().trim().optional(),
    assignmentStatus: z.enum(["active", "suspended"]).default("active"),
    adminRemarks: z.string().trim().max(1000).default(""),
    overrideConflict: z.boolean().optional().default(false),
  })
  .refine((d) => Boolean(d.studentId || (d.studentIds && d.studentIds.length > 0)), {
    message: "Select at least one student",
    path: ["studentId"],
  });

export const batchTransferSchema = z.object({
  assignmentId: objectIdSchema,
  newBatchId: objectIdSchema,
  joiningDate: z.string().trim().optional(),
  changeReason: z.string().trim().min(2, "Provide a reason for transfer").max(500),
  adminRemarks: z.string().trim().max(1000).optional(),
  overrideConflict: z.boolean().optional().default(false),
});

export const batchAssignmentUpdateSchema = z.object({
  batchId: objectIdSchema.optional(),
  joiningDate: z.string().trim().optional(),
  assignmentStatus: z.enum(["active", "suspended", "completed", "removed"]).optional(),
  adminRemarks: z.string().trim().max(1000).optional(),
  changeReason: z.string().trim().max(500).optional().default(""),
  overrideConflict: z.boolean().optional().default(false),
});

export const batchConfigSchema = z
  .object({
    openingTime: timeString,
    closingTime: timeString,
    defaultSlots: z
      .array(
        z
          .object({
            label: z.string().trim().min(1, "Label required").max(40),
            startTime: timeString,
            endTime: timeString,
          })
          .refine((s) => timeToMinutes(s.endTime) > timeToMinutes(s.startTime), {
            message: "Slot end time must be after start time",
            path: ["endTime"],
          }),
      )
      .min(1, "Keep at least one time slot")
      .max(24),
  })
  .refine((d) => timeToMinutes(d.closingTime) > timeToMinutes(d.openingTime), {
    path: ["closingTime"],
    message: "Closing time must be after opening time",
  });

export type BatchCreateInput = z.output<typeof batchCreateSchema>;
export type BatchUpdateInput = z.output<typeof batchUpdateSchema>;
export type BatchAssignInput = z.output<typeof batchAssignSchema>;
export type BatchTransferInput = z.output<typeof batchTransferSchema>;
export type BatchAssignmentUpdateInput = z.output<typeof batchAssignmentUpdateSchema>;
export type BatchConfigInput = z.output<typeof batchConfigSchema>;
