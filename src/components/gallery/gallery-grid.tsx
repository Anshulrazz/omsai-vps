"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ImageOff, Play, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/field";
import { cn, formatDate } from "@/lib/utils";
import type { GalleryDTO } from "@/types";

function youtubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}?autoplay=1` : null;
}

export function GalleryGrid({ items, categories }: { items: GalleryDTO[]; categories: string[] }) {
  const [category, setCategory] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visible = category ? items.filter((i) => i.category === category) : items;
  const activeItem = activeIndex !== null ? visible[activeIndex] ?? null : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setActiveIndex((i) => (i === null ? null : (i + 1) % visible.length));
      if (e.key === "ArrowLeft") setActiveIndex((i) => (i === null ? null : (i - 1 + visible.length) % visible.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, visible.length]);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ImageOff />}
        title="Campus Diary is being updated"
        description="Photographs and highlights from our computer labs, classrooms, and student activities will appear here once published by the institute."
      />
    );
  }

  const embed = activeItem?.mediaType === "video" ? youtubeEmbedUrl(activeItem.videoUrl) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            setCategory("");
            setActiveIndex(null);
          }}
          className={cn(
            "rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm",
            !category
              ? "border-navy-800 bg-navy-800 text-white shadow-sm"
              : "border-border bg-white text-slate-600 hover:border-navy-200 hover:text-navy-800",
          )}
        >
          All ({items.length})
        </button>
        {categories.map((cat) => {
          const count = items.filter((i) => i.category === cat).length;
          if (count === 0) return null;
          const active = category === cat;
          return (
            <button
              type="button"
              key={cat}
              onClick={() => {
                setCategory(active ? "" : cat);
                setActiveIndex(null);
              }}
              className={cn(
                "rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm",
                active
                  ? "border-royal-600 bg-royal-600 text-white shadow-sm"
                  : "border-border bg-white text-slate-600 hover:border-navy-200 hover:text-navy-800",
              )}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<ImageOff />}
          title={`No items in ${category}`}
          description="Select another category to view campus photographs and moments."
        />
      ) : (
        <div className="columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
          {visible.map((item, idx) => (
            <figure
              key={item._id}
              className="group relative break-inside-avoid overflow-hidden rounded-2xl border bg-white shadow-soft transition hover:shadow-lift"
            >
              <button
                type="button"
                onClick={() => setActiveIndex(idx)}
                className="block w-full text-left outline-none"
                aria-label={`Open ${item.title}`}
              >
                <div className="relative overflow-hidden bg-slate-100">
                  <Image
                    src={item.imageUrl}
                    alt={item.title}
                    width={item.width || 1200}
                    height={item.height || 900}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="h-auto w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  {item.mediaType === "video" && (
                    <span className="absolute inset-0 grid place-items-center bg-navy-950/35">
                      <span className="grid size-14 place-items-center rounded-full bg-saffron-500 text-navy-950 shadow-lg">
                        <Play className="ml-0.5 size-6 fill-current" />
                      </span>
                    </span>
                  )}
                  <span className="absolute top-3 left-3">
                    <Badge variant="default" className="bg-white/95 backdrop-blur">
                      {item.category}
                    </Badge>
                  </span>
                </div>
                <figcaption className="p-4">
                  <h3 className="font-heading text-base font-semibold text-navy-900">{item.title}</h3>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  )}
                  <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400">
                    <CalendarDays className="size-3.5" aria-hidden />
                    {formatDate(item.uploadedAt)}
                  </p>
                </figcaption>
              </button>
            </figure>
          ))}
        </div>
      )}

      <Dialog open={activeItem !== null} onOpenChange={(o) => !o && setActiveIndex(null)}>
        <DialogContent hideClose className="max-w-4xl overflow-hidden border-0 bg-navy-950 p-0 text-white">
          <DialogTitle className="sr-only">{activeItem?.title ?? "Gallery item"}</DialogTitle>
          {activeItem && (
            <div className="relative flex flex-col">
              <DialogClose className="absolute top-3 right-3 z-20 rounded-full bg-black/55 p-2 text-white transition hover:bg-black/80">
                <X className="size-5" />
                <span className="sr-only">Close lightbox</span>
              </DialogClose>

              <div className="relative flex min-h-[300px] items-center justify-center bg-black">
                {embed ? (
                  <iframe
                    src={embed}
                    title={activeItem.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="aspect-video w-full"
                  />
                ) : (
                  <Image
                    src={activeItem.imageUrl}
                    alt={activeItem.title}
                    width={activeItem.width || 1280}
                    height={activeItem.height || 960}
                    className="max-h-[72dvh] w-auto object-contain"
                  />
                )}

                {visible.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((i) => (i === null ? 0 : (i - 1 + visible.length) % visible.length))}
                      aria-label="Previous item"
                      className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2.5 text-white transition hover:bg-black/80"
                    >
                      <ChevronLeft className="size-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((i) => (i === null ? 0 : (i + 1) % visible.length))}
                      aria-label="Next item"
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2.5 text-white transition hover:bg-black/80"
                    >
                      <ChevronRight className="size-5" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="accent">{activeItem.category}</Badge>
                    <span className="text-xs text-navy-300">{formatDate(activeItem.uploadedAt)}</span>
                  </div>
                  <h4 className="mt-1.5 font-heading text-lg font-semibold text-white">{activeItem.title}</h4>
                  {activeItem.description && <p className="mt-1 text-sm text-navy-200">{activeItem.description}</p>}
                </div>
                {visible.length > 1 && activeIndex !== null && (
                  <span className="shrink-0 text-xs text-navy-300">
                    {activeIndex + 1} / {visible.length}
                  </span>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
