import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { getCurrentUser } from "@/lib/auth/session";
import { SITE } from "@/lib/site";
import { getSettings } from "@/services/settings";

// Public content is managed from the admin dashboard and stored in MongoDB,
// so pages are rendered per request to always reflect the latest content.
export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser()]);
  const sameAs = Object.values(settings.social).filter(Boolean);
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: SITE.name,
    url: SITE.url,
    foundingDate: String(SITE.founded),
    description: SITE.description,
    email: settings.contact.email,
    telephone: settings.contact.phones,
    address: {
      "@type": "PostalAddress",
      streetAddress: `${SITE.address.line1}, ${SITE.address.locality}`,
      addressLocality: SITE.address.city,
      addressRegion: SITE.address.state,
      postalCode: SITE.address.pin,
      addressCountry: "IN",
    },
    ...(sameAs.length ? { sameAs } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-navy-800 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <AnnouncementBar announcement={settings.announcement} />
      <Navbar user={user ? { fullName: user.fullName, role: user.role } : null} phone={settings.contact.phones[0] ?? ""} />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <Footer settings={settings} />
      <WhatsAppButton number={settings.contact.whatsapp} />
    </>
  );
}
