import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, Briefcase, GraduationCap, UserRound } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/field";
import { pageMetadata } from "@/lib/seo";
import { initials } from "@/lib/utils";
import { listFaculty } from "@/services/content";

export const metadata = pageMetadata({
  description:
    "Meet the faculty at OM SAI INSTITUTE OF IT & MANAGEMENT — dedicated professionals committed to practical computer education.",
  path: "/faculty",
});

export default async function FacultyPage() {
  const faculty = await listFaculty();

  return (
    <>
      <PageHero
        eyebrow="Faculty Directory"
        title="Meet Our Faculty"
        description="Learn with guidance from dedicated professionals committed to practical computer education."
        crumbs={[{ label: "Faculty" }]}
      />

      <section className="section bg-surface">
        <div className="container-page">
          {faculty.length === 0 ? (
            <EmptyState
              icon={<UserRound />}
              title="Faculty Directory Managed by Institute Administration"
              description="Verified faculty profiles, qualifications, and areas of specialization are published here directly by the institute administrator."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button asChild variant="accent">
                    <Link href="/courses">Explore Courses</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/contact">Contact the Institute</Link>
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {faculty.map((member) => (
                <article
                  key={member._id}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:border-royal-200 hover:shadow-lift"
                >
                  <div className="flex items-center gap-4">
                    {member.image ? (
                      <Image
                        src={member.image}
                        alt={member.name}
                        width={76}
                        height={76}
                        className="size-[76px] shrink-0 rounded-2xl object-cover"
                      />
                    ) : (
                      <div className="grid size-[76px] shrink-0 place-items-center rounded-2xl bg-navy-800 font-heading text-xl font-bold text-saffron-400">
                        {initials(member.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg font-bold text-navy-900">
                        <Link href={`/faculty/${member.slug}`} className="after:absolute after:inset-0">
                          {member.name}
                        </Link>
                      </h2>
                      <p className="text-sm font-medium text-royal-600">{member.designation}</p>
                    </div>
                  </div>

                  <dl className="mt-5 space-y-2 rounded-xl bg-surface p-4 text-sm">
                    {member.qualification && (
                      <div className="flex items-center gap-2 text-slate-700">
                        <GraduationCap className="size-4 shrink-0 text-navy-600" aria-hidden />
                        <span className="truncate">{member.qualification}</span>
                      </div>
                    )}
                    {member.experience && (
                      <div className="flex items-center gap-2 text-slate-700">
                        <Briefcase className="size-4 shrink-0 text-navy-600" aria-hidden />
                        <span>{member.experience}</span>
                      </div>
                    )}
                  </dl>

                  {member.specialization.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {member.specialization.map((s) => (
                        <Badge key={s} variant="default">
                          <Award className="size-3" aria-hidden />
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {member.biography && (
                    <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {member.biography}
                    </p>
                  )}

                  <span className="mt-5 inline-flex items-center gap-1.5 font-heading text-sm font-semibold text-navy-800 group-hover:text-royal-600">
                    View Profile <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
