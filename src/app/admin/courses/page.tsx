import { AdminCoursesManager } from "@/components/dashboard/admin-courses";
import { listCourses } from "@/services/content";
import { getSettings } from "@/services/settings";

export default async function AdminCoursesPage() {
  const [courses, settings] = await Promise.all([listCourses({ includeUnpublished: true }), getSettings()]);
  return <AdminCoursesManager initialCourses={courses} categories={settings.courseCategories} />;
}
