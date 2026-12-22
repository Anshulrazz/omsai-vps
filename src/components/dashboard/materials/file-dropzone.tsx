"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileUp, RefreshCw, RotateCcw, Trash2, UploadCloud, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "./material-helpers";

export type UploadedFileMeta = {
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: "local";
  storageKey: string;
  fileUrl: string;
};

const CHUNK_THRESHOLD_BYTES = 8 * 1024 * 1024; // 8 MB -> chunked upload
const CHUNK_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB chunks

function sendFormWithProgress(url: string, formData: FormData, onProgress: (pct: number) => void): Promise<UploadedFileMeta & { thumbnailUrl?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && json.success) {
          resolve(json.data);
        } else {
          reject(new Error(json?.error?.message || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.send(formData);
  });
}

export function FileDropzone({
  endpoint,
  folder = "materials",
  kind = "file",
  accept = ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp,.mp4,.webm",
  label = "Upload Study File",
  helperText = "PDF, Office docs, TXT (max 25 MB) · Images (max 10 MB) · MP4/WEBM videos (max 500 MB)",
  value,
  onUploaded,
  onClear,
}: {
  endpoint: string;
  folder?: "materials" | "assignments";
  kind?: "file" | "thumbnail";
  accept?: string;
  label?: string;
  helperText?: string;
  value: UploadedFileMeta | null;
  onUploaded: (meta: UploadedFileMeta & { thumbnailUrl?: string }) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  async function processFile(file: File) {
    setPendingFile(file);
    setStatus("uploading");
    setProgress(0);
    setErrorMsg("");

    if (file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }

    try {
      if (kind === "file" && file.size > CHUNK_THRESHOLD_BYTES) {
        const uploadId = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);

        for (let i = 0; i < totalChunks; i += 1) {
          const slice = file.slice(i * CHUNK_SIZE_BYTES, Math.min(file.size, (i + 1) * CHUNK_SIZE_BYTES));
          const fd = new FormData();
          fd.append("action", "chunk");
          fd.append("kind", "file");
          fd.append("folder", folder);
          fd.append("uploadId", uploadId);
          fd.append("chunkIndex", String(i));
          fd.append("chunk", slice, file.name);
          await sendFormWithProgress(endpoint, fd, (chunkPct) => {
            const overall = Math.round(((i + chunkPct / 100) / totalChunks) * 95);
            setProgress(overall);
          });
        }

        const fin = new FormData();
        fin.append("action", "finalize");
        fin.append("kind", "file");
        fin.append("folder", folder);
        fin.append("uploadId", uploadId);
        fin.append("totalChunks", String(totalChunks));
        fin.append("originalFileName", file.name);
        const result = await sendFormWithProgress(endpoint, fin, () => setProgress(98));
        setProgress(100);
        setStatus("done");
        onUploaded(result);
        toast.success(`${file.name} uploaded.`);
        return;
      }

      const fd = new FormData();
      fd.append("action", "single");
      fd.append("kind", kind);
      fd.append("folder", folder);
      fd.append("file", file);
      const result = await sendFormWithProgress(endpoint, fd, setProgress);
      setProgress(100);
      setStatus("done");
      onUploaded(result);
      toast.success(`${file.name} uploaded.`);
    } catch (err) {
      setStatus("error");
      const msg = (err as Error).message || "Upload failed.";
      setErrorMsg(msg);
      toast.error(msg);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-navy-900">{label}</span>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
            <RefreshCw className="size-3.5" /> Replace File
          </Button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void processFile(f);
          e.target.value = "";
        }}
      />

      {!value && status !== "uploading" && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void processFile(f);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragging ? "border-royal-600 bg-royal-50/70" : "border-navy-200 bg-surface hover:border-royal-400 hover:bg-white"
          }`}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-royal-50 text-royal-600">
            <UploadCloud className="size-6" aria-hidden />
          </span>
          <p className="mt-3 text-sm font-semibold text-navy-900">
            Drag &amp; drop a file here, or <span className="text-royal-600 underline">browse</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{helperText}</p>
        </div>
      )}

      {status === "uploading" && pendingFile && (
        <div className="rounded-2xl border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy-900">{pendingFile.name}</p>
              <p className="text-xs text-muted-foreground">Uploading {formatFileSize(pendingFile.size)}…</p>
            </div>
            <span className="font-heading text-sm font-bold text-royal-600">{progress}%</span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-royal-600 transition-all duration-150" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <XCircle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {pendingFile && (
            <Button type="button" variant="outline" size="sm" onClick={() => void processFile(pendingFile)}>
              <RotateCcw className="size-3.5" /> Retry Upload
            </Button>
          )}
        </div>
      )}

      {value && status !== "uploading" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-200 bg-green-50/60 p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={value.originalFileName} className="size-11 rounded-xl border object-cover" />
            ) : (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-green-700 shadow-xs">
                <FileUp className="size-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-navy-900">
                <CheckCircle2 className="size-4 shrink-0 text-green-600" />
                <span className="truncate">{value.originalFileName || value.fileName}</span>
              </p>
              <p className="text-xs text-slate-600">
                {value.mimeType} · {formatFileSize(value.fileSize)} · {value.storageProvider.toUpperCase()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              <RefreshCw className="size-3.5" /> Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-red-600 hover:bg-red-100"
              aria-label="Remove file"
              onClick={() => {
                setStatus("idle");
                setPendingFile(null);
                setPreviewUrl("");
                onClear();
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
