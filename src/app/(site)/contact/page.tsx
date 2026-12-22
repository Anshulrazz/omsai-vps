import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { EnquiryForm } from "@/components/forms/enquiry-form";
import { WhatsAppIcon } from "@/components/layout/brand-icons";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { MAPS_DIRECTIONS_URL, telLink, whatsappLink } from "@/lib/site";
import { getCourseOptions } from "@/services/content";
import { getSettings } from "@/services/settings";

export const metadata = pageMetadata({
  description:
    "Contact OM SAI INSTITUTE OF IT & MANAGEMENT, Lala Sohan Lal Market, Amanpur Road, Sidhpura, Kasganj, Uttar Pradesh — 207246.",
  path: "/contact",
});

export default async function ContactPage() {
  const [settings, courses] = await Promise.all([getSettings(), getCourseOptions()]);
  const { contact, businessHours } = settings;

  return (
    <>
      <PageHero
        eyebrow="Contact Us"
        title="Get in Touch With OM SAI INSTITUTE"
        description="Have questions about admissions, course fees, durations, or batch timings? Reach us by phone, WhatsApp, email, or the enquiry form below."
        crumbs={[{ label: "Contact" }]}
      />

      <section className="section bg-surface">
        <div className="container-page grid gap-10 lg:grid-cols-12">
          {/* Contact Information */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
              <h2 className="text-xl font-bold text-navy-900">Institute Contact Details</h2>
              <div className="mt-6 space-y-5">
                <div className="flex gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <MapPin className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-heading text-sm font-semibold text-navy-900">Address</p>
                    <address className="mt-1 text-sm leading-relaxed text-muted-foreground not-italic">
                      {contact.address}
                    </address>
                  </div>
                </div>

                <div className="flex gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Phone className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-heading text-sm font-semibold text-navy-900">Phone Numbers</p>
                    <ul className="mt-1 space-y-1">
                      {contact.phones.map((p) => (
                        <li key={p}>
                          <a href={telLink(p)} className="text-sm font-medium text-royal-600 hover:underline">
                            {p}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Mail className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-heading text-sm font-semibold text-navy-900">Email</p>
                    <a href={`mailto:${contact.email}`} className="mt-1 inline-block text-sm font-medium text-royal-600 hover:underline">
                      {contact.email}
                    </a>
                  </div>
                </div>
              </div>

              <div className="mt-7 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <Button asChild variant="default">
                  <a href={telLink(contact.phones[0] ?? "+919719273401")}>
                    <Phone /> Call Now
                  </a>
                </Button>
                <Button asChild variant="outline" className="border-green-200 text-green-700 hover:bg-green-50">
                  <a href={whatsappLink(contact.whatsapp)} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="size-4 text-[#25D366]" /> WhatsApp
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href={`mailto:${contact.email}`}>
                    <Mail /> Email Us
                  </a>
                </Button>
              </div>
            </div>

            {businessHours.length > 0 && (
              <div className="rounded-2xl border bg-white p-6 shadow-soft">
                <h3 className="flex items-center gap-2 font-heading text-lg font-bold text-navy-900">
                  <Clock className="size-5 text-saffron-600" aria-hidden /> Business Hours
                </h3>
                <dl className="mt-4 divide-y text-sm">
                  {businessHours.map((b) => (
                    <div key={b.day} className="flex justify-between py-2.5">
                      <dt className="font-medium text-navy-800">{b.day}</dt>
                      <dd className="text-muted-foreground">{b.hours}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border bg-white shadow-soft">
              <iframe
                title="OM SAI INSTITUTE Location"
                src={contact.mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-64 w-full border-0"
              />
              <div className="flex items-center justify-between border-t px-5 py-3.5">
                <span className="text-xs font-medium text-muted-foreground">Sidhpura, Kasganj (U.P.) — 207246</span>
                <a
                  href={MAPS_DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 hover:underline"
                >
                  Open in Maps <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Enquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border bg-white p-6 shadow-soft sm:p-8">
              <h2 className="text-2xl font-bold text-navy-900">Send an Enquiry</h2>
              <p className="mt-2 mb-6 text-sm text-muted-foreground">
                Fill out the form below with your contact details and the course you are interested in.
              </p>
              <EnquiryForm courses={courses} source="contact" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
