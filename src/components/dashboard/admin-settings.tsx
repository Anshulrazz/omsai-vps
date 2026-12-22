"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { SiteSettingsDTO } from "@/types";

type Tab = "general" | "home" | "about" | "contact" | "categories";

export function AdminSettingsManager({ initialSettings }: { initialSettings: SiteSettingsDTO }) {
  const [settings, setSettings] = useState<SiteSettingsDTO>(initialSettings);
  const [tab, setTab] = useState<Tab>("general");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<SiteSettingsDTO>("/api/admin/settings", {
      method: "PUT",
      json: settings,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSettings(res.data);
    toast.success("Website settings saved!");
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Website Content &amp; Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Update the announcement bar, homepage sections, about page content, contact info, and categories.
          </p>
        </div>
        <Button type="submit" variant="accent" size="lg" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          {saving ? "Saving…" : "Save All Settings"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {[
          { key: "general", label: "Announcement & Social" },
          { key: "home", label: "Homepage Copy" },
          { key: "about", label: "About Page" },
          { key: "contact", label: "Contact & Hours" },
          { key: "categories", label: "Categories" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as Tab)}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-semibold transition",
              tab === item.key ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Top Announcement Bar</CardTitle>
              <CardDescription>Banner displayed at the top of every public page.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                <Switch
                  checked={settings.announcement.enabled}
                  onCheckedChange={(v) =>
                    setSettings((s) => ({ ...s, announcement: { ...s.announcement, enabled: v } }))
                  }
                />
                Show announcement bar
              </label>
              <Field label="Announcement Text" htmlFor="ann-text">
                <Input
                  id="ann-text"
                  value={settings.announcement.text}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, announcement: { ...s.announcement, text: e.target.value } }))
                  }
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Link Label" htmlFor="ann-label">
                  <Input
                    id="ann-label"
                    value={settings.announcement.linkLabel}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, announcement: { ...s.announcement, linkLabel: e.target.value } }))
                    }
                  />
                </Field>
                <Field label="Link URL" htmlFor="ann-href">
                  <Input
                    id="ann-href"
                    value={settings.announcement.linkHref}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, announcement: { ...s.announcement, linkHref: e.target.value } }))
                    }
                  />
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Social Media Links</CardTitle>
              <CardDescription>Full https:// URLs. Leave blank to hide an icon in the footer.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(["facebook", "instagram", "youtube", "linkedin", "x"] as const).map((key) => (
                <Field key={key} label={key.toUpperCase()} htmlFor={`soc-${key}`}>
                  <Input
                    id={`soc-${key}`}
                    placeholder={`https://${key}.com/...`}
                    value={settings.social[key]}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, social: { ...s.social, [key]: e.target.value } }))
                    }
                  />
                </Field>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "home" && (
        <Card>
          <CardHeader>
            <CardTitle>Homepage Content</CardTitle>
            <CardDescription>Hero, introduction, and call-to-action copy.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Hero Heading" htmlFor="h-title">
              <Input
                id="h-title"
                value={settings.home.heroTitle}
                onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, heroTitle: e.target.value } }))}
              />
            </Field>
            <Field label="Hero Description" htmlFor="h-desc">
              <Textarea
                id="h-desc"
                value={settings.home.heroDescription}
                onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, heroDescription: e.target.value } }))}
              />
            </Field>
            <Field label="Introduction Heading" htmlFor="h-intro-t">
              <Input
                id="h-intro-t"
                value={settings.home.introTitle}
                onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, introTitle: e.target.value } }))}
              />
            </Field>
            <Field label="Introduction Paragraph" htmlFor="h-intro">
              <Textarea
                id="h-intro"
                value={settings.home.introText}
                onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, introText: e.target.value } }))}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="CTA Heading" htmlFor="h-cta-t">
                <Input
                  id="h-cta-t"
                  value={settings.home.ctaTitle}
                  onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, ctaTitle: e.target.value } }))}
                />
              </Field>
              <Field label="CTA Description" htmlFor="h-cta">
                <Input
                  id="h-cta"
                  value={settings.home.ctaText}
                  onChange={(e) => setSettings((s) => ({ ...s, home: { ...s.home, ctaText: e.target.value } }))}
                />
              </Field>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "about" && (
        <Card>
          <CardHeader>
            <CardTitle>About Page Content</CardTitle>
            <CardDescription>Institute story, mission, vision, and training philosophy.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(
              [
                ["introduction", "Introduction"],
                ["story", "Our Story (2013)"],
                ["founders", "Founders & Experience"],
                ["mission", "Mission"],
                ["vision", "Vision"],
                ["philosophy", "Training Philosophy"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={`ab-${key}`}>
                <Textarea
                  id={`ab-${key}`}
                  value={settings.about[key]}
                  onChange={(e) => setSettings((s) => ({ ...s, about: { ...s.about, [key]: e.target.value } }))}
                />
              </Field>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "contact" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Institute Contact Information</CardTitle>
              <CardDescription>Displayed on the Contact page, homepage preview, and footer.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Address" htmlFor="ct-addr">
                <Textarea
                  id="ct-addr"
                  value={settings.contact.address}
                  onChange={(e) => setSettings((s) => ({ ...s, contact: { ...s.contact, address: e.target.value } }))}
                />
              </Field>
              <Field label="Phone Numbers (one per line)" htmlFor="ct-phones">
                <Textarea
                  id="ct-phones"
                  className="min-h-20"
                  value={settings.contact.phones.join("\n")}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      contact: {
                        ...s.contact,
                        phones: e.target.value
                          .split("\n")
                          .map((p) => p.trim())
                          .filter(Boolean),
                      },
                    }))
                  }
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Email" htmlFor="ct-email">
                  <Input
                    id="ct-email"
                    type="email"
                    value={settings.contact.email}
                    onChange={(e) => setSettings((s) => ({ ...s, contact: { ...s.contact, email: e.target.value } }))}
                  />
                </Field>
                <Field label="WhatsApp Number" htmlFor="ct-wa">
                  <Input
                    id="ct-wa"
                    value={settings.contact.whatsapp}
                    onChange={(e) => setSettings((s) => ({ ...s, contact: { ...s.contact, whatsapp: e.target.value } }))}
                  />
                </Field>
              </div>
              <Field label="Google Maps Embed URL" htmlFor="ct-map">
                <Input
                  id="ct-map"
                  value={settings.contact.mapEmbedUrl}
                  onChange={(e) => setSettings((s) => ({ ...s, contact: { ...s.contact, mapEmbedUrl: e.target.value } }))}
                />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Business Hours</CardTitle>
                <CardDescription>Displayed on the Contact page only when entries are added.</CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    businessHours: [...s.businessHours, { day: "Monday – Saturday", hours: "9:00 AM – 6:00 PM" }],
                  }))
                }
              >
                <Plus /> Add Row
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {settings.businessHours.length === 0 ? (
                <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                  No business hours published yet. Click &ldquo;Add Row&rdquo; to display hours on the Contact page.
                </p>
              ) : (
                settings.businessHours.map((row, idx) => (
                  <div key={idx} className="flex gap-2">
                    <Input
                      placeholder="Day(s)"
                      value={row.day}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          businessHours: s.businessHours.map((b, i) => (i === idx ? { ...b, day: e.target.value } : b)),
                        }))
                      }
                    />
                    <Input
                      placeholder="Hours"
                      value={row.hours}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          businessHours: s.businessHours.map((b, i) => (i === idx ? { ...b, hours: e.target.value } : b)),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          businessHours: s.businessHours.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "categories" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Course Categories</CardTitle>
              <CardDescription>One category per line.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                className="min-h-48"
                value={settings.courseCategories.join("\n")}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    courseCategories: e.target.value
                      .split("\n")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  }))
                }
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Campus Diary Gallery Categories</CardTitle>
              <CardDescription>One category per line.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                className="min-h-48"
                value={settings.galleryCategories.join("\n")}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    galleryCategories: e.target.value
                      .split("\n")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  }))
                }
              />
            </CardContent>
          </Card>
        </div>
      )}
    </form>
  );
}
