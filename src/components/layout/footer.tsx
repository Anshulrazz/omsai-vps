import Link from "next/link";
import { MapPin, Phone, Mail, Globe, ArrowUpRight } from "lucide-react";
import { NAV_LINKS, SITE, telLink } from "@/lib/site";
import type { SiteSettingsDTO } from "@/types";
import { Logo } from "./logo";
import { FacebookIcon, InstagramIcon, LinkedinIcon, XIcon, YoutubeIcon } from "./brand-icons";

const POPULAR = [
  { href: "/courses/adca", label: "ADCA" },
  { href: "/courses/dca", label: "DCA" },
  { href: "/courses/cca", label: "CCA" },
  { href: "/courses/dchn", label: "DCHN" },
  { href: "/courses/financial-accounting", label: "Financial Accounting" },
];

export function Footer({ settings }: { settings: SiteSettingsDTO }) {
  const { contact, social } = settings;
  const socials = [
    { href: social.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: social.instagram, label: "Instagram", Icon: InstagramIcon },
    { href: social.youtube, label: "YouTube", Icon: YoutubeIcon },
    { href: social.linkedin, label: "LinkedIn", Icon: LinkedinIcon },
    { href: social.x, label: "X", Icon: XIcon },
  ].filter((s) => s.href);

  return (
    <footer className="relative overflow-hidden bg-navy-950 text-navy-100">
      <div className="bg-grid-light pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute -top-40 right-0 size-[520px] rounded-full bg-royal-600/20 blur-3xl" />
      <div className="container-page relative grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-12 lg:py-20">
        <div className="lg:col-span-4">
          <Logo light />
          <p className="mt-5 font-heading text-[15px] font-semibold text-white">{SITE.name}</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-navy-200">{SITE.tagline}</p>
          {socials.length > 0 && (
            <div className="mt-6 flex gap-2.5">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-navy-100 transition hover:border-saffron-400 hover:text-saffron-400"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          )}
        </div>

        <FooterCol title="Quick Links" className="lg:col-span-2">
          {NAV_LINKS.map((l) => (
            <FooterLink key={l.href} href={l.href}>{l.label}</FooterLink>
          ))}
          <FooterLink href="/login?role=faculty">Faculty Login</FooterLink>
        </FooterCol>

        <FooterCol title="Popular Courses" className="lg:col-span-2">
          {POPULAR.map((l) => (
            <FooterLink key={l.href} href={l.href}>{l.label}</FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="Contact" className="lg:col-span-4">
          <li className="flex gap-3 text-sm leading-relaxed text-navy-200">
            <MapPin className="mt-0.5 size-4 shrink-0 text-saffron-400" aria-hidden />
            <address className="not-italic">{contact.address}</address>
          </li>
          <li className="flex gap-3 text-sm">
            <Phone className="mt-0.5 size-4 shrink-0 text-saffron-400" aria-hidden />
            <span className="flex flex-col gap-1">
              {contact.phones.map((p) => (
                <a key={p} href={telLink(p)} className="text-navy-200 transition hover:text-white">{p}</a>
              ))}
            </span>
          </li>
          <li className="flex gap-3 text-sm">
            <Mail className="mt-0.5 size-4 shrink-0 text-saffron-400" aria-hidden />
            <a href={`mailto:${contact.email}`} className="break-all text-navy-200 transition hover:text-white">{contact.email}</a>
          </li>
          <li className="flex gap-3 text-sm">
            <Globe className="mt-0.5 size-4 shrink-0 text-saffron-400" aria-hidden />
            <span className="text-navy-200">{SITE.displayUrl}</span>
          </li>
        </FooterCol>
      </div>

      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-center text-[13px] text-navy-300 sm:flex-row sm:text-left">
          <p>© 2026 {SITE.name}. All Rights Reserved.</p>
          <div className="flex gap-5">
            <Link href="/privacy-policy" className="transition hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="transition hover:text-white">Terms &amp; Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <h2 className="font-heading text-sm font-semibold tracking-wide text-white uppercase">{title}</h2>
      <span className="mt-3 block h-0.5 w-8 rounded-full bg-saffron-500" />
      <ul className="mt-5 space-y-3">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="group inline-flex items-center gap-1 text-sm text-navy-200 transition hover:text-white">
        {children}
        <ArrowUpRight className="size-3 opacity-0 transition group-hover:opacity-100" aria-hidden />
      </Link>
    </li>
  );
}
