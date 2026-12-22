import { z } from "zod";
import { ATTENDANCE_STATUSES } from "@/models/AttendanceRecord";
import { objectIdSchema } from "./common";

export const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format");

export const attendanceEntrySchema = z.object({
  studentId: objectIdSchema,
  status: z.enum(ATTENDANCE_STATUSES),
  remarks: z.string().trim().max(500).optional().default(""),
});

export const createAttendanceSessionSchema = z.object({
  batchId: objectIdSchema,
  sessionDate: dateStringSchema,
  remarks: z.string().trim().max(1000).optional().default(""),
  overrideSchedule: z.boolean().optional().default(false),
  overrideReason: z.string().trim().max(500).optional().default(""),
  records: z.array(attendanceEntrySchema).optional(),
  submitImmediately: z.boolean().optional().default(false),
});

export const submitAttendanceSchema = z.object({
  records: z.array(attendanceEntrySchema).min(1, "Mark attendance for at least one student"),
  remarks: z.string().trim().max(1000).optional().default(""),
});

export const updateAttendanceSchema = z.object({
  records: z.array(attendanceEntrySchema).min(1, "Provide at least one student attendance entry"),
  changeReason: z.string().trim().min(2, "Provide a reason for correction/edit").max(500),
  remarks: z.string().trim().max(1000).optional(),
});

export const lockAttendanceSchema = z.object({
  action: z.enum(["lock", "unlock", "cancel"]),
  reason: z.string().trim().max(500).optional().default(""),
});

export const attendanceSettingsSchema = z.object({
  minimumAttendancePercentage: z.coerce.number().min(1).max(100),
  facultyEditWindow: z.coerce.number().int().min(0).max(720),
  allowAdminOverride: z.boolean(),
  calculationPolicy: z.string().trim().min(10).max(1000),
  notificationSettings: z.object({
    notifyStudentOnMark: z.boolean(),
    notifyStudentOnCorrection: z.boolean(),
    notifyLowAttendance: z.boolean(),
    notifyAdminOnSubmit: z.boolean(),
    notifyAdminOnCorrection: z.boolean(),
  }),
  reportSettings: z.object({
    includeRemarksForStudents: z.boolean(),
    showInstituteHeader: z.boolean(),
  }),
});

export const holidaySchema = z.object({
  title: z.string().trim().min(2, "Holiday title is required").max(140),
  date: dateStringSchema,
  description: z.string().trim().max(500).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export type AttendanceEntryInput = z.output<typeof attendanceEntrySchema>;
export type CreateAttendanceSessionInput = z.output<typeof createAttendanceSessionSchema>;
export type UpdateAttendanceInput = z.output<typeof updateAttendanceSchema>;
export type AttendanceSettingsInput = z.output<typeof attendanceSettingsSchema>;
export type HolidayInput = z.output<typeof holidaySchema>;
