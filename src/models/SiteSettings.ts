import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Singleton document (key: "site") holding admin-editable website content.
 * Every field has a safe default; see `src/services/settings.ts`.
 */
const SiteSettingsSchema = new Schema(
  {
    key: { type: String, default: "site", unique: true },
    announcement: {
      enabled: { type: Boolean, default: true },
      text: { type: String, default: "" },
      linkLabel: { type: String, default: "" },
      linkHref: { type: String, default: "" },
    },
    contact: {
      phones: { type: [String], default: [] },
      email: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
      address: { type: String, default: "" },
      mapEmbedUrl: { type: String, default: "" },
    },
    businessHours: {
      type: [{ day: { type: String }, hours: { type: String }, _id: false }],
      default: [],
    },
    social: {
      facebook: { type: String, default: "" },
      instagram: { type: String, default: "" },
      youtube: { type: String, default: "" },
      linkedin: { type: String, default: "" },
      x: { type: String, default: "" },
    },
    home: {
      heroTitle: { type: String, default: "" },
      heroDescription: { type: String, default: "" },
      introTitle: { type: String, default: "" },
      introText: { type: String, default: "" },
      ctaTitle: { type: String, default: "" },
      ctaText: { type: String, default: "" },
    },
    about: {
      introduction: { type: String, default: "" },
      story: { type: String, default: "" },
      founders: { type: String, default: "" },
      mission: { type: String, default: "" },
      vision: { type: String, default: "" },
      philosophy: { type: String, default: "" },
    },
    courseCategories: { type: [String], default: [] },
    galleryCategories: { type: [String], default: [] },
    batchConfig: {
      openingTime: { type: String, default: "08:00" },
      closingTime: { type: String, default: "18:00" },
      defaultSlots: {
        type: [{ label: { type: String }, startTime: { type: String }, endTime: { type: String }, _id: false }],
        default: [],
      },
    },
    lcms: {
      allowPreviousBatchMaterialsAfterTransfer: { type: Boolean, default: false },
      facultyCanDeleteOwnMaterials: { type: Boolean, default: true },
      emailNotificationsEnabled: { type: Boolean, default: false },
      maxDocSizeMb: { type: Number, default: 25 },
      maxImageSizeMb: { type: Number, default: 10 },
      maxVideoSizeMb: { type: Number, default: 500 },
      categories: {
        type: [String],
        default: [
          "Lecture Notes",
          "Lab Manuals",
          "Reference Guides",
          "Recorded Classes",
          "Practice Sheets",
          "Exam Preparation",
        ],
      },
    },
    examSettings: {
      warnOnTabSwitch: { type: Boolean, default: true },
      recordTabSwitchEvents: { type: Boolean, default: true },
      limitSimultaneousSessions: { type: Boolean, default: true },
      defaultResultReleaseMode: {
        type: String,
        enum: ["immediate", "after_end", "manual", "never"],
        default: "immediate",
      },
      gracePeriodSeconds: { type: Number, default: 15 },
      notifyStudentsOnPublish: { type: Boolean, default: true },
      notifyStudentsOnResult: { type: Boolean, default: true },
      notifyFacultyOnSubmit: { type: Boolean, default: true },
      notifyAdminOnSubmit: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
);

export type SiteSettingsDoc = InferSchemaType<typeof SiteSettingsSchema>;
export const SiteSettings: Model<SiteSettingsDoc> =
  models.SiteSettings || model("SiteSettings", SiteSettingsSchema);
