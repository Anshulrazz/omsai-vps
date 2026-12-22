/**
 * Static institute identity. Editable runtime values (announcement, contact
 * details, social links, business hours) live in the SiteSettings collection
 * and fall back to these defaults when the database has no settings document.
 */
export const SITE = {
  name: "OM SAI INSTITUTE OF IT & MANAGEMENT",
  shortName: "OM SAI INSTITUTE",
  tagline: "Practical Computer Education Since 2013.",
  founded: 2013,
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://www.omsaieducation.co.in",
  displayUrl: "www.omsaieducation.co.in",
  email: "info@omsaieducation.co.in",
  phones: ["+91-9719273401", "+91-9758125823"],
  whatsapp: "919719273401",
  address: {
    line1: "Lala Sohan Lal Market, Amanpur Road",
    locality: "Sidhpura",
    city: "Kasganj",
    state: "Uttar Pradesh",
    country: "India",
    pin: "207246",
  },
  description:
    "OM SAI INSTITUTE OF IT & MANAGEMENT, Kasganj — practical and affordable computer training in Computer Applications, Hardware & Networking, Accounting, Programming, Desktop Publishing and AutoCAD since 2013.",
} as const;

export const FULL_ADDRESS = `${SITE.address.line1}, ${SITE.address.locality}, ${SITE.address.city}, ${SITE.address.state}, ${SITE.address.country} — ${SITE.address.pin}`;

export const WHATSAPP_MESSAGE =
  "Hello OM SAI INSTITUTE, I would like to know more about your computer training courses and admission process.";

export function whatsappLink(number: string = SITE.whatsapp, message = WHATSAPP_MESSAGE) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export const MAPS_QUERY = encodeURIComponent(
  "Lala Sohan Lal Market, Amanpur Road, Sidhpura, Kasganj, Uttar Pradesh 207246",
);
export const MAPS_EMBED_URL = `https://www.google.com/maps?q=${MAPS_QUERY}&output=embed`;
export const MAPS_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${MAPS_QUERY}`;

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/courses", label: "Courses" },
  { href: "/campus-diary", label: "Campus Diary" },
  { href: "/faculty", label: "Faculty" },
  { href: "/contact", label: "Contact" },
] as const;

export const COURSE_CATEGORIES = [
  "Computer Applications",
  "Programming",
  "Hardware & Networking",
  "Financial Accounting",
  "Designing & Publishing",
  "Management & Office Skills",
] as const;

export const GALLERY_CATEGORIES = [
  "Computer Lab",
  "Classroom",
  "Practical Training",
  "Student Activities",
  "Events",
  "Institute Gallery",
] as const;

export const APPLICATION_STATUSES = ["pending", "under-review", "approved", "rejected", "cancelled"] as const;
export const ENQUIRY_STATUSES = ["pending", "contacted", "resolved"] as const;
