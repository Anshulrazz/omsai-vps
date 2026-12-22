import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Briefcase,
  Calculator,
  Code2,
  Cpu,
  ExternalLink,
  GraduationCap,
  IndianRupee,
  Laptop,
  Mail,
  MapPin,
  Monitor,
  Network,
  Palette,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { CourseCard } from "@/components/courses/course-card";
import { Hero } from "@/components/home/hero";
import { SectionHeading } from "@/components/layout/page-hero";
import { Reveal } from "@/components/layout/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { MAPS_DIRECTIONS_URL, SITE, telLink } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";
import { initials } from "@/lib/utils";
import { getFeaturedCourses, getStudentApprovedCourseIds, listCourses, listFaculty, listGallery } from "@/services/content";
import { getSettings } from "@/services/settings";

export const metadata = pageMetadata({
  description: SITE.description,
  path: "/",
});

const WHY_CHOOSE = [
  {
    icon: Award,
    title: "Experienced IT Professionals",
    desc: "Established by IT professionals with over a decade of industry experience who focus on real-world skills.",
  },
  {
    icon: Monitor,
    title: "Practical Computer Training",
    desc: "Balanced classroom instruction and supervised computer lab sessions so you learn by doing.",
  },
  {
    icon: IndianRupee,
    title: "Affordable Course Fees",
    desc: "Transparent, accessible course fee structures starting at ₹1,200 with clear published durations.",
  },
  {
    icon: GraduationCap,
    title: "Multiple Career-Oriented Programs",
    desc: "Certificate and diploma programmes designed for office roles, accounting, design, teaching, and IT.",
  },
  {
    icon: Network,
    title: "Computer Hardware & Networking Training",
    desc: "Card-level hardware maintenance, PC assembly, peripherals, and networking fundamentals.",
  },
  {
    icon: Code2,
    title: "Accounting & Programming Education",
    desc: "Tally, financial accounting, taxation and payroll alongside C and C++ programming foundations.",
  },
];

const LEARNING_AREAS = [
  {
    title: "Computer Applications",
    desc: "Windows, MS Word, Excel, PowerPoint, and internet skills.",
    icon: Laptop,
    tone: "bg-royal-50 text-royal-600",
  },
  {
    title: "Programming",
    desc: "Algorithms, C, C++, and structured problem solving.",
    icon: Code2,
    tone: "bg-navy-50 text-navy-700",
  },
  {
    title: "Hardware & Networking",
    desc: "Card-level hardware, PC assembly, and networking basics.",
    icon: Cpu,
    tone: "bg-saffron-50 text-saffron-700",
  },
  {
    title: "Financial Accounting",
    desc: "Tally, financial accounting, taxation, payroll, and banking.",
    icon: Calculator,
    tone: "bg-green-50 text-green-700",
  },
  {
    title: "Designing & Publishing",
    desc: "PageMaker, CorelDRAW, Photoshop, and AutoCAD 2D+3D.",
    icon: Palette,
    tone: "bg-amber-50 text-amber-700",
  },
  {
    title: "Management & Office Skills",
    desc: "Office management, lab administration, and communication.",
    icon: Briefcase,
    tone: "bg-indigo-50 text-indigo-700",
  },
];

