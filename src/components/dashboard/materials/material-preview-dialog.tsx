"use client";

import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { StudyMaterialDTO } from "@/types";
import { ContentTypeIcon, formatFileSize, isImageContent, isPdfContent, isVideoContent } from "./material-helpers";
import { PdfViewerModal } from "./pdf-viewer-modal";
import { VideoPlayerModal } from "./video-player-modal";

export type PreviewSessionData = {
  material: StudyMaterialDTO;
  viewUrl: string | null;
  downloadUrl: string | null;
  embedVideoUrl: string | null;
  lastWatchSeconds?: number;
};

export function MaterialPreviewDialog({
  preview,
  onClose,
  onVideoProgress,
}: {
  preview: PreviewSessionData | null;
  onClose: () => void;
  onVideoProgress?: (action: "VideoStarted" | "VideoCompleted", watchSeconds: number, durationSeconds: number) => void;
}) {
  if (!preview) return null;
  const { material, viewUrl, downloadUrl, embedVideoUrl, lastWatchSeconds } = preview;

  if (isVideoContent(material.contentType, material.mimeType, material.externalVideoUrl)) {
    return (
      <VideoPlayerModal
        open
        onOpenChange={(v) => !v && onClose()}
        title={material.title}
        viewUrl={viewUrl}
        embedVideoUrl={embedVideoUrl}
        downloadUrl={downloadUrl}
        allowDownload={material.allowDownload}
        lastWatchSeconds={lastWatchSeconds}
        onProgressEvent={onVideoProgress}
      />
    );
  }

  if (isPdfContent(material.contentType, material.mimeType, material.originalFileName || material.fileName) && viewUrl) {
    return (
      <PdfViewerModal
        open
        onOpenChange={(v) => !v && onClose()}
        title={material.title}
        viewUrl={viewUrl}
        downloadUrl={downloadUrl}
        allowDownload={material.allowDownload}
      />
    );
  }

  const isImg = isImageContent(material.contentType, material.mimeType) && viewUrl;

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <ContentTypeIcon type={material.contentType} />
            <span className="truncate">{material.title}</span>
          </DialogTitle>
          <DialogDescription>
            {material.contentType} · {material.chapter} · {formatFileSize(material.fileSize)}
          </DialogDescription>
        </DialogHeader>

        {isImg ? (
          <div className="overflow-hidden rounded-2xl border bg-slate-950 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={viewUrl} alt={material.title} className="mx-auto max-h-[65dvh] rounded-xl object-contain" />
          </div>
        ) : (
          <div className="rounded-2xl border bg-surface p-6 text-center">
            <p className="text-sm font-semibold text-navy-900">
              {material.originalFileName || material.title}
            </p>
            {material.description && <p className="mt-2 text-sm text-slate-600">{material.description}</p>}
            {material.additionalInstructions && (
              <p className="mt-3 rounded-xl border bg-white p-3 text-xs text-slate-600">
                <strong>Instructions:</strong> {material.additionalInstructions}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {downloadUrl && material.allowDownload && (
                <Button asChild variant="accent">
                  <a href={downloadUrl}>
                    <Download className="size-4" /> Download Document
                  </a>
                </Button>
              )}
              {viewUrl && material.mimeType?.startsWith("text/") && (
                <Button asChild variant="outline">
                  <a href={viewUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" /> Open Text Note
                  </a>
                </Button>
              )}
            </div>
          </div>
        )}

        {isImg && downloadUrl && material.allowDownload && (
          <div className="mt-3 flex justify-end">
            <Button asChild variant="outline" size="sm">
              <a href={downloadUrl}>
                <Download className="size-4" /> Download Image
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
