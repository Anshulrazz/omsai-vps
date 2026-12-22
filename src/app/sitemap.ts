import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { listCourses, listFaculty } from "@/services/content";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE.url.replace(/\/$/, "");
  const now = new Date();

  const staticRoutes = ["", "/about", "/courses", "/campus-diary", "/faculty", "/contact", "/privacy-policy", "/terms"].map(
    (path) => ({
      url: `${base}${path || "/"}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    }),
  );

  const [courses, faculty] = await Promise.all([listCourses(), listFaculty()]);

  const courseRoutes = courses.map((c) => ({
    url: `${base}/courses/${c.slug}`,
    lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const facultyRoutes = faculty.map((f) => ({
    url: `${base}/faculty/${f.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...courseRoutes, ...facultyRoutes];
}
