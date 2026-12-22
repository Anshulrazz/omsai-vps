import Link from "next/link";
import { ArrowRight, Clock, IndianRupee } from "lucide-react";
import type { CourseDTO } from "@/types";
import { durationLabel, feeRange } from "@/lib/utils";
import { CourseIcon } from "./course-icon";

export function CourseCard({ course, index = 0 }: { course: CourseDTO; index?: number }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-royal-200 hover:shadow-lift">
      <span className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-royal-50 transition-transform duration-500 group-hover:scale-125" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <CourseIcon icon={course.icon} tone={index} />
        <span className="rounded-full border border-saffron-200 bg-saffron-50 px-2.5 py-1 font-heading text-[11px] font-semibold tracking-wide text-saffron-700">
          {course.code}
        </span>
      </div>
      <p className="relative mt-5 text-xs font-semibold tracking-wide text-royal-600 uppercase">{course.category}</p>
      <h3 className="mt-1.5 text-lg leading-snug font-semibold">
        <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 after:z-10">
          {course.title}
        </Link>
      </h3>
      <p className="relative mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{course.shortDescription}</p>
      <dl className="relative mt-5 grid grid-cols-2 gap-3 rounded-xl bg-surface p-3.5 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="size-3.5" aria-hidden /> Duration
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-800">{durationLabel(course.durationOptions)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-slate-500">
            <IndianRupee className="size-3.5" aria-hidden /> Fee
          </dt>
          <dd className="mt-0.5 font-semibold text-navy-800">{feeRange(course.durationOptions)}</dd>
        </div>
      </dl>
      <Link
        href={`/courses/${course.slug}`}
        className="relative z-20 mt-5 inline-flex items-center gap-1.5 font-heading text-sm font-semibold text-navy-800 transition-colors group-hover:text-royal-600"
      >
        View Details <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    </article>
  );
}
