import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, Briefcase, GraduationCap } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { initials } from "@/lib/utils";
import { getFacultyBySlug } from "@/services/content";

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const member = await getFacultyBySlug(slug);
  return pageMetadata({
    description: member
      ? `${member.name}, ${member.designation} at ${SITE.name}.`
      : `Faculty directory at ${SITE.name}.`,
    path: `/faculty/${slug}`,
  });
}

export default async function FacultyProfilePage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const member = await getFacultyBySlug(slug);
  if (!member) notFound();

  return (
    <>
      <PageHero
        eyebrow="Faculty Profile"
        title={member.name}
        description={member.designation}
        crumbs={[{ label: "Faculty", href: "/faculty" }, { label: member.name }]}
      />

      <section className="section bg-surface">
        <div className="container-page max-w-4xl">
          <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-10">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              {member.image ? (
                <Image
                  src={member.image}
                  alt={member.name}
                  width={120}
                  height={120}
                  className="size-28 rounded-2xl object-cover shadow-soft"
                />
              ) : (
                <div className="grid size-28 place-items-center rounded-2xl bg-navy-800 font-heading text-3xl font-bold text-saffron-400">
                  {initials(member.name)}
                </div>
              )}
              <div>
                <h2 className="text-2xl font-bold text-navy-900">{member.name}</h2>
                <p className="mt-1 text-base font-medium text-royal-600">{member.designation}</p>
                <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                  {member.qualification && (
                    <span className="flex items-center gap-1.5">
                      <GraduationCap className="size-4 text-navy-700" aria-hidden />
                      {member.qualification}
                    </span>
                  )}
                  {member.experience && (
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="size-4 text-navy-700" aria-hidden />
                      {member.experience}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {member.specialization.length > 0 && (
              <div className="mt-8 border-t pt-6">
                <h3 className="font-heading text-sm font-semibold tracking-wide text-slate-500 uppercase">
                  Areas of Specialization
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {member.specialization.map((s) => (
                    <Badge key={s} variant="default" className="px-3 py-1">
                      <Award className="size-3.5" aria-hidden />
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {member.biography && (
              <div className="mt-8 border-t pt-6">
                <h3 className="font-heading text-lg font-semibold text-navy-900">Biography</h3>
                <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-slate-600">{member.biography}</p>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-6">
              <Link
                href="/faculty"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-royal-600"
              >
                <ArrowLeft className="size-4" /> All Faculty Members
              </Link>
              <Button asChild variant="accent">
                <Link href="/courses">Explore Courses</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
