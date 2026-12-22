import type { Metadata } from "next";
import { SITE } from "@/lib/site";

/**
 * Per-page metadata. The document title is intentionally identical on every
 * page ("OM SAI INSTITUTE OF IT & MANAGEMENT"); descriptions and canonical
 * URLs are page-specific.
 */
export function pageMetadata({
  description,
  path,
  image = "/images/stock/hero-computer-lab.jpg",
  noIndex = false,
}: {
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
}): Metadata {
  return {
    title: SITE.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SITE.name,
      title: SITE.name,
      description,
      url: path,
      images: [{ url: image, width: 1152, height: 864, alt: SITE.name }],
    },
    twitter: { card: "summary_large_image", title: SITE.name, description, images: [image] },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
