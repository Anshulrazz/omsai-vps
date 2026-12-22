"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { todayIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { AttendanceAuditLogDTO, AttendanceSessionDTO, BatchDTO } from "@/types";
import { AttendanceRegister, type RosterStudent } from "./attendance-register";

export function AdminTakeAttendance({
  batches,
  initialBatchId = "",
  initialDate = "",
  initialSessionId = "",
}: {
  batches: BatchDTO[];
  initialBatchId?: string;
  initialDate?: string;
  initialSessionId?: string;
}) {
  const [batchId, setBatchId] = useState(initialBatchId || batches[0]?._id || "");
  const [sessionDate, setSessionDate] = useState(initialDate || todayIST());
  const [overrideSchedule, setOverrideSchedule] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [loading, setLoading] = useState(false);

  const [session, setSession] = useState<AttendanceSessionDTO | null>(null);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AttendanceAuditLogDTO[]>([]);

  const loadSession = useCallback(async (sid: string) => {
    setLoading(true);
    const res = await apiFetch<{
      session: AttendanceSessionDTO;
      roster: RosterStudent[];
      auditLogs: AttendanceAuditLogDTO[];
    }>(`/api/admin/attendance/${sid}`);
    setLoading(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setSession(res.data.session);
    setRoster(res.data.roster);
    setAuditLogs(res.data.auditLogs);
  }, []);

  useEffect(() => {
    if (!initialSessionId) return;
    let active = true;
    apiFetch<{
      session: AttendanceSessionDTO;
      roster: RosterStudent[];
      auditLogs: AttendanceAuditLogDTO[];
    }>(`/api/admin/attendance/${initialSessionId}`).then((res) => {
      if (!active) return;
      if (res.success) {
        setSession(res.data.session);
        setRoster(res.data.roster);
        setAuditLogs(res.data.auditLogs);
      }
    });
    return () => {
      active = false;
    };
  }, [initialSessionId]);

  async function openRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!batchId || !sessionDate) {
      toast.error("Select a batch and date.");
      return;
    }
    setLoading(true);
    const res = await apiFetch<{ session: AttendanceSessionDTO; roster: RosterStudent[] }>("/api/admin/attendance", {
      method: "POST",
      json: {
        batchId,
        sessionDate,
        overrideSchedule,
        overrideReason: overrideReason.trim(),
      },
    });
    if (!res.success) {
      setLoading(false);
      toast.error(res.error.message);
      return;
    }
    await loadSession(res.data.session._id);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Take / Edit Batch Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Administrators can take or correct attendance for any batch, with optional schedule override.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Select Batch &amp; Date</CardTitle>
          <CardDescription>Open an existing register or create a new attendance session.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={openRegister} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-12 sm:items-end">
              <Field label="Training Batch" htmlFor="at-batch" className="sm:col-span-6">
                <NativeSelect id="at-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.batchName} ({formatTimeRange(b.startTime, b.endTime)}) [{b.status}]
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Attendance Date (IST)" htmlFor="at-date" className="sm:col-span-3">
                <Input
                  id="at-date"
                  type="date"
                  max={todayIST()}
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                />
              </Field>
              <div className="sm:col-span-3">
                <Button type="submit" variant="accent" className="w-full" disabled={loading || !batchId}>
                  {loading && <LoaderCircle className="animate-spin" />}
                  Open Register
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border bg-surface p-3.5 sm:flex-row sm:items-center">
              <label className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={overrideSchedule}
                  onChange={(e) => setOverrideSchedule(e.target.checked)}
                />
                Admin Schedule / Holiday Override (Extra Class)
              </label>
              {overrideSchedule && (
                <Input
                  className="h-9 flex-1 text-xs"
                  required
                  placeholder="Required reason for extra class / override…"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {session && (
        <AttendanceRegister
          key={session._id}
          mode="admin"
          session={session}
          initialRoster={roster}
          canEdit={true}
          auditLogs={auditLogs}
          onSaved={() => loadSession(session._id)}
        />
      )}
    </div>
  );
}
