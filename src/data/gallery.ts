export type SeedGalleryItem = {
  title: string;
  description: string;
  imageUrl: string;
  width: number;
  height: number;
  category: string;
  mediaType: "image" | "video";
  videoUrl: string;
  isPublished: boolean;
};

/**
 * Starter visual placeholders using the local training-area photography.
 * Administrators can replace or remove these from Admin -> Campus Diary
 * once campus photographs are uploaded.
 */
export const STARTER_GALLERY: SeedGalleryItem[] = [
  {
    title: "Computer Laboratory Practice",
    description: "Illustrative visual of guided desktop computer training in a practical laboratory environment.",
    imageUrl: "/images/stock/hero-computer-lab.jpg",
    width: 1152,
    height: 864,
    category: "Computer Lab",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
  {
    title: "Classroom Learning Session",
    description: "Illustrative visual of instructor-led conceptual sessions supporting hands-on computer training.",
    imageUrl: "/images/stock/classroom.jpg",
    width: 1248,
    height: 832,
    category: "Classroom",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
  {
    title: "Card-Level Hardware Assembly",
    description: "Illustrative visual of desktop assembly, motherboard diagnostics, and hardware maintenance practice.",
    imageUrl: "/images/stock/hardware.jpg",
    width: 1248,
    height: 832,
    category: "Practical Training",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
  {
    title: "Financial Accounting & Tally Lab",
    description: "Illustrative visual of financial accounting, spreadsheet analysis, and Tally practice sessions.",
    imageUrl: "/images/stock/accounting.jpg",
    width: 1248,
    height: 832,
    category: "Practical Training",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
  {
    title: "Collaborative Student Practice",
    description: "Illustrative visual of pair-based hands-on computer lab exercises and guided coursework.",
    imageUrl: "/images/stock/practical-training.jpg",
    width: 864,
    height: 1152,
    category: "Student Activities",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
  {
    title: "Desktop Publishing & Design Studio",
    description: "Illustrative visual of page layout, graphics, and desktop publishing exercises.",
    imageUrl: "/images/stock/design-publishing.jpg",
    width: 864,
    height: 1152,
    category: "Institute Gallery",
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  },
];
