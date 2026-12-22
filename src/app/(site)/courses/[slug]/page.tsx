import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  IndianRupee,
  Layers,
  Sparkles,
} from "lucide-react";
import { ApplyCourseDialog } from "@/components/courses/apply-course-dialog";
import { CourseCard } from "@/components/courses/course-card";
import { CourseIcon } from "@/components/courses/course-icon";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { WhatsAppIcon } from "@/components/layout/brand-icons";
import { PageHero } from "@/components/layout/page-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE, whatsappLink } from "@/lib/site";
import { formatINR } from "@/lib/utils";
import { getCourseBySlug, getCourseOptions, getRelatedCourses, getStudentApprovedCourseIds, listCourses } from "@/services/content";
import { getSettings } from "@/services/settings";

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const course = await getCourseBySlug(slug);
  return pageMetadata({
    description: course
      ? `${course.title} (${course.code}) at OM SAI INSTITUTE OF IT & MANAGEMENT — ${course.shortDescription}`
      : SITE.description,
    path: `/courses/${slug}`,
  });
}

export default async function CourseDetailPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  const [relatedRaw, courseOptions, user, settings] = await Promise.all([
    getRelatedCourses(course, 3),
    getCourseOptions(),
    getCurrentUser(),
    getSettings(),
  ]);

  const approvedIds = user?.role === "student" ? await getStudentApprovedCourseIds(user.id) : [];
  if (approvedIds.length > 0 && !approvedIds.includes(course._id)) {
    const allCourses = await listCourses();
    const admitted = allCourses.find((c) => approvedIds.includes(c._id));
    redirect(admitted ? `/courses/${admitted.slug}` : "/student/dashboard");
  }
  const related = approvedIds.length > 0 ? [] : relatedRaw;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    courseCode: course.code,
    description: course.description,
    provider: {
      "@type": "EducationalOrganization",
      name: SITE.name,
      url: SITE.url,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <PageHero
        eyebrow={course.category}
        title={course.title}
        description={course.shortDescription}
        crumbs={[{ label: "Courses", href: "/courses" }, { label: course.code }]}
      >
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Badge variant="accent" className="px-3 py-1 text-xs">
            Code: {course.code}
          </Badge>
          {course.durationOptions.map((opt) => (
            <Badge key={opt.label} variant="outline" className="px-3 py-1 text-xs">
              {opt.label} · {formatINR(opt.fee)}
            </Badge>
          ))}
        </div>
      </PageHero>

      <section className="section bg-surface">
        <div className="container-page grid gap-10 lg:grid-cols-12">
          {/* Main column */}
          <div className="space-y-8 lg:col-span-8">
            <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
              <div className="flex flex-wrap items-center gap-4">
                <CourseIcon icon={course.icon} />
                <div>
                  <h2 className="text-2xl font-bold text-navy-900">Course Overview</h2>
                  <p className="text-sm text-muted-foreground">Practical computer training programme</p>
                </div>
              </div>
              <p className="mt-5 text-base leading-relaxed text-slate-600">{course.description}</p>

              {course.eligibility && (
                <div className="mt-6 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
                  <p className="font-heading text-sm font-semibold text-navy-900">Eligibility</p>
                  <p className="mt-1 text-sm text-slate-700">{course.eligibility}</p>
                </div>
              )}
            </div>

            {/* Duration & Fee Options */}
            <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
              <h2 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
                <IndianRupee className="size-5 text-saffron-600" aria-hidden /> Duration &amp; Published Fee
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {course.durationOptions.map((opt) => (
                  <div
                    key={opt.label}
                    className="flex items-center justify-between rounded-xl border border-navy-100 bg-surface p-5"
                  >
                    <div>
                      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Clock className="size-3.5" aria-hidden /> Duration
                      </span>
                      <p className="mt-1 font-heading text-lg font-bold text-navy-900">{opt.label}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-medium text-slate-500">Course Fee</span>
                      <p className="mt-1 font-heading text-2xl font-extrabold text-royal-600">{formatINR(opt.fee)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* What You Will Learn */}
            {course.learningOutcomes.length > 0 && (
              <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
                  <GraduationCap className="size-5 text-royal-600" aria-hidden /> What You Will Learn
                </h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {course.learningOutcomes.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 rounded-xl bg-surface p-3.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Syllabus */}
            {course.syllabus.length > 0 && (
              <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
                <h2 className="flex items-center gap-2 text-2xl font-bold text-navy-900">
                  <BookOpen className="size-5 text-royal-600" aria-hidden /> Course Syllabus
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Structured modules covered through conceptual explanation and guided lab sessions.
                </p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {course.syllabus.map((mod, idx) => (
                    <div key={mod.title} className="rounded-xl border border-border bg-surface/60 p-5">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-navy-800 font-heading text-xs font-bold text-saffron-400">
                          {idx + 1}
                        </span>
                        <h3 className="font-heading text-base font-semibold text-navy-900">{mod.title}</h3>
                      </div>
                      {mod.topics.length > 0 && (
                        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                          {mod.topics.map((topic) => (
                            <li key={topic} className="flex items-start gap-2">
                              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-royal-500" aria-hidden />
                              <span>{topic}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border bg-white p-6 shadow-soft">
              <h3 className="font-heading text-lg font-bold text-navy-900">Apply or Enquire</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Apply online with a student account or message our admission desk on WhatsApp.
              </p>

              <div className="mt-5 space-y-3">
                <ApplyCourseDialog course={course} user={user} className="w-full" />
                <Button asChild variant="outline" size="lg" className="w-full">
                  <a
                    href={whatsappLink(
                      settings.contact.whatsapp,
                      `Hello OM SAI INSTITUTE, I would like to enquire about ${course.title} (${course.code}).`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon className="size-4 text-[#25D366]" /> Enquire on WhatsApp
                  </a>
                </Button>
              </div>

              {course.highlights.length > 0 && (
                <div className="mt-6 border-t pt-5">
                  <h4 className="flex items-center gap-1.5 font-heading text-sm font-semibold text-navy-900">
                    <Sparkles className="size-4 text-saffron-500" aria-hidden /> Course Highlights
                  </h4>
                  <ul className="mt-3 space-y-2 text-sm text-slate-600">
                    {course.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <Layers className="size-3.5 shrink-0 text-royal-600" aria-hidden />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-2xl border bg-white p-6 shadow-soft">
              <h3 className="font-heading text-lg font-bold text-navy-900">Course Enquiry</h3>
              <p className="mt-1 mb-5 text-sm text-muted-foreground">
                Have questions about batch timings or syllabus? Send us a message.
              </p>
              <EnquiryForm
                courses={courseOptions}
                defaultCourse={`${course.title} (${course.code})`}
                source="course"
                compact
              />
            </div>

            <Link
              href="/courses"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-royal-600"
            >
              <ArrowLeft className="size-4" /> Back to all courses
            </Link>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section bg-white">
          <div className="container-page">
            <h2 className="text-2xl font-bold text-navy-900 sm:text-3xl">Related Courses</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item, idx) => (
                <CourseCard key={item._id} course={item} index={idx} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
