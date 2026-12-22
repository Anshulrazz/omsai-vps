import { GalleryGrid } from "@/components/gallery/gallery-grid";
import { PageHero } from "@/components/layout/page-hero";
import { pageMetadata } from "@/lib/seo";
import { listGallery } from "@/services/content";
import { getSettings } from "@/services/settings";

export const metadata = pageMetadata({
  description:
    "Campus Diary — moments of learning across computer labs, classrooms, practical sessions, and student activities at OM SAI INSTITUTE OF IT & MANAGEMENT.",
  path: "/campus-diary",
});

export default async function CampusDiaryPage() {
  const [items, settings] = await Promise.all([listGallery(), getSettings()]);

  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title="Campus Diary — Moments of Learning"
        description="Explore our computer laboratory, classroom sessions, practical training exercises, and institute gallery."
        crumbs={[{ label: "Campus Diary" }]}
      />

      <section className="section bg-surface">
        <div className="container-page">
          <GalleryGrid items={items} categories={settings.galleryCategories} />
        </div>
      </section>
    </>
  );
}
