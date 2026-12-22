import { z } from "zod";
import { APPLICATION_STATUSES, ENQUIRY_STATUSES } from "@/lib/site";
import { nameSchema, objectIdSchema, passwordSchema, phoneSchema, urlOrPath } from "./common";

/* ---------- Enquiries ---------- */

export const enquirySchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"))]).default(""),
  courseInterested: z.string().trim().max(160).default(""),
  subject: z.string().trim().max(160).default(""),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000, "Message is too long"),
  source: z.enum(["contact", "course", "home"]).default("contact"),
  /** Honeypot — must stay empty. */
  website: z.string().max(0).optional().default(""),
});
export type EnquiryInput = z.input<typeof enquirySchema>;

export const enquiryUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  adminNotes: z.string().trim().max(1000).optional(),
});

/* ---------- Applications ---------- */

export const applicationSchema = z.object({
  courseId: objectIdSchema,
  selectedDuration: z.string().trim().min(1, "Select a duration").max(40),
  studentNote: z.string().trim().max(1000).default(""),
});
export type ApplicationInput = z.input<typeof applicationSchema>;

export const applicationAdminUpdateSchema = z.object({
  applicationStatus: z.enum(APPLICATION_STATUSES),
  adminRemarks: z.string().trim().max(1000).default(""),
});

/* ---------- Courses ---------- */

const lines = z.array(z.string().trim().min(1).max(300)).max(50);

export const courseSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug is required")
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  code: z.string().trim().min(2, "Code is required").max(20),
  shortDescription: z.string().trim().min(10, "Add a short description").max(300),
  description: z.string().trim().min(20, "Add a full description").max(5000),
  category: z.string().trim().min(2, "Select a category").max(80),
  learningAreas: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  durationOptions: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Label required").max(40),
        months: z.coerce.number().int().min(1).max(60),
        fee: z.coerce.number().int().min(0, "Fee cannot be negative").max(1_000_000),
      }),
    )
    .min(1, "Add at least one duration option")
    .max(6),
  syllabus: z
    .array(z.object({ title: z.string().trim().min(1, "Module title required").max(120), topics: lines }))
    .max(40)
    .default([]),
  learningOutcomes: lines.default([]),
  highlights: lines.default([]),
  eligibility: z.string().trim().max(500).default(""),
  thumbnail: urlOrPath.default(""),
  icon: z.string().trim().max(40).default("monitor"),
  featured: z.boolean().default(false),
  order: z.coerce.number().int().min(0).max(1000).default(100),
  isPublished: z.boolean().default(true),
});
export type CourseInput = z.output<typeof courseSchema>;

/* ---------- Faculty ---------- */

export const facultySchema = z.object({
  name: nameSchema,
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
    .optional()
    .or(z.literal("")),
  designation: z.string().trim().min(2, "Designation is required").max(120),
  qualification: z.string().trim().max(200).default(""),
  experience: z.string().trim().max(100).default(""),
  specialization: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  biography: z.string().trim().max(3000).default(""),
  image: urlOrPath.default(""),
  imagePublicId: z.string().max(300).optional(),
  order: z.coerce.number().int().min(0).max(1000).default(100),
  isPublished: z.boolean().default(false),
  portalEmail: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"))]).optional(),
  portalPhone: z.union([z.literal(""), phoneSchema]).optional(),
  portalPassword: z.union([z.literal(""), passwordSchema]).optional(),
});
export type FacultyInput = z.output<typeof facultySchema>;

/* ---------- Gallery ---------- */

export const gallerySchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  description: z.string().trim().max(1000).default(""),
  imageUrl: urlOrPath.refine((v) => v.length > 0, "Upload an image"),
  publicId: z.string().max(300).default(""),
  width: z.coerce.number().int().min(0).default(0),
  height: z.coerce.number().int().min(0).default(0),
  category: z.string().trim().min(2, "Select a category").max(80),
  mediaType: z.enum(["image", "video"]).default("image"),
  videoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(v), "Only YouTube links are supported")
    .default(""),
  isPublished: z.boolean().default(true),
});
export type GalleryInput = z.output<typeof gallerySchema>;

/* ---------- Students (admin) ---------- */

export const studentAdminUpdateSchema = z.object({
  fullName: nameSchema.optional(),
  phone: phoneSchema.optional(),
  email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

/* ---------- Site settings ---------- */

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Must start with https://");

export const settingsSchema = z.object({
  announcement: z.object({
    enabled: z.boolean(),
    text: z.string().trim().max(200),
    linkLabel: z.string().trim().max(40),
    linkHref: urlOrPath,
  }),
  contact: z.object({
    phones: z.array(z.string().trim().min(5).max(20)).min(1, "Add at least one phone number").max(5),
    email: z.string().trim().pipe(z.email()),
    whatsapp: z.string().trim().max(20),
    address: z.string().trim().min(5).max(300),
    mapEmbedUrl: optionalUrl,
  }),
  businessHours: z.array(z.object({ day: z.string().trim().min(1).max(40), hours: z.string().trim().min(1).max(60) })).max(10),
  social: z.object({ facebook: optionalUrl, instagram: optionalUrl, youtube: optionalUrl, linkedin: optionalUrl, x: optionalUrl }),
  home: z.object({
    heroTitle: z.string().trim().max(120),
    heroDescription: z.string().trim().max(400),
    introTitle: z.string().trim().max(120),
    introText: z.string().trim().max(2000),
    ctaTitle: z.string().trim().max(120),
    ctaText: z.string().trim().max(300),
  }),
  about: z.object({
    introduction: z.string().trim().max(3000),
    story: z.string().trim().max(3000),
    founders: z.string().trim().max(3000),
    mission: z.string().trim().max(1000),
    vision: z.string().trim().max(1000),
    philosophy: z.string().trim().max(2000),
  }),
  courseCategories: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
  galleryCategories: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
});
export type SettingsInput = z.input<typeof settingsSchema>;
