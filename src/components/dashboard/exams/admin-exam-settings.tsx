"use client";

import { useState } from "react";
import { LoaderCircle, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import {
  RESULT_RELEASE_MODES,
  type ExamSettingsDTO,
  type FacultyExamPermissionsDTO,
  type ResultReleaseMode,
} from "@/types";

type FacultyPermRow = {
  _id: string;
  name: string;
  designation: string;
  examPermissions: FacultyExamPermissionsDTO;
};

export function AdminExamSettings({
  initialSettings,
  initialFaculty,
}: {
  initialSettings: ExamSettingsDTO;
  initialFaculty: FacultyPermRow[];
}) {
  const [settings, setSettings] = useState<ExamSettingsDTO>(initialSettings);
  const [facultyList, setFacultyList] = useState<FacultyPermRow[]>(initialFaculty);
  const [saving, setSaving] = useState(false);

  async function saveGlobal(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<ExamSettingsDTO>("/api/admin/exam-settings", {
      method: "PUT",
      json: settings,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSettings(res.data);
    toast.success("Examination settings saved.");
  }

  async function updateFacultyPerm(row: FacultyPermRow, key: keyof FacultyExamPermissionsDTO, val: boolean) {
    const nextPerms = { ...row.examPermissions, [key]: val };
    setFacultyList((prev) => prev.map((f) => (f._id === row._id ? { ...f, examPermissions: nextPerms } : f)));
    const res = await apiFetch("/api/admin/exam-settings", {
      method: "PUT",
      json: { facultyId: row._id, ...nextPerms },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success(`Updated examination permissions for ${row.name}.`);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Examination Security &amp; Permissions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure monitoring rules, timer grace windows, notifications, and per-faculty exam permissions.
        </p>
      </div>

      <form onSubmit={saveGlobal} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Monitoring &amp; Timer Policies</CardTitle>
              <CardDescription>Server-enforced controls during live examinations.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border p-3.5 text-sm">
                <div>
                  <p className="font-semibold text-navy-900">Warn on Tab Visibility Switch</p>
                  <p className="text-xs text-muted-foreground">
                    Displays a gentle reminder without auto-disqualifying students.
                  </p>
                </div>
                <Switch
                  checked={settings.warnOnTabSwitch}
                  onCheckedChange={(v) => setSettings((s) => ({ ...s, warnOnTabSwitch: Boolean(v) }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border p-3.5 text-sm">
                <div>
                  <p className="font-semibold text-navy-900">Record Tab Visibility Audit Events</p>
                  <p className="text-xs text-muted-foreground">Logs tab switches for admin review in attempt reports.</p>
                </div>
                <Switch
                  checked={settings.recordTabSwitchEvents}
                  onCheckedChange={(v) => setSettings((s) => ({ ...s, recordTabSwitchEvents: Boolean(v) }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border p-3.5 text-sm">
                <div>
                  <p className="font-semibold text-navy-900">Limit Simultaneous Active Sessions</p>
                  <p className="text-xs text-muted-foreground">Refreshes attempt session token safely per active window.</p>
                </div>
                <Switch
                  checked={settings.limitSimultaneousSessions}
                  onCheckedChange={(v) => setSettings((s) => ({ ...s, limitSimultaneousSessions: Boolean(v) }))}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Default Result Release Mode">
                  <NativeSelect
                    value={settings.defaultResultReleaseMode}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, defaultResultReleaseMode: e.target.value as ResultReleaseMode }))
                    }
                  >
                    {RESULT_RELEASE_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Network Grace Window (sec)">
                  <Input
                    type="number"
                    min={0}
                    max={300}
                    value={settings.gracePeriodSeconds}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, gracePeriodSeconds: Number(e.target.value) || 0 }))
                    }
                  />
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Control in-dashboard alerts for tests and results.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {[
                { key: "notifyStudentsOnPublish", label: "Notify students when a test is published" },
                { key: "notifyStudentsOnResult", label: "Notify students when results become visible" },
                { key: "notifyFacultyOnSubmit", label: "Notify batch faculty when a student submits a test" },
                { key: "notifyAdminOnSubmit", label: "Notify administrator on every student submission" },
              ].map((item) => {
                const k = item.key as keyof Pick<
                  ExamSettingsDTO,
                  "notifyStudentsOnPublish" | "notifyStudentsOnResult" | "notifyFacultyOnSubmit" | "notifyAdminOnSubmit"
                >;
                return (
                  <label key={item.key} className="flex items-center justify-between rounded-xl border bg-surface px-4 py-3 text-sm">
                    <span className="font-medium text-navy-900">{item.label}</span>
                    <Switch
                      checked={settings[k]}
                      onCheckedChange={(v) => setSettings((s) => ({ ...s, [k]: Boolean(v) }))}
                    />
                  </label>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="accent" size="lg" disabled={saving}>
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save Global Exam Settings
          </Button>
        </div>
      </form>

      {/* Per-Faculty Permissions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-royal-600" /> Faculty Examination Permissions
          </CardTitle>
          <CardDescription>
            Enable or disable individual faculty privileges for Question Bank authoring, test creation, and live scheduling.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {facultyList.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No faculty portal accounts found. Create faculty login credentials under Faculty management first.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b bg-surface font-semibold text-slate-600 uppercase">
                    <th className="p-3">Faculty Member</th>
                    <th className="p-3">Create MCQ Questions</th>
                    <th className="p-3">Create Tests</th>
                    <th className="p-3">Schedule Live Tests</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {facultyList.map((f) => (
                    <tr key={f._id}>
                      <td className="p-3">
                        <p className="font-semibold text-navy-900">{f.name}</p>
                        <p className="text-[11px] text-slate-500">{f.designation}</p>
                      </td>
                      <td className="p-3">
                        <Switch
                          checked={f.examPermissions.canCreateQuestions}
                          onCheckedChange={(v) => void updateFacultyPerm(f, "canCreateQuestions", Boolean(v))}
                        />
                      </td>
                      <td className="p-3">
                        <Switch
                          checked={f.examPermissions.canCreateTests}
                          onCheckedChange={(v) => void updateFacultyPerm(f, "canCreateTests", Boolean(v))}
                        />
                      </td>
                      <td className="p-3">
                        <Switch
                          checked={f.examPermissions.canScheduleTests}
                          onCheckedChange={(v) => void updateFacultyPerm(f, "canScheduleTests", Boolean(v))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