export default async function HomePage() {
  const [settings, featuredCourses, allCourses, gallery, faculty, user] = await Promise.all([
    getSettings(),
    getFeaturedCourses(6),
    listCourses(),
    listGallery(undefined, 6),
    listFaculty(),
    getCurrentUser(),
  ]);

  const approvedIds = user?.role === "student" ? await getStudentApprovedCourseIds(user.id) : [];
  const publishedCount = allCourses.length;
  const popularCourses =
    approvedIds.length > 0
      ? allCourses.filter((c) => approvedIds.includes(c._id))
      : featuredCourses.length
        ? featuredCourses
        : allCourses.slice(0, 6);

  return (
    <>
      <Hero title={settings.home.heroTitle} description={settings.home.heroDescription} />

      {/* Institute Introduction */}
      <section className="section bg-white">
        <div className="container-page grid items-center gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-6">
            <div className="relative grid grid-cols-12 gap-4">
              <div className="col-span-7 overflow-hidden rounded-2xl border shadow-soft">
                <Image
                  src="/images/stock/classroom.jpg"
                  alt="Instructor guiding computer training learners in a classroom"
                  width={1248}
                  height={832}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
              <div className="col-span-5 mt-8 overflow-hidden rounded-2xl border shadow-soft">
                <Image
                  src="/images/stock/hardware.jpg"
                  alt="Hands-on card-level computer hardware assembly practice"
                  width={1248}
                  height={832}
                  className="aspect-[3/4] h-full w-full object-cover"
                />
              </div>
              <div className="col-span-12 rounded-2xl border border-navy-100 bg-surface p-5">
                <p className="font-heading text-sm font-semibold text-navy-900">
                  Private Computer Training Institute — Sidhpura, Kasganj
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Exclusive training centre offering Computer Hardware (Card Level), Networking, Accounting,
                  Programming, Management, and BPO Training Courses.
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-6">
            <p className="eyebrow">
              <span className="h-px w-6 bg-royal-600" aria-hidden />
              About the Institute
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{settings.home.introTitle}</h2>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-[17px]">{settings.home.introText}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-surface p-4">
                <h3 className="font-heading text-sm font-semibold text-navy-900">Training Philosophy</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Clear conceptual teaching paired directly with guided lab practice.
                </p>
              </div>
              <div className="rounded-xl border bg-surface p-4">
                <h3 className="font-heading text-sm font-semibold text-navy-900">Practical Approach</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Focused skill building designed for real workplace and personal computing confidence.
                </p>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/about">
                  Read More <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/contact">Admission Enquiry</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Verified Statistics Section */}
      <section aria-label="Verified Institute Highlights" className="relative overflow-hidden bg-navy-900 py-14 text-white">
        <div className="bg-grid-light pointer-events-none absolute inset-0" />
        <div className="container-page relative grid gap-6 sm:grid-cols-3">
          {[
            { value: String(SITE.founded), label: "Established Year", sub: "Serving learners since 2013" },
            { value: "10+ Years", label: "Promoters' Professional Experience", sub: "Founded by experienced IT professionals" },
            { value: String(publishedCount), label: "Published Training Programs", sub: "Certificates & diplomas with transparent fees" },
          ].map((stat, idx) => (
            <Reveal key={stat.label} delay={idx * 0.08}>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <p className="font-heading text-3xl font-extrabold text-saffron-400 sm:text-4xl">{stat.value}</p>
                <p className="mt-2 font-heading text-base font-semibold text-white">{stat.label}</p>
                <p className="mt-1 text-sm text-navy-200">{stat.sub}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Popular Courses */}
      <section className="section bg-surface">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading
              align="left"
              eyebrow="Training Programmes"
              title="Popular Computer Courses"
              description="Practical, affordable certificate and diploma courses with published durations and fees."
            />
            <Button asChild variant="outline" size="lg" className="self-start md:self-auto">
              <Link href="/courses">
                Explore All Courses <ArrowRight />
              </Link>
            </Button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {popularCourses.map((course, idx) => (
              <Reveal key={course._id} delay={idx * 0.04}>
                <CourseCard course={course} index={idx} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="section bg-white">
        <div className="container-page">
          <SectionHeading
            eyebrow="Why OM SAI INSTITUTE"
            title="Focused on Practical Skills & Trust"
            description="Every course is structured to help learners build real technical capability without high fees."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_CHOOSE.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 0.04}>
                  <div className="h-full rounded-2xl border border-border bg-surface/60 p-6 transition hover:border-royal-200 hover:bg-white hover:shadow-soft">
                    <span className="grid size-12 place-items-center rounded-xl bg-navy-800 text-saffron-400">
                      <Icon className="size-6" aria-hidden />
                    </span>
                    <h3 className="mt-5 font-heading text-lg font-semibold text-navy-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Learning Areas */}
      <section className="section bg-navy-50/50">
        <div className="container-page">
          <SectionHeading
            eyebrow="Learning Areas"
            title="Explore Skills by Discipline"
            description="Choose a learning area to filter matching training programmes."
          />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {LEARNING_AREAS.map((area, idx) => {
              const Icon = area.icon;
              return (
                <Reveal key={area.title} delay={idx * 0.04}>
                  <Link
                    href={`/courses?category=${encodeURIComponent(area.title)}`}
                    className="group flex items-start gap-4 rounded-2xl border bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-royal-300 hover:shadow-lift"
                  >
                    <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${area.tone}`}>
                      <Icon className="size-6" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-heading text-base font-semibold text-navy-900 group-hover:text-royal-600">
                        {area.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">{area.desc}</p>
                    </div>
                    <ArrowRight className="mt-1 size-4 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-royal-600" />
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Campus Diary Preview */}
      {gallery.length > 0 && (
        <section className="section bg-white">
          <div className="container-page">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <SectionHeading
                align="left"
                eyebrow="Campus Diary"
                title="Training Environment & Learning Moments"
                description="Explore our computer laboratories, practical training sessions, and institute gallery."
              />
              <Button asChild variant="outline" size="lg" className="self-start md:self-auto">
                <Link href="/campus-diary">
                  View Campus Diary <ArrowRight />
                </Link>
              </Button>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.slice(0, 6).map((item, idx) => (
                <Reveal key={item._id} delay={idx * 0.04}>
                  <Link
                    href="/campus-diary"
                    className="group relative block overflow-hidden rounded-2xl border bg-slate-100 shadow-soft"
                  >
                    <div className="relative aspect-[4/3]">
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/75 via-navy-950/15 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <Badge variant="accent" className="mb-2">
                          {item.category}
                        </Badge>
                        <h3 className="font-heading text-base font-semibold text-white">{item.title}</h3>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Faculty Preview */}
      <section className="section bg-surface">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading
              align="left"
              eyebrow="Our Faculty"
              title="Meet Our Faculty"
              description="Guidance from dedicated professionals committed to practical computer education."
            />
            <Button asChild variant="outline" size="lg" className="self-start md:self-auto">
              <Link href="/faculty">
                Faculty Directory <ArrowRight />
              </Link>
            </Button>
          </div>

          {faculty.length > 0 ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {faculty.slice(0, 3).map((member, idx) => (
                <Reveal key={member._id} delay={idx * 0.05}>
                  <Link
                    href={`/faculty/${member.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
                  >
                    <div className="flex items-center gap-4">
                      {member.image ? (
                        <Image
                          src={member.image}
                          alt={member.name}
                          width={64}
                          height={64}
                          className="size-16 rounded-2xl object-cover"
                        />
                      ) : (
                        <div className="grid size-16 place-items-center rounded-2xl bg-navy-800 font-heading text-lg font-bold text-saffron-400">
                          {initials(member.name)}
                        </div>
                      )}
                      <div>
                        <h3 className="font-heading text-lg font-semibold text-navy-900 group-hover:text-royal-600">
                          {member.name}
                        </h3>
                        <p className="text-sm font-medium text-royal-600">{member.designation}</p>
                      </div>
                    </div>
                    {member.specialization.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {member.specialization.slice(0, 3).map((s) => (
                          <Badge key={s} variant="default">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {member.biography && (
                      <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{member.biography}</p>
                    )}
                  </Link>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-2xl border border-dashed border-navy-200 bg-white p-8 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <UserRound className="size-6" aria-hidden />
                </span>
                <div>
                  <h3 className="font-heading text-lg font-semibold text-navy-900">
                    Verified Faculty Profiles Managed by Administration
                  </h3>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    We publish only verified instructor profiles entered by the institute administration. Visit the faculty
                    directory for updates or contact our office to speak with a course coordinator.
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" className="mt-4 shrink-0 sm:mt-0">
                <Link href="/contact">Contact Office</Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Call To Action */}
      <section className="relative overflow-hidden bg-navy-900 py-16 text-white sm:py-20">
        <div className="bg-grid-light pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -top-24 right-10 size-[380px] rounded-full bg-royal-600/30 blur-3xl" />
        <div className="container-page relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-saffron-400 uppercase">
              <ShieldCheck className="size-4" aria-hidden /> Admissions Open
            </p>
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{settings.home.ctaTitle}</h2>
            <p className="mt-3 text-base text-navy-100 sm:text-lg">{settings.home.ctaText}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild variant="accent" size="lg">
              <Link href="/courses">
                Explore Courses <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline-light" size="lg">
              <Link href="/contact">Enquire Now</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Contact Preview */}
      <section className="section bg-white">
        <div className="container-page grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading
              align="left"
              eyebrow="Visit Us"
              title="Reach OM SAI INSTITUTE"
              description="Visit our training centre in Sidhpura, Kasganj or call us to discuss courses, timings, and admission."
            />
            <div className="mt-8 space-y-5">
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <MapPin className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy-900">Institute Address</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{settings.contact.address}</p>
                </div>
              </div>
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <Phone className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy-900">Phone Numbers</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {settings.contact.phones.map((p) => (
                      <a key={p} href={telLink(p)} className="text-sm font-medium text-royal-600 hover:underline">
                        {p}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <Mail className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-heading text-sm font-semibold text-navy-900">Email</p>
                  <a href={`mailto:${settings.contact.email}`} className="mt-1 inline-block text-sm font-medium text-royal-600 hover:underline">
                    {settings.contact.email}
                  </a>
                </div>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/contact">Open Contact Form</Link>
              </Button>
              <Button asChild variant="outline">
                <a href={MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                  Get Directions <ExternalLink className="size-4" />
                </a>
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border bg-surface shadow-soft lg:col-span-7">
            <iframe
              title="OM SAI INSTITUTE OF IT & MANAGEMENT Location Map"
              src={settings.contact.mapEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-80 w-full border-0 lg:h-full lg:min-h-[380px]"
            />
          </div>
        </div>
      </section>
    </>
  );
}
