"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function VideoPlayerModal({
  open,
  onOpenChange,
  title,
  viewUrl,
  embedVideoUrl,
  downloadUrl,
  allowDownload,
  lastWatchSeconds = 0,
  onProgressEvent,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  viewUrl?: string | null;
  embedVideoUrl?: string | null;
  downloadUrl?: string | null;
  allowDownload: boolean;
  lastWatchSeconds?: number;
  onProgressEvent?: (action: "VideoStarted" | "VideoCompleted", watchSeconds: number, durationSeconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [speed, setSpeed] = useState(1);
  const startedRef = useRef(false);

  useEffect(() => {
    startedRef.current = false;
  }, [title, viewUrl]);

  function changeSpeed(rate: number) {
    setSpeed(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-4 sm:p-6">
        <DialogHeader className="mb-3">
          <DialogTitle className="truncate">{title}</DialogTitle>
          <DialogDescription>Video Learning Player — OM SAI INSTITUTE</DialogDescription>
        </DialogHeader>

        <div className="overflow-hidden rounded-2xl border bg-black">
          {embedVideoUrl ? (
            <div className="aspect-video w-full">
              <iframe
                src={embedVideoUrl}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="size-full border-0"
              />
            </div>
          ) : viewUrl ? (
            <video
              ref={videoRef}
              src={viewUrl}
              controls
              playsInline
              controlsList={allowDownload ? undefined : "nodownload"}
              onContextMenu={(e) => {
                if (!allowDownload) e.preventDefault();
              }}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (lastWatchSeconds > 2 && lastWatchSeconds < (v.duration || 0) - 3) {
                  v.currentTime = lastWatchSeconds;
                }
                v.playbackRate = speed;
              }}
              onPlay={(e) => {
                if (!startedRef.current) {
                  startedRef.current = true;
                  onProgressEvent?.("VideoStarted", Math.floor(e.currentTarget.currentTime), Math.floor(e.currentTarget.duration || 0));
                }
              }}
              onPause={(e) => {
                onProgressEvent?.("VideoStarted", Math.floor(e.currentTarget.currentTime), Math.floor(e.currentTarget.duration || 0));
              }}
              onEnded={(e) => {
                onProgressEvent?.("VideoCompleted", Math.floor(e.currentTarget.duration || 0), Math.floor(e.currentTarget.duration || 0));
              }}
              className="aspect-video w-full bg-black"
            />
          ) : (
            <div className="grid aspect-video place-items-center text-sm text-white/70">No video source available.</div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {!embedVideoUrl && viewUrl ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Gauge className="size-3.5" /> Speed:
              </span>
              {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => changeSpeed(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    speed === r ? "bg-navy-800 text-white" : "bg-surface text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {r}x
                </button>
              ))}
              {lastWatchSeconds > 2 && (
                <span className="ml-2 text-xs text-royal-600">Resumed from {Math.floor(lastWatchSeconds)}s</span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Embedded educational video stream</span>
          )}

          {allowDownload && downloadUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={downloadUrl}>
                <Download className="size-4" /> Download Video
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
