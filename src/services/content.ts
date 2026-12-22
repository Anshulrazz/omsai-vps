import "server-only";
import { SEED_COURSES } from "@/data/courses";
import { STARTER_GALLERY } from "@/data/gallery";
import { connectDB } from "@/lib/db";
import { escapeRegex, serialize } from "@/lib/utils";
import { Course } from "@/models/Course";
import { CourseApplication } from "@/models/CourseApplication";
import { Faculty } from "@/models/Faculty";
import { Gallery } from "@/models/Gallery";
import type { CourseDTO, FacultyDTO, GalleryDTO } from "@/types";

export type CourseQuery = {
  q?: string;
  category?: string;
  duration?: string; // "3" | "6" | "12"
  sort?: "featured" | "fee-asc" | "fee-desc" | "duration";
  includeUnpublished?: boolean;
};

function sortCourses(courses: CourseDTO[], sort?: CourseQuery["sort"]) {
  const minFee = (c: CourseDTO) => Math.min(...c.durationOptions.map((d) => d.fee));
  const minMonths = (c: CourseDTO) => Math.min(...c.durationOptions.map((d) => d.months));
  if (sort === "fee-asc") return [...courses].sort((a, b) => minFee(a) - minFee(b));
  if (sort === "fee-desc") return [...courses].sort((a, b) => minFee(b) - minFee(a));
  if (sort === "duration") return [...courses].sort((a, b) => minMonths(a) - minMonths(b));
  return courses;
}

function seedCourseDTOs(): CourseDTO[] {
  const now = new Date(0).toISOString();
  return SEED_COURSES.map((c, idx) => ({
    _id: `seed-${idx + 1}`,
    ...c,
    feeOptions: c.durationOptions.map((d) => ({ label: d.label, fee: d.fee })),
    eligibility: "",
    thumbnail: "",
    isPublished: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export async function listCourses(query: CourseQuery = {}): Promise<CourseDTO[]> {
  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (!query.includeUnpublished) filter.isPublished = true;
    if (query.q?.trim()) {
      const rx = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), "i");
      filter.$or = [{ title: rx }, { code: rx }, { shortDescription: rx }];
    }
    if (query.category) filter.$and = [{ $or: [{ category: query.category }, { learningAreas: query.category }] }];
    const months = Number(query.duration);
    if (months) filter["durationOptions.months"] = months;

    const docs = await Course.find(filter).sort({ order: 1, title: 1 }).lean();
    return sortCourses(serialize<CourseDTO[]>(docs), query.sort);
  } catch (err) {
    console.warn("[content] listCourses DB unavailable, using seed fallback:", (err as Error).message);
    let courses = seedCourseDTOs();
    if (query.q?.trim()) {
      const needle = query.q.trim().toLowerCase();
      courses = courses.filter(
        (c) =>
          c.title.toLowerCase().includes(needle) ||
          c.code.toLowerCase().includes(needle) ||
          c.shortDescription.toLowerCase().includes(needle),
      );
    }
    if (query.category) {
      courses = courses.filter((c) => c.category === query.category || c.learningAreas.includes(query.category!));
    }
    const months = Number(query.duration);
    if (months) courses = courses.filter((c) => c.durationOptions.some((d) => d.months === months));
    return sortCourses(courses, query.sort);
  }
}

export async function getFeaturedCourses(limit = 6): Promise<CourseDTO[]> {
  try {
    await connectDB();
    const docs = await Course.find({ isPublished: true, featured: true }).sort({ order: 1 }).limit(limit).lean();
    return serialize<CourseDTO[]>(docs);
  } catch {
    return seedCourseDTOs().filter((c) => c.featured).slice(0, limit);
  }
}

export async function getCourseBySlug(slug: string): Promise<CourseDTO | null> {
  const normalized = slug.toLowerCase();
  try {
    await connectDB();
    const doc = await Course.findOne({ slug: normalized, isPublished: true }).lean();
    return doc ? serialize<CourseDTO>(doc) : null;
  } catch {
    return seedCourseDTOs().find((c) => c.slug === normalized) ?? null;
  }
}

export async function getRelatedCourses(course: CourseDTO, limit = 3): Promise<CourseDTO[]> {
  try {
    await connectDB();
    const docs = await Course.find({
      isPublished: true,
      _id: { $ne: course._id },
      $or: [{ category: course.category }, { learningAreas: { $in: course.learningAreas } }],
    })
      .sort({ order: 1 })
      .limit(limit)
      .lean();
    return serialize<CourseDTO[]>(docs);
  } catch {
    return seedCourseDTOs()
      .filter((c) => c.slug !== course.slug && (c.category === course.category || c.learningAreas.some((a) => course.learningAreas.includes(a))))
      .slice(0, limit);
  }
}

export async function getCourseOptions(): Promise<{ _id: string; title: string; code: string }[]> {
  try {
    await connectDB();
    const docs = await Course.find({ isPublished: true }).select("title code").sort({ order: 1 }).lean();
    return serialize(docs);
  } catch {
    return [];
  }
}

/**
 * Returns the unique course IDs for which a student has an approved admission.
 */
export async function getStudentApprovedCourseIds(studentId: string): Promise<string[]> {
  try {
    await connectDB();
    const apps = await CourseApplication.find({
      studentId,
      applicationStatus: "approved",
    })
      .select("courseId")
      .lean();
    return Array.from(new Set(apps.map((a) => String(a.courseId)).filter(Boolean)));
  } catch {
    return [];
  }
}

export async function listFaculty(): Promise<FacultyDTO[]> {
  try {
    await connectDB();
    const docs = await Faculty.find({ isPublished: true }).sort({ order: 1, name: 1 }).lean();
    return serialize<FacultyDTO[]>(docs);
  } catch {
    return [];
  }
}

export async function getFacultyBySlug(slug: string): Promise<FacultyDTO | null> {
  try {
    await connectDB();
    const doc = await Faculty.findOne({ slug: slug.toLowerCase(), isPublished: true }).lean();
    return doc ? serialize<FacultyDTO>(doc) : null;
  } catch {
    return null;
  }
}

export async function listGallery(category?: string, limit = 200): Promise<GalleryDTO[]> {
  try {
    await connectDB();
    const filter: Record<string, unknown> = { isPublished: true };
    if (category) filter.category = category;
    const docs = await Gallery.find(filter).sort({ uploadedAt: -1 }).limit(limit).lean();
    return serialize<GalleryDTO[]>(docs);
  } catch {
    const now = new Date(0).toISOString();
    const items: GalleryDTO[] = STARTER_GALLERY.map((g, i) => ({
      _id: `starter-${i + 1}`,
      ...g,
      uploadedAt: now,
    }));
    return (category ? items.filter((g) => g.category === category) : items).slice(0, limit);
  }
}
