import { CourseDirectory } from "@/components/courses/course-directory";
import { PageHero } from "@/components/layout/page-hero";
import { getCurrentUser } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { getStudentApprovedCourseIds, listCourses } from "@/services/content";
import { getSettings } from "@/services/settings";

export const metadata = pageMetadata({
  description:
    "Explore certificate and diploma computer training courses at OM SAI INSTITUTE OF IT & MANAGEMENT with published durations, fees, and syllabi.",
  path: "/courses",
});

export default async function CoursesPage(props: {
  searchParams: Promise<{ q?: string; category?: string; duration?: string }>;
}) {
  const sp = await props.searchParams;
  const [allCourses, settings, user] = await Promise.all([listCourses(), getSettings(), getCurrentUser()]);
  const approvedIds = user?.role === "student" ? await getStudentApprovedCourseIds(user.id) : [];
  const courses =
    approvedIds.length > 0 ? allCourses.filter((c) => approvedIds.includes(c._id)) : allCourses;

  return (
    <>
      <PageHero
        eyebrow="Course Directory"
        title="Computer Training Courses"
        description="Explore our certificate and diploma programmes in Computer Applications, Hardware & Networking, Financial Accounting, Programming, Desktop Publishing, and AutoCAD."
        crumbs={[{ label: "Courses" }]}
      />

      <section className="section bg-surface">
        <div className="container-page">
          <CourseDirectory
            courses={courses}
            categories={settings.courseCategories}
            initialCategory={sp.category ?? ""}
            initialQuery={sp.q ?? ""}
            initialDuration={sp.duration ?? ""}
          />
        </div>
      </section>
    </>
  );
}
