"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PdfViewerModal({
  open,
  onOpenChange,
  title,
  viewUrl,
  downloadUrl,
  allowDownload,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  viewUrl: string;
  downloadUrl?: string | null;
  allowDownload: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [fullscreen, setFullscreen] = useState(false);

  const toolbarFlag = allowDownload ? "" : "&toolbar=0&navpanes=0";
  const srcUrl = `${viewUrl}#page=${page}&zoom=${zoom}${toolbarFlag}`;

  async function toggleFullscreen() {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setFullscreen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl p-4 sm:p-6">
        <DialogHeader className="mb-3">
          <DialogTitle className="truncate">{title}</DialogTitle>
          <DialogDescription>In-browser PDF Reader — OM SAI INSTITUTE Learning Resources</DialogDescription>
        </DialogHeader>

        <div ref={containerRef} className="flex flex-col overflow-hidden rounded-2xl border bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-navy-950 px-3 py-2 text-white">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-white hover:bg-white/10"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <span>Page</span>
                <input
                  type="number"
                  min={1}
                  value={page}
                  onChange={(e) => setPage(Math.max(1, Number.parseInt(e.target.value || "1", 10) || 1))}
                  className="h-7 w-14 rounded-md border border-white/20 bg-white/10 px-1.5 text-center text-xs text-white outline-none focus:border-saffron-400"
                  aria-label="Page number"
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-white hover:bg-white/10"
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-white hover:bg-white/10"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                aria-label="Zoom out"
              >
                <ZoomOut className="size-4" />
              </Button>
              <span className="w-12 text-center text-xs font-semibold">{zoom}%</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-white hover:bg-white/10"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                aria-label="Zoom in"
              >
                <ZoomIn className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-white hover:bg-white/10"
                onClick={() => void toggleFullscreen()}
                aria-label="Toggle fullscreen"
              >
                {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </Button>
              {allowDownload && downloadUrl && (
                <Button asChild variant="accent" size="sm" className="ml-1 h-8">
                  <a href={downloadUrl}>
                    <Download className="size-3.5" /> Download
                  </a>
                </Button>
              )}
              <Button asChild variant="ghost" size="sm" className="h-8 text-xs text-white hover:bg-white/10">
                <a href={viewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-3.5" /> Open Tab
                </a>
              </Button>
            </div>
          </div>

          <iframe
            key={srcUrl}
            src={srcUrl}
            title={title}
            className="h-[62dvh] w-full border-0 bg-slate-800 sm:h-[70dvh]"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
