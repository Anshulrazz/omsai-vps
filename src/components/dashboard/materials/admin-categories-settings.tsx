"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import type { LcmsSettingsDTO } from "@/types";

export function AdminCategoriesSettings({ initial }: { initial: LcmsSettingsDTO }) {
  const [settings, setSettings] = useState<LcmsSettingsDTO>(initial);
  const [newCategory, setNewCategory] = useState("");
  const [saving, setSaving] = useState(false);

  function addCategory() {
    const clean = newCategory.trim();
    if (!clean) return;
    if (settings.categories.includes(clean)) {
      toast.error("Category already exists.");
      return;
    }
    setSettings((s) => ({ ...s, categories: [...s.categories, clean] }));
    setNewCategory("");
  }

  function removeCategory(cat: string) {
    if (settings.categories.length <= 1) {
      toast.error("At least one category must remain.");
      return;
    }
    setSettings((s) => ({ ...s, categories: s.categories.filter((c) => c !== cat) }));
  }

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<LcmsSettingsDTO>("/api/admin/materials/categories", {
      method: "PUT",
      json: settings,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSettings(res.data);
    toast.success("Content categories and security policies updated.");
  }

  return (
    <form onSubmit={saveAll} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Content Categories &amp; Policies</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage study material categories, upload size limits, and student access rules after batch transfers.
          </p>
        </div>
        <Button type="submit" variant="accent" disabled={saving}>
          {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save Settings
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Study Material Categories</CardTitle>
            <CardDescription>Available category tags during material uploads.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Add new category (e.g., Model Question Papers)"
              />
              <Button type="button" variant="outline" onClick={addCategory}>
                <Plus className="size-4" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1 text-xs font-semibold text-navy-900"
                >
                  {cat}
                  <button
                    type="button"
                    onClick={() => removeCategory(cat)}
                    className="rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-red-600"
                    aria-label={`Remove ${cat}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Access, Transfer &amp; Notification Policies</CardTitle>
            <CardDescription>Institute-level permissions enforced across API routes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border p-3.5">
              <div>
                <p className="text-sm font-semibold text-navy-900">Keep Previous Batch Access After Transfer</p>
                <p className="text-xs text-muted-foreground">
                  If off, transferred students immediately lose access to their old batch&apos;s private materials.
                </p>
              </div>
              <Switch
                checked={settings.allowPreviousBatchMaterialsAfterTransfer}
                onCheckedChange={(v) =>
                  setSettings((s) => ({ ...s, allowPreviousBatchMaterialsAfterTransfer: Boolean(v) }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border p-3.5">
              <div>
                <p className="text-sm font-semibold text-navy-900">Allow Faculty to Delete Own Materials</p>
                <p className="text-xs text-muted-foreground">
                  Controls whether faculty can permanently delete content they uploaded.
                </p>
              </div>
              <Switch
                checked={settings.facultyCanDeleteOwnMaterials}
                onCheckedChange={(v) => setSettings((s) => ({ ...s, facultyCanDeleteOwnMaterials: Boolean(v) }))}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border p-3.5">
              <div>
                <p className="text-sm font-semibold text-navy-900">Email Alerts on New Study Materials</p>
                <p className="text-xs text-muted-foreground">
                  Send SMTP emails alongside in-dashboard student notifications.
                </p>
              </div>
              <Switch
                checked={settings.emailNotificationsEnabled}
                onCheckedChange={(v) => setSettings((s) => ({ ...s, emailNotificationsEnabled: Boolean(v) }))}
              />
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <Field label="Max Doc (MB)">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={settings.maxDocSizeMb}
                  onChange={(e) => setSettings((s) => ({ ...s, maxDocSizeMb: Number(e.target.value) || 25 }))}
                />
              </Field>
              <Field label="Max Image (MB)">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={settings.maxImageSizeMb}
                  onChange={(e) => setSettings((s) => ({ ...s, maxImageSizeMb: Number(e.target.value) || 10 }))}
                />
              </Field>
              <Field label="Max Video (MB)">
                <Input
                  type="number"
                  min={10}
                  max={2048}
                  value={settings.maxVideoSizeMb}
                  onChange={(e) => setSettings((s) => ({ ...s, maxVideoSizeMb: Number(e.target.value) || 500 }))}
                />
              </Field>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
