import bcrypt from "bcryptjs";
import { SEED_COURSES } from "@/data/courses";
import { STARTER_GALLERY } from "@/data/gallery";
import { DEFAULT_SETTINGS } from "@/data/settings";
import { connectDB } from "@/lib/db";
import { Course } from "@/models/Course";
import { Gallery } from "@/models/Gallery";
import { SiteSettings } from "@/models/SiteSettings";
import { Subject } from "@/models/Subject";
import { User } from "@/models/User";

const globalForSeed = globalThis as unknown as {
  _autoSeedPromise?: Promise<void> | null;
  _autoSeedDone?: boolean;
};

async function runAutoSeed() {
  if (!process.env.MONGODB_URI) return;

  await connectDB();

  // 1. Ensure all starter courses exist without overwriting admin edits
  for (const c of SEED_COURSES) {
    const feeOptions = c.durationOptions.map((d) => ({ label: d.label, fee: d.fee }));
    await Course.findOneAndUpdate(
      { slug: c.slug },
      {
        $setOnInsert: {
          ...c,
          feeOptions,
          isPublished: true,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  // 2. Ensure default Subjects per course exist
  for (const c of SEED_COURSES) {
    const courseDoc = await Course.findOne({ slug: c.slug }).select("_id code").lean();
    if (!courseDoc) continue;
    for (let i = 0; i < c.syllabus.length; i += 1) {
      const mod = c.syllabus[i]!;
      const subjectCode = `${courseDoc.code}-S${String(i + 1).padStart(2, "0")}`;
      await Subject.findOneAndUpdate(
        { courseId: courseDoc._id, subjectCode },
        {
          $setOnInsert: {
            subjectName: mod.title,
            subjectCode,
            courseId: courseDoc._id,
            description: mod.topics.join(" · "),
            isActive: true,
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
    }
  }

  // 3. Ensure SiteSettings document exists without overwriting admin edits
  const existingSettings = await SiteSettings.findOne({ key: "site" }).select("_id").lean();
  if (!existingSettings) {
    await SiteSettings.create({ key: "site", ...DEFAULT_SETTINGS });
  }

  // 4. Seed starter Campus Diary gallery items only if empty
  const galleryCount = await Gallery.countDocuments();
  if (galleryCount === 0) {
    await Gallery.insertMany(STARTER_GALLERY);
  }

  // 5. Ensure at least one Administrator account exists (never overwrites existing admin password)
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@omsaieducation.co.in").trim().toLowerCase();
  const existingAdmin = await User.findOne({ email: adminEmail }).select("_id").lean();
  if (!existingAdmin) {
    const adminPhone = (process.env.ADMIN_PHONE || "9719273401").replace(/\D/g, "").slice(-10);
    const adminName = (process.env.ADMIN_NAME || "Institute Administrator").trim();
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin@OmSai2013";
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    await User.findOneAndUpdate(
      { email: adminEmail },
      {
        $setOnInsert: {
          fullName: adminName,
          email: adminEmail,
          phone: adminPhone,
          passwordHash,
          role: "admin",
          status: "active",
          emailVerified: new Date(),
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  globalForSeed._autoSeedDone = true;
}

/**
 * Idempotently seeds starter courses, subjects, site settings, gallery, and the
 * initial admin account on startup or first database connection.
 */
export async function ensureDatabaseSeeded(): Promise<void> {
  if (globalForSeed._autoSeedDone) return;
  if (!globalForSeed._autoSeedPromise) {
    globalForSeed._autoSeedPromise = runAutoSeed()
      .catch((err) => {
        globalForSeed._autoSeedPromise = null;
        throw err;
      });
  }
  return globalForSeed._autoSeedPromise;
}
