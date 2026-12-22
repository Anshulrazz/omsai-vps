"use client";

import Image from "next/image";
import { useState } from "react";
import { Image as ImageIcon, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { formatDate } from "@/lib/utils";
import type { GalleryDTO } from "@/types";
import { ImageUploadField } from "./image-upload-field";

type DraftGallery = {
  title: string;
  description: string;
  imageUrl: string;
  publicId: string;
  width: number;
  height: number;
  category: string;
  mediaType: "image" | "video";
  videoUrl: string;
  isPublished: boolean;
};

function emptyGallery(category: string): DraftGallery {
  return {
    title: "",
    description: "",
    imageUrl: "",
    publicId: "",
    width: 0,
    height: 0,
    category,
    mediaType: "image",
    videoUrl: "",
    isPublished: true,
  };
}

export function AdminGalleryManager({
  initialItems,
  categories,
}: {
  initialItems: GalleryDTO[];
  categories: string[];
}) {
  const [items, setItems] = useState(initialItems);
  const [catFilter, setCatFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftGallery>(() => emptyGallery(categories[0] ?? "Computer Lab"));
  const [saving, setSaving] = useState(false);

  const visible = catFilter ? items.filter((i) => i.category === catFilter) : items;

  function openCreate() {
    setEditingId(null);
    setDraft(emptyGallery(categories[0] ?? "Computer Lab"));
    setOpen(true);
  }

  function openEdit(item: GalleryDTO) {
    setEditingId(item._id);
    setDraft({
      title: item.title,
      description: item.description,
      imageUrl: item.imageUrl,
      publicId: "",
      width: item.width,
      height: item.height,
      category: item.category,
      mediaType: item.mediaType,
      videoUrl: item.videoUrl,
      isPublished: item.isPublished,
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.imageUrl) {
      toast.error("Please upload an image first.");
      return;
    }
    setSaving(true);
    const payload = {
      title: draft.title,
      description: draft.description,
      imageUrl: draft.imageUrl,
      publicId: draft.publicId,
      width: draft.width,
      height: draft.height,
      category: draft.category,
      mediaType: draft.videoUrl ? "video" : "image",
      videoUrl: draft.videoUrl,
      isPublished: draft.isPublished,
    };

    const res = editingId
      ? await apiFetch<GalleryDTO>(`/api/admin/gallery/${editingId}`, { method: "PATCH", json: payload })
      : await apiFetch<GalleryDTO>("/api/admin/gallery", { method: "POST", json: payload });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    if (editingId) {
      setItems((prev) => prev.map((i) => (i._id === editingId ? res.data : i)));
      toast.success("Gallery item updated");
    } else {
      setItems((prev) => [res.data, ...prev]);
      toast.success("Photograph added to Campus Diary");
    }
    setOpen(false);
  }

  async function togglePublish(item: GalleryDTO, next: boolean) {
    const res = await apiFetch<GalleryDTO>(`/api/admin/gallery/${item._id}`, {
      method: "PATCH",
      json: { isPublished: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((i) => (i._id === item._id ? res.data : i)));
    toast.success(next ? "Published" : "Hidden");
  }

  async function remove(id: string) {
    const res = await apiFetch(`/api/admin/gallery/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i._id !== id));
    toast.success("Gallery item deleted");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Campus Diary Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload photographs from computer labs, classrooms, and institute activities.
          </p>
        </div>
        <Button variant="accent" onClick={openCreate}>
          <Plus /> Upload Photograph
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Filter Category:</span>
          <div className="w-full sm:w-64">
            <NativeSelect value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="">All Categories ({items.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          icon={<ImageIcon />}
          title="No gallery photographs"
          description="Upload campus photographs to showcase your computer labs and student activities."
          action={
            <Button variant="accent" onClick={openCreate}>
              <Plus /> Upload Photograph
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <Card key={item._id} className="overflow-hidden">
              <div className="relative aspect-[4/3] bg-slate-100">
                <Image
                  src={item.imageUrl}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
                <span className="absolute top-3 left-3">
                  <Badge variant="default" className="bg-white/95">
                    {item.category}
                  </Badge>
                </span>
              </div>
              <CardContent className="space-y-3 p-4">
                <div>
                  <h2 className="font-heading text-base font-bold text-navy-900">{item.title}</h2>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                  )}
                  <p className="mt-1.5 text-[11px] text-slate-400">Uploaded {formatDate(item.uploadedAt)}</p>
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Switch checked={item.isPublished} onCheckedChange={(v) => togglePublish(item, v)} />
                    {item.isPublished ? "Published" : "Hidden"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                      <Pencil /> Edit
                    </Button>
                    <ConfirmDialog
                      title={`Delete "${item.title}"?`}
                      description="This permanently removes this photograph from Campus Diary."
                      onConfirm={() => remove(item._id)}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${item.title}`}>
                          <Trash2 className="size-4 text-red-600" />
                        </Button>
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Gallery Item" : "Upload Campus Photograph"}</DialogTitle>
            <DialogDescription>Add a clear title, category, and caption for the Campus Diary gallery.</DialogDescription>
          </DialogHeader>

          <form onSubmit={save} className="space-y-4">
            <Field label="Title" htmlFor="g-title" required>
              <Input
                id="g-title"
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </Field>

            <Field label="Category" htmlFor="g-cat" required>
              <NativeSelect
                id="g-cat"
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field label="Photograph" htmlFor="g-img" required>
              <ImageUploadField
                folder="gallery"
                value={draft.imageUrl}
                onUploaded={(a) =>
                  setDraft((d) => ({
                    ...d,
                    imageUrl: a.url,
                    publicId: a.publicId,
                    width: a.width,
                    height: a.height,
                  }))
                }
                onClear={() => setDraft((d) => ({ ...d, imageUrl: "", publicId: "" }))}
              />
            </Field>

            <Field label="Caption / Description" htmlFor="g-desc">
              <Textarea
                id="g-desc"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>

            <Field label="Optional YouTube Video URL" htmlFor="g-vid" hint="Leave blank for standard image">
              <Input
                id="g-vid"
                placeholder="https://www.youtube.com/watch?v=..."
                value={draft.videoUrl}
                onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
              />
            </Field>

            <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
              <Switch checked={draft.isPublished} onCheckedChange={(v) => setDraft({ ...draft, isPublished: v })} />
              Publish in Campus Diary
            </label>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" />}
                {editingId ? "Save Changes" : "Add to Gallery"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
