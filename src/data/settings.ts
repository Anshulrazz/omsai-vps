import { DEFAULT_BATCH_SLOTS, DEFAULT_OPERATING_HOURS } from "@/lib/batch-time";
import { COURSE_CATEGORIES, FULL_ADDRESS, GALLERY_CATEGORIES, MAPS_EMBED_URL, SITE } from "@/lib/site";
import type { SiteSettingsDTO } from "@/types";

export const DEFAULT_SETTINGS: SiteSettingsDTO = {
  announcement: {
    enabled: true,
    text: "Admissions Open — Start Your Computer Learning Journey Today!",
    linkLabel: "Admission Enquiry",
    linkHref: "/contact",
  },
  contact: {
    phones: [...SITE.phones],
    email: SITE.email,
    whatsapp: SITE.phones[0],
    address: FULL_ADDRESS,
    mapEmbedUrl: MAPS_EMBED_URL,
  },
  businessHours: [],
  social: { facebook: "", instagram: "", youtube: "", linkedin: "", x: "" },
  home: {
    heroTitle: "Build Your Future With Practical Computer Education",
    heroDescription:
      "Learn in-demand computer skills, accounting, programming, hardware, and networking with practical training designed to prepare you for the digital world.",
    introTitle: "Welcome to OM SAI INSTITUTE",
    introText:
      "OM SAI INSTITUTE OF IT & MANAGEMENT was established in 2013 by a group of IT professionals who had experience of more than a decade. The institute is dedicated to providing quality, affordable, and practical computer education. It is an exclusive training centre offering Computer Hardware (Card Level), Networking, Accounting, Programming, Management, and BPO Training Courses.",
    ctaTitle: "Take the First Step Towards a Digital Future",
    ctaText: "Explore our computer training programs and find the right course for your learning journey.",
  },
  about: {
    introduction:
      "OM SAI INSTITUTE OF IT & MANAGEMENT was established in 2013 by a group of IT Professionals who had experience of more than a decade. The institute is dedicated to providing quality, affordable, and practical computer education. It is an exclusive training centre offering Computer Hardware (Card Level), Networking, Accounting, Programming, Management, and BPO Training Courses.",
    story:
      "OM SAI INSTITUTE OF IT & MANAGEMENT was established in 2013 by a group of IT professionals with more than a decade of professional experience. The institute was established with the objective of making practical computer education accessible and affordable.",
    founders:
      "The institute was founded by a group of IT professionals, each bringing more than a decade of industry experience. Their practical background shapes how every course is taught — with a focus on hands-on skills that learners can apply from day one.",
    mission: "To provide accessible, affordable, and practical computer education that develops technical knowledge and professional skills.",
    vision: "To empower learners with the digital skills and confidence needed to grow in a technology-driven world.",
    philosophy:
      "We believe computer skills are best learned by doing. Every programme balances clear concepts with guided lab practice, so learners build real confidence with the tools they will use at work and in further study.",
  },
  courseCategories: [...COURSE_CATEGORIES],
  galleryCategories: [...GALLERY_CATEGORIES],
  batchConfig: {
    openingTime: DEFAULT_OPERATING_HOURS.openingTime,
    closingTime: DEFAULT_OPERATING_HOURS.closingTime,
    defaultSlots: DEFAULT_BATCH_SLOTS.map((s) => ({ ...s })),
  },
  lcms: {
    allowPreviousBatchMaterialsAfterTransfer: false,
    facultyCanDeleteOwnMaterials: true,
    emailNotificationsEnabled: false,
    maxDocSizeMb: 25,
    maxImageSizeMb: 10,
    maxVideoSizeMb: 500,
    categories: [
      "Lecture Notes",
      "Lab Manuals",
      "Reference Guides",
      "Recorded Classes",
      "Practice Sheets",
      "Exam Preparation",
    ],
  },
  examSettings: {
    warnOnTabSwitch: true,
    recordTabSwitchEvents: true,
    limitSimultaneousSessions: true,
    defaultResultReleaseMode: "immediate",
    gracePeriodSeconds: 15,
    notifyStudentsOnPublish: true,
    notifyStudentsOnResult: true,
    notifyFacultyOnSubmit: true,
    notifyAdminOnSubmit: false,
  },
};
