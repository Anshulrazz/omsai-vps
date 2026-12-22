"use client";

import { useState } from "react";
import { CalendarOff, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { apiFetch } from "@/lib/http";
import type { AttendanceSettingsDTO, InstituteHolidayDTO } from "@/types";

export function AdminAttendanceSettings({
  initialSettings,
  initialHolidays,
}: {
  initialSettings: AttendanceSettingsDTO;
  initialHolidays: InstituteHolidayDTO[];
}) {
  const [settings, setSettings] = useState<AttendanceSettingsDTO>(initialSettings);
  const [saving, setSaving] = useState(false);

  const [holidays, setHolidays] = useState<InstituteHolidayDTO[]>(initialHolidays);
  const [holidayTitle, setHolidayTitle] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayDesc, setHolidayDesc] = useState("");
  const [addingHoliday, setAddingHoliday] = useState(false);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<AttendanceSettingsDTO>("/api/admin/attendance/settings", {
      method: "PUT",
      json: settings,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSettings(res.data);
    toast.success("Attendance settings saved!");
  }

  async function addHoliday(e: React.FormEvent) {
    e.preventDefault();
    setAddingHoliday(true);
    const res = await apiFetch<InstituteHolidayDTO>("/api/admin/attendance/holidays", {
      method: "POST",
      json: { title: holidayTitle, date: holidayDate, description: holidayDesc, isActive: true },
    });
    setAddingHoliday(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setHolidays((prev) => [res.data, ...prev]);
    setHolidayTitle("");
    setHolidayDate("");
    setHolidayDesc("");
    toast.success("Holiday added!");
  }

  async function toggleHoliday(h: InstituteHolidayDTO, next: boolean) {
    const res = await apiFetch<InstituteHolidayDTO>(`/api/admin/attendance/holidays?id=${h._id}`, {
      method: "PATCH",
      json: { isActive: next },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setHolidays((prev) => prev.map((x) => (x._id === h._id ? res.data : x)));
  }

  async function deleteHoliday(id: string) {
    const res = await apiFetch(`/api/admin/attendance/holidays?id=${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setHolidays((prev) => prev.filter((x) => x._id !== id));
    toast.success("Holiday deleted");
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Attendance Settings &amp; Holidays</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure minimum attendance target, faculty edit window, notification preferences, and institute holidays.
        </p>
      </div>

      <form onSubmit={saveSettings} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Policy &amp; Permissions</CardTitle>
              <CardDescription>Rules governing attendance calculation and correction access.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Minimum Attendance Target (%)" htmlFor="as-min" hint="Default: 75% (institute tracking rule)">
                  <Input
                    id="as-min"
                    type="number"
                    min={1}
                    max={100}
                    value={settings.minimumAttendancePercentage}
                    onChange={(e) =>
                      setSettings({ ...settings, minimumAttendancePercentage: Number(e.target.value) || 75 })
                    }
                  />
                </Field>
                <Field label="Faculty Edit Window (hours)" htmlFor="as-win" hint="Hours after submission faculty may edit">
                  <Input
                    id="as-win"
                    type="number"
                    min={0}
                    max={720}
                    value={settings.facultyEditWindow}
                    onChange={(e) =>
                      setSettings({ ...settings, facultyEditWindow: Number(e.target.value) || 0 })
                    }
                  />
                </Field>
              </div>
              <Field label="Calculation Policy Notice (shown to students)" htmlFor="as-pol">
                <Textarea
                  id="as-pol"
                  value={settings.calculationPolicy}
                  onChange={(e) => setSettings({ ...settings, calculationPolicy: e.target.value })}
                />
              </Field>
              <label className="flex items-center gap-2.5 text-sm font-medium text-navy-900">
                <Switch
                  checked={settings.allowAdminOverride}
                  onCheckedChange={(v) => setSettings({ ...settings, allowAdminOverride: v })}
                />
                Allow admin schedule / holiday overrides (with reason)
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notifications &amp; Reports</CardTitle>
              <CardDescription>Control automated alerts and student PDF report details.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {[
                ["notifyStudentOnMark", "Notify student when attendance is marked"],
                ["notifyStudentOnCorrection", "Notify student when attendance is corrected"],
                ["notifyLowAttendance", "Warn student when attendance drops below threshold"],
                ["notifyAdminOnSubmit", "Notify admin when faculty submits attendance"],
                ["notifyAdminOnCorrection", "Notify admin when faculty corrects attendance"],
              ].map(([key, label]) => {
                const k = key as keyof AttendanceSettingsDTO["notificationSettings"];
                return (
                  <label key={key} className="flex items-center justify-between rounded-xl border bg-surface px-4 py-2.5 text-sm">
                    <span className="font-medium text-navy-900">{label}</span>
                    <Switch
                      checked={settings.notificationSettings[k]}
                      onCheckedChange={(v) =>
                        setSettings({
                          ...settings,
                          notificationSettings: { ...settings.notificationSettings, [k]: v },
                        })
                      }
                    />
                  </label>
                );
              })}

              <label className="flex items-center justify-between rounded-xl border bg-surface px-4 py-2.5 text-sm">
                <span className="font-medium text-navy-900">Show teacher remarks to students</span>
                <Switch
                  checked={settings.reportSettings.includeRemarksForStudents}
                  onCheckedChange={(v) =>
                    setSettings({
                      ...settings,
                      reportSettings: { ...settings.reportSettings, includeRemarksForStudents: v },
                    })
                  }
                />
              </label>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" size="lg" disabled={saving}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Save Attendance Settings
          </Button>
        </div>
      </form>

      {/* Institute Holidays */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarOff className="size-5 text-saffron-600" /> Institute Holidays
          </CardTitle>
          <CardDescription>
            Active holidays prevent accidental attendance marking and are excluded from conducted class counts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={addHoliday} className="grid gap-3 rounded-xl border bg-surface p-4 sm:grid-cols-12 sm:items-end">
            <Field label="Holiday Title" htmlFor="hol-title" required className="sm:col-span-4">
              <Input
                id="hol-title"
                required
                placeholder="e.g. Republic Day"
                value={holidayTitle}
                onChange={(e) => setHolidayTitle(e.target.value)}
              />
            </Field>
            <Field label="Date" htmlFor="hol-date" required className="sm:col-span-3">
              <Input id="hol-date" type="date" required value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} />
            </Field>
            <Field label="Note (optional)" htmlFor="hol-desc" className="sm:col-span-3">
              <Input
                id="hol-desc"
                placeholder="Institute closed"
                value={holidayDesc}
                onChange={(e) => setHolidayDesc(e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" variant="default" className="w-full" disabled={addingHoliday}>
                {addingHoliday ? <LoaderCircle className="animate-spin" /> : <Plus />} Add
              </Button>
            </div>
          </form>

          {holidays.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No holidays configured yet.</p>
          ) : (
            <div className="divide-y rounded-xl border">
              {holidays.map((h) => (
                <div key={h._id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-semibold text-navy-900">
                      {h.title} — <span className="text-royal-700">{formatDateLabelIST(h.date)}</span>
                    </p>
                    {h.description && <p className="text-xs text-muted-foreground">{h.description}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                      <Switch checked={h.isActive} onCheckedChange={(v) => toggleHoliday(h, v)} />
                      {h.isActive ? "Active" : "Inactive"}
                    </label>
                    <ConfirmDialog
                      title={`Delete holiday "${h.title}"?`}
                      description="This removes the holiday restriction for this date."
                      onConfirm={() => deleteHoliday(h._id)}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${h.title}`}>
                          <Trash2 className="size-4 text-red-600" />
                        </Button>
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
