"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { LoaderCircle, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type UploadedAsset = { url: string; publicId: string; width: number; height: number };

export function ImageUploadField({
  folder,
  value,
  onUploaded,
  onClear,
  label = "Upload Image",
}: {
  folder: "faculty" | "gallery" | "courses";
  value: string;
  onUploaded: (asset: UploadedAsset) => void;
  onClear?: () => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd, credentials: "same-origin" });
      const data = await res.json();
      if (!data?.success) {
        toast.error(data?.error?.message || "Upload failed");
        return;
      }
      onUploaded(data.data);
      toast.success("Image uploaded");
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {value && (
        <div className="relative flex items-center gap-3 rounded-xl border bg-surface p-2.5">
          <Image src={value} alt="Uploaded preview" width={72} height={72} className="size-16 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-navy-900">{value}</p>
            <p className="text-[11px] text-muted-foreground">Ready to save</p>
          </div>
          {onClear && (
            <Button type="button" variant="ghost" size="icon-sm" onClick={onClear} aria-label="Remove image">
              <Trash2 className="size-4 text-red-600" />
            </Button>
          )}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Upload />}
        {busy ? "Uploading…" : value ? "Replace Image" : label}
      </Button>
    </div>
  );
}
