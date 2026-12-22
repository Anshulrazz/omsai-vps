"use client";

import Image from "next/image";
import { useState } from "react";
import { LoaderCircle, Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { initials, slugify } from "@/lib/utils";
import type { FacultyDTO } from "@/types";
import { ImageUploadField } from "./image-upload-field";

type DraftFaculty = {
  name: string;
  slug: string;
  designation: string;
  qualification: string;
  experience: string;
  specializationText: string;
  biography: string;
  image: string;
  order: number;
  isPublished: boolean;
  portalEmail: string;
  portalPhone: string;
  portalPassword: string;
};

const EMPTY_FACULTY: DraftFaculty = {
  name: "",
  slug: "",
  designation: "",
  qualification: "",
  experience: "",
  specializationText: "",
  biography: "",
  image: "",
  order: 10,
  isPublished: true,
  portalEmail: "",
  portalPhone: "",
  portalPassword: "",
};

export function AdminFacultyManager({ initialFaculty }: { initialFaculty: FacultyDTO[] }) {
  const [items, setItems] = useState(initialFaculty);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftFaculty>(EMPTY_FACULTY);
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditingId(null);
    setDraft(EMPTY_FACULTY);
    setOpen(true);
  }

  function openEdit(f: FacultyDTO) {
    setEditingId(f._id);
    setDraft({
      name: f.name,
      slug: f.slug,
      designation: f.designation,
      qualification: f.qualification,
      experience: f.experience,
      specializationText: (f.specialization ?? []).join(", "),
      biography: f.biography,
      image: f.image,
      order: f.order,
      isPublished: f.isPublished,
      portalEmail: f.portalEmail ?? "",
      portalPhone: f.portalPhone ?? "",
      portalPassword: "",
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: draft.name,
      slug: draft.slug || slugify(draft.name),
      designation: draft.designation,
      qualification: draft.qualification,
      experience: draft.experience,
      specialization: draft.specializationText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      biography: draft.biography,
      image: draft.image,
      order: Number(draft.order) || 100,
      isPublished: draft.isPublished,
      ...(draft.portalEmail ? { portalEmail: draft.portalEmail } : {}),
      ...(draft.portalPhone ? { portalPhone: draft.portalPhone } : {}),
      ...(draft.portalPassword ? { portalPassword: draft.portalPassword } : {}),
    };

    const res = editingId
      ? await apiFetch<FacultyDTO>(`/api/admin/faculty/${editingId}`, { method: "PATCH", json: payload })
      : await apiFetch<FacultyDTO>("/api/admin/faculty", { method: "POST", json: payload });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    if (editingId) {
      setItems((prev) => prev.map((i) => (i._id === editingId ? res.data : i)));
      toast.success("Faculty profile updated");
    } else {
      setItems((prev) => [...prev, res.data]);
      toast.success("Faculty profile added");
    }
    setOpen(false);
  }

  async function togglePublish(member: FacultyDTO, next: boolean) {
    const res = await apiFetch<FacultyDTO>(`/api/admin/faculty/${member._id}`, {
      method: "PATCH",
      json: { isPublished: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.map((i) => (i._id === member._id ? res.data : i)));
    toast.success(next ? "Published to website" : "Unpublished");
  }

  async function remove(id: string) {
    const res = await apiFetch(`/api/admin/faculty/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i._id !== id));
    toast.success("Faculty member removed");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Faculty Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish verified faculty profiles, qualifications, and areas of specialization.
          </p>
        </div>
        <Button variant="accent" onClick={openNew}>
          <Plus /> Add Faculty Member
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<UserCheck />}
          title="No faculty profiles added yet"
          description="Add verified instructor details here. Only published profiles appear on the public Faculty page."
          action={
            <Button variant="accent" onClick={openNew}>
              <Plus /> Add First Faculty Member
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((f) => (
            <Card key={f._id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5">
                <div className="flex items-start gap-4">
                  {f.image ? (
                    <Image src={f.image} alt={f.name} width={64} height={64} className="size-16 rounded-2xl object-cover" />
                  ) : (
                    <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-navy-800 font-heading text-lg font-bold text-saffron-400">
                      {initials(f.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-lg font-bold text-navy-900">{f.name}</h2>
                    <p className="text-sm font-medium text-royal-600">{f.designation}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[f.qualification, f.experience].filter(Boolean).join(" · ")}
                    </p>
                    {f.specialization.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {f.specialization.map((s) => (
                          <Badge key={s} variant="default">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t pt-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Switch checked={f.isPublished} onCheckedChange={(v) => togglePublish(f, v)} />
                    {f.isPublished ? "Published" : "Hidden"}
                  </label>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(f)}>
                      <Pencil /> Edit
                    </Button>
                    <ConfirmDialog
                      title={`Remove ${f.name}?`}
                      description="This permanently removes this faculty profile from the directory."
                      onConfirm={() => remove(f._id)}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${f.name}`}>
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Faculty Profile" : "Add Faculty Member"}</DialogTitle>
            <DialogDescription>Only enter verified qualifications, experience, and biography.</DialogDescription>
          </DialogHeader>

          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full Name" htmlFor="f-name" required>
                <Input
                  id="f-name"
                  required
                  value={draft.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setDraft((d) => ({ ...d, name, slug: editingId ? d.slug : slugify(name) }));
                  }}
                />
              </Field>
              <Field label="URL Slug" htmlFor="f-slug" required>
                <Input
                  id="f-slug"
                  required
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: slugify(e.target.value) })}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Designation" htmlFor="f-des" required>
                <Input
                  id="f-des"
                  required
                  placeholder="e.g. Senior Instructor"
                  value={draft.designation}
                  onChange={(e) => setDraft({ ...draft, designation: e.target.value })}
                />
              </Field>
              <Field label="Qualification" htmlFor="f-qual">
                <Input
                  id="f-qual"
                  placeholder="e.g. MCA, B.Sc IT"
                  value={draft.qualification}
                  onChange={(e) => setDraft({ ...draft, qualification: e.target.value })}
                />
              </Field>
              <Field label="Experience" htmlFor="f-exp">
                <Input
                  id="f-exp"
                  placeholder="e.g. 8 Years"
                  value={draft.experience}
                  onChange={(e) => setDraft({ ...draft, experience: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Specializations (comma-separated)" htmlFor="f-spec">
              <Input
                id="f-spec"
                placeholder="Tally, Financial Accounting, MS Office"
                value={draft.specializationText}
                onChange={(e) => setDraft({ ...draft, specializationText: e.target.value })}
              />
            </Field>

            <Field label="Short Biography" htmlFor="f-bio">
              <Textarea
                id="f-bio"
                value={draft.biography}
                onChange={(e) => setDraft({ ...draft, biography: e.target.value })}
              />
            </Field>

            <Field label="Profile Photograph" htmlFor="f-photo">
              <ImageUploadField
                folder="faculty"
                value={draft.image}
                onUploaded={(a) => setDraft({ ...draft, image: a.url })}
                onClear={() => setDraft({ ...draft, image: "" })}
              />
            </Field>

            <div className="space-y-3 rounded-xl border bg-surface p-4">
              <div>
                <p className="font-heading text-sm font-semibold text-navy-900">
                  Faculty Portal Login (Optional)
                </p>
                <p className="text-xs text-muted-foreground">
                  Provide email, mobile, and password to let this faculty member sign in to take batch attendance.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Portal Email" htmlFor="f-pemail">
                  <Input
                    id="f-pemail"
                    type="email"
                    placeholder="faculty@omsaieducation.co.in"
                    value={draft.portalEmail}
                    onChange={(e) => setDraft({ ...draft, portalEmail: e.target.value })}
                  />
                </Field>
                <Field label="Portal Mobile" htmlFor="f-pphone">
                  <Input
                    id="f-pphone"
                    type="tel"
                    placeholder="10-digit mobile"
                    value={draft.portalPhone}
                    onChange={(e) => setDraft({ ...draft, portalPhone: e.target.value })}
                  />
                </Field>
                <Field label={editingId ? "Reset Password" : "Portal Password"} htmlFor="f-ppass">
                  <Input
                    id="f-ppass"
                    type="password"
                    placeholder={editingId ? "Leave blank to keep" : "8+ chars"}
                    value={draft.portalPassword}
                    onChange={(e) => setDraft({ ...draft, portalPassword: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                <Switch checked={draft.isPublished} onCheckedChange={(v) => setDraft({ ...draft, isPublished: v })} />
                Publish on website
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-navy-900">Order</span>
                <Input
                  type="number"
                  className="w-24"
                  value={draft.order}
                  onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" />}
                {editingId ? "Save Changes" : "Add Faculty"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
