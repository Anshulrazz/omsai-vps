import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Interior page hero with breadcrumb. */
export function PageHero({
  eyebrow,
  title,
  description,
  crumbs,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  crumbs: { label: string; href?: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-navy-900 text-white">
      <div className="bg-grid-light pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-24 -right-24 size-[420px] rounded-full bg-royal-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 left-10 size-[320px] rounded-full bg-saffron-500/15 blur-3xl" />
      <div className="container-page relative py-14 sm:py-20">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-navy-200">
            <li>
              <Link href="/" className="transition hover:text-white">Home</Link>
            </li>
            {crumbs.map((c) => (
              <li key={c.label} className="flex items-center gap-1.5">
                <ChevronRight className="size-3.5 opacity-60" aria-hidden />
                {c.href ? (
                  <Link href={c.href} className="transition hover:text-white">{c.label}</Link>
                ) : (
                  <span aria-current="page" className="text-white">{c.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {eyebrow && <p className="eyebrow mt-8 text-saffron-400">{eyebrow}</p>}
        <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-bold text-white sm:text-4xl lg:text-5xl">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-100 sm:text-lg">{description}</p>}
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className = "",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div className={`${align === "center" ? "mx-auto text-center" : ""} max-w-2xl ${className}`}>
      {eyebrow && (
        <p className="eyebrow">
          <span className="h-px w-6 bg-royal-600" aria-hidden />
          {eyebrow}
        </p>
      )}
      <h2 className="mt-3 text-[28px] leading-tight font-bold sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-[17px]">{description}</p>}
    </div>
  );
}
