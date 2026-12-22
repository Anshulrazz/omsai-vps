import Link from "next/link";
import { Megaphone, ArrowRight } from "lucide-react";
import type { SiteSettingsDTO } from "@/types";

export function AnnouncementBar({ announcement }: { announcement: SiteSettingsDTO["announcement"] }) {
  if (!announcement.enabled || !announcement.text) return null;
  return (
    <div className="relative overflow-hidden bg-navy-900 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_120%_at_50%_0%,rgba(37,99,235,0.35),transparent)]" />
      <div className="container-page relative flex min-h-10 flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center text-[13px]">
        <span className="flex items-center gap-2 font-medium">
          <Megaphone className="size-3.5 shrink-0 text-saffron-400" aria-hidden />
          {announcement.text}
        </span>
        {announcement.linkLabel && announcement.linkHref && (
          <Link
            href={announcement.linkHref}
            className="group inline-flex items-center gap-1 font-semibold text-saffron-300 underline-offset-4 hover:underline"
          >
            {announcement.linkLabel}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
