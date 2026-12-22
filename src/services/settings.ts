import "server-only";
import { cache } from "react";
import { DEFAULT_SETTINGS } from "@/data/settings";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";
import type { SiteSettingsDTO } from "@/types";

export { DEFAULT_SETTINGS };

function pick(value: string | undefined | null, fallback: string) {
  return value && value.trim() ? value : fallback;
}

function merge(doc: Partial<SiteSettingsDTO> | null): SiteSettingsDTO {
  if (!doc) return DEFAULT_SETTINGS;
  const d = DEFAULT_SETTINGS;
  const a = doc.announcement;
  const c = doc.contact;
  const h = doc.home;
  const ab = doc.about;
  return {
    announcement: {
      enabled: a?.enabled ?? d.announcement.enabled,
      text: pick(a?.text, d.announcement.text),
      linkLabel: pick(a?.linkLabel, d.announcement.linkLabel),
      linkHref: pick(a?.linkHref, d.announcement.linkHref),
    },
    contact: {
      phones: c?.phones?.length ? c.phones : d.contact.phones,
      email: pick(c?.email, d.contact.email),
      whatsapp: pick(c?.whatsapp, d.contact.whatsapp),
      address: pick(c?.address, d.contact.address),
      mapEmbedUrl: pick(c?.mapEmbedUrl, d.contact.mapEmbedUrl),
    },
    businessHours: (doc.businessHours ?? []).filter((b) => b.day && b.hours),
    social: { ...d.social, ...(doc.social ?? {}) },
    home: {
      heroTitle: pick(h?.heroTitle, d.home.heroTitle),
      heroDescription: pick(h?.heroDescription, d.home.heroDescription),
      introTitle: pick(h?.introTitle, d.home.introTitle),
      introText: pick(h?.introText, d.home.introText),
      ctaTitle: pick(h?.ctaTitle, d.home.ctaTitle),
      ctaText: pick(h?.ctaText, d.home.ctaText),
    },
    about: {
      introduction: pick(ab?.introduction, d.about.introduction),
      story: pick(ab?.story, d.about.story),
      founders: pick(ab?.founders, d.about.founders),
      mission: pick(ab?.mission, d.about.mission),
      vision: pick(ab?.vision, d.about.vision),
      philosophy: pick(ab?.philosophy, d.about.philosophy),
    },
    courseCategories: doc.courseCategories?.length ? doc.courseCategories : d.courseCategories,
    galleryCategories: doc.galleryCategories?.length ? doc.galleryCategories : d.galleryCategories,
    batchConfig: {
      openingTime: pick(doc.batchConfig?.openingTime, d.batchConfig.openingTime),
      closingTime: pick(doc.batchConfig?.closingTime, d.batchConfig.closingTime),
      defaultSlots: doc.batchConfig?.defaultSlots?.length ? doc.batchConfig.defaultSlots : d.batchConfig.defaultSlots,
    },
    lcms: {
      allowPreviousBatchMaterialsAfterTransfer:
        doc.lcms?.allowPreviousBatchMaterialsAfterTransfer ?? d.lcms!.allowPreviousBatchMaterialsAfterTransfer,
      facultyCanDeleteOwnMaterials:
        doc.lcms?.facultyCanDeleteOwnMaterials ?? d.lcms!.facultyCanDeleteOwnMaterials,
      emailNotificationsEnabled:
        doc.lcms?.emailNotificationsEnabled ?? d.lcms!.emailNotificationsEnabled,
      maxDocSizeMb: doc.lcms?.maxDocSizeMb ?? d.lcms!.maxDocSizeMb,
      maxImageSizeMb: doc.lcms?.maxImageSizeMb ?? d.lcms!.maxImageSizeMb,
      maxVideoSizeMb: doc.lcms?.maxVideoSizeMb ?? d.lcms!.maxVideoSizeMb,
      categories: doc.lcms?.categories?.length ? doc.lcms.categories : d.lcms!.categories,
    },
    examSettings: {
      warnOnTabSwitch: doc.examSettings?.warnOnTabSwitch ?? d.examSettings!.warnOnTabSwitch,
      recordTabSwitchEvents: doc.examSettings?.recordTabSwitchEvents ?? d.examSettings!.recordTabSwitchEvents,
      limitSimultaneousSessions: doc.examSettings?.limitSimultaneousSessions ?? d.examSettings!.limitSimultaneousSessions,
      defaultResultReleaseMode: doc.examSettings?.defaultResultReleaseMode ?? d.examSettings!.defaultResultReleaseMode,
      gracePeriodSeconds: doc.examSettings?.gracePeriodSeconds ?? d.examSettings!.gracePeriodSeconds,
      notifyStudentsOnPublish: doc.examSettings?.notifyStudentsOnPublish ?? d.examSettings!.notifyStudentsOnPublish,
      notifyStudentsOnResult: doc.examSettings?.notifyStudentsOnResult ?? d.examSettings!.notifyStudentsOnResult,
      notifyFacultyOnSubmit: doc.examSettings?.notifyFacultyOnSubmit ?? d.examSettings!.notifyFacultyOnSubmit,
      notifyAdminOnSubmit: doc.examSettings?.notifyAdminOnSubmit ?? d.examSettings!.notifyAdminOnSubmit,
    },
  };
}

/** Request-deduplicated site settings with safe defaults if the DB is unavailable. */
export const getSettings = cache(async (): Promise<SiteSettingsDTO> => {
  try {
    await connectDB();
    const doc = await SiteSettings.findOne({ key: "site" }).lean();
    return merge(doc as Partial<SiteSettingsDTO> | null);
  } catch (err) {
    console.error("[settings] falling back to defaults:", (err as Error).message);
    return DEFAULT_SETTINGS;
  }
});
