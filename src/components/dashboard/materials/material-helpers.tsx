"use client";

import {
  ClipboardList,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  PlayCircle,
  Presentation,
} from "lucide-react";
import type { MaterialContentType } from "@/types";

export function formatFileSize(bytes: number | undefined | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function ContentTypeMeta(type: MaterialContentType | string) {
  switch (type) {
    case "PDF Notes":
      return { icon: FileText, tone: "bg-red-50 text-red-600 border-red-200", short: "PDF" };
    case "Video Lectures":
      return { icon: Film, tone: "bg-purple-50 text-purple-600 border-purple-200", short: "Video" };
    case "YouTube Videos":
      return { icon: PlayCircle, tone: "bg-rose-50 text-rose-600 border-rose-200", short: "YouTube" };
    case "Images":
      return { icon: ImageIcon, tone: "bg-emerald-50 text-emerald-600 border-emerald-200", short: "Image" };
    case "PowerPoint Presentations":
      return { icon: Presentation, tone: "bg-amber-50 text-amber-700 border-amber-200", short: "PPT" };
    case "Word Documents":
      return { icon: FileText, tone: "bg-blue-50 text-blue-600 border-blue-200", short: "Word" };
    case "Excel Documents":
      return { icon: FileSpreadsheet, tone: "bg-green-50 text-green-700 border-green-200", short: "Excel" };
    case "Assignments":
      return { icon: ClipboardList, tone: "bg-saffron-50 text-saffron-700 border-saffron-200", short: "Assignment" };
    case "Practical Exercises":
      return { icon: FileCode2, tone: "bg-indigo-50 text-indigo-600 border-indigo-200", short: "Practical" };
    case "Study Documents":
      return { icon: FileText, tone: "bg-sky-50 text-sky-700 border-sky-200", short: "Document" };
    default:
      return { icon: FolderOpen, tone: "bg-slate-100 text-slate-600 border-slate-200", short: "Resource" };
  }
}

export function ContentTypeIcon({ type, className = "size-5" }: { type: MaterialContentType | string; className?: string }) {
  const { icon: Icon, tone } = ContentTypeMeta(type);
  return (
    <span className={`inline-grid size-10 shrink-0 place-items-center rounded-xl border ${tone}`}>
      <Icon className={className} aria-hidden />
    </span>
  );
}

export function isVideoContent(contentType: string, mimeType?: string, externalVideoUrl?: string) {
  return (
    contentType === "Video Lectures" ||
    contentType === "YouTube Videos" ||
    Boolean(externalVideoUrl) ||
    Boolean(mimeType && mimeType.startsWith("video/"))
  );
}

export function isPdfContent(contentType: string, mimeType?: string, fileName?: string) {
  return (
    mimeType === "application/pdf" ||
    (fileName ?? "").toLowerCase().endsWith(".pdf") ||
    (contentType === "PDF Notes" && !mimeType)
  );
}

export function isImageContent(contentType: string, mimeType?: string) {
  return contentType === "Images" || Boolean(mimeType && mimeType.startsWith("image/"));
}
