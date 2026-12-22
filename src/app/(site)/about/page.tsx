import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Briefcase,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  Laptop,
  Lightbulb,
  Network,
  Palette,
  Target,
} from "lucide-react";
import { PageHero, SectionHeading } from "@/components/layout/page-hero";
import { Reveal } from "@/components/layout/reveal";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getSettings } from "@/services/settings";

export const metadata = pageMetadata({
  description:
    "About OM SAI INSTITUTE OF IT & MANAGEMENT — established in 2013 in Sidhpura, Kasganj to deliver quality, affordable, and practical computer education.",
  path: "/about",
});

const TRAINING_AREAS = [
  { title: "Computer Hardware (Card Level)", desc: "PC assembly, motherboard diagnostics, peripheral installation, and maintenance.", icon: Cpu },
  { title: "Networking", desc: "Network topologies, cabling, IP addressing, resource sharing, and fundamentals.", icon: Network },
  { title: "Financial Accounting", desc: "Tally, accounting principles, taxation, payroll, and cost accountancy.", icon: Calculator },
  { title: "Programming", desc: "Algorithmic thinking, programming fundamentals, C, and object-oriented C++.", icon: Code2 },
  { title: "Desktop Publishing & AutoCAD", desc: "PageMaker, CorelDRAW, Photoshop, and Civil/Mechanical 2D+3D drafting.", icon: Palette },
  { title: "Management & BPO Training", desc: "Office productivity, documentation, communication skills, and workplace readiness.", icon: Briefcase },
];

export default async function AboutPage() {
  const settings = await getSettings();
  const { about } = settings;

  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Practical, Affordable Computer Education Since 2013"
        description={about.introduction}
        crumbs={[{ label: "About" }]}
      />

      {/* Our Story & Establishment in 2013 */}
      <section className="section bg-white">
        <div className="container-page grid items-center gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-6">
            <p className="eyebrow">
              <span className="h-px w-6 bg-royal-600" aria-hidden />
              Our Story
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Established in {SITE.founded} by Experienced IT Professionals</h2>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-[17px]">{about.story}</p>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{about.founders}</p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-navy-100 bg-navy-50/70 p-5">
                <p className="font-heading text-3xl font-extrabold text-navy-900">2013</p>
                <p className="mt-1 text-sm font-medium text-navy-700">Year Established in Kasganj, U.P.</p>
              </div>
              <div className="rounded-2xl border border-saffron-200 bg-saffron-50/70 p-5">
                <p className="font-heading text-3xl font-extrabold text-saffron-700">10+ Years</p>
                <p className="mt-1 text-sm font-medium text-navy-800">Founders&apos; IT Industry Experience</p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border shadow-soft sm:col-span-2">
                <Image
                  src="/images/stock/hero-computer-lab.jpg"
                  alt="Guided practical training inside the computer lab"
                  width={1152}
                  height={864}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border shadow-soft">
                <Image
                  src="/images/stock/accounting.jpg"
                  alt="Computerised accounting and spreadsheet practice"
                  width={1248}
                  height={832}
                  className="aspect-[3/2] w-full object-cover"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border shadow-soft">
                <Image
                  src="/images/stock/hardware.jpg"
                  alt="Hardware assembly and maintenance training"
                  width={1248}
                  height={832}
                  className="aspect-[3/2] w-full object-cover"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="section bg-surface">
        <div className="container-page grid gap-6 md:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-2xl border bg-white p-8 shadow-soft">
              <span className="grid size-12 place-items-center rounded-xl bg-royal-50 text-royal-600">
                <Target className="size-6" aria-hidden />
              </span>
              <h2 className="mt-5 text-2xl font-bold text-navy-900">Our Mission</h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">{about.mission}</p>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="h-full rounded-2xl border bg-white p-8 shadow-soft">
              <span className="grid size-12 place-items-center rounded-xl bg-saffron-50 text-saffron-600">
                <Lightbulb className="size-6" aria-hidden />
              </span>
              <h2 className="mt-5 text-2xl font-bold text-navy-900">Our Vision</h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">{about.vision}</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Training Philosophy */}
      <section className="section bg-white">
        <div className="container-page grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading
              align="left"
              eyebrow="How We Teach"
              title="Our Training Philosophy"
              description={about.philosophy}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              { title: "Private Computer Training Institute", text: "Dedicated skill-focused certificate and diploma programmes tailored for learners in and around Kasganj." },
              { title: "Hands-On Lab Focus", text: "Concepts explained clearly in class and reinforced immediately through practical computer exercises." },
              { title: "Transparent, Affordable Fees", text: "Published fees starting from ₹1,200 with straightforward programme durations." },
              { title: "Structured Syllabi", text: "Each course covers relevant subject modules — from office essentials to hardware, Tally, C++, and AutoCAD." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border bg-surface p-5">
                <CheckCircle2 className="size-5 text-success" aria-hidden />
                <h3 className="mt-3 font-heading text-base font-semibold text-navy-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Training Areas */}
      <section className="section bg-navy-50/50">
        <div className="container-page">
          <SectionHeading
            eyebrow="Our Training Areas"
            title="Exclusive Training Centre Across Core IT Disciplines"
            description="Focused training tracks designed to build practical competence."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TRAINING_AREAS.map((area, idx) => {
              const Icon = area.icon;
              return (
                <Reveal key={area.title} delay={idx * 0.04}>
                  <div className="h-full rounded-2xl border bg-white p-6 shadow-soft">
                    <span className="grid size-12 place-items-center rounded-xl bg-navy-800 text-saffron-400">
                      <Icon className="size-6" aria-hidden />
                    </span>
                    <h3 className="mt-5 font-heading text-lg font-semibold text-navy-900">{area.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{area.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Choose OM SAI INSTITUTE + CTA */}
      <section className="section bg-navy-900 text-white">
        <div className="container-page flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-saffron-400 uppercase">
              <Award className="size-4" aria-hidden /> Why Choose OM SAI INSTITUTE
            </span>
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
              Ready to Start Learning Practical Computer Skills?
            </h2>
            <p className="mt-3 text-base text-navy-100">
              Explore our ten published courses or visit our Sidhpura, Kasganj centre for guidance on selecting the right
              programme.
            </p>
            <ul className="mt-5 grid gap-2 text-sm text-navy-100 sm:grid-cols-2">
              {[
                "Founded in 2013",
                "10+ Years Promoter IT Experience",
                "Published Fees & Durations",
                "Practical Hardware & Software Labs",
              ].map((pt) => (
                <li key={pt} className="flex items-center gap-2">
                  <Laptop className="size-4 text-saffron-400" aria-hidden /> {pt}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild variant="accent" size="lg">
              <Link href="/courses">
                Browse Courses <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline-light" size="lg">
              <Link href="/contact">Contact Us</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
