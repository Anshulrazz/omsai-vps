"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { todayIST } from "@/lib/attendance-time";
import { formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { AttendanceAuditLogDTO, AttendanceSessionDTO, BatchDTO } from "@/types";
import { AttendanceRegister, type RosterStudent } from "./attendance-register";

export function FacultyTakeAttendance({
  initialBatchId = "",
  initialDate = "",
  initialSessionId = "",
}: {
  initialBatchId?: string;
  initialDate?: string;
  initialSessionId?: string;
}) {
  const [batches, setBatches] = useState<BatchDTO[]>([]);
  const [batchId, setBatchId] = useState(initialBatchId);
  const [sessionDate, setSessionDate] = useState(initialDate || todayIST());
  const [loadingBatches, setLoadingBatches] = useState(true);

  const [opening, setOpening] = useState(false);
  const [activeSession, setActiveSession] = useState<AttendanceSessionDTO | null>(null);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [canEdit, setCanEdit] = useState(true);
  const [auditLogs, setAuditLogs] = useState<AttendanceAuditLogDTO[]>([]);

  const loadSessionById = useCallback(async (sid: string) => {
    setOpening(true);
    const res = await apiFetch<{
      session: AttendanceSessionDTO;
      roster: RosterStudent[];
      canEdit: boolean;
      auditLogs: AttendanceAuditLogDTO[];
    }>(`/api/faculty/attendance/${sid}`);
    setOpening(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setActiveSession(res.data.session);
    setRoster(res.data.roster);
    setCanEdit(res.data.canEdit);
    setAuditLogs(res.data.auditLogs);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ batches: BatchDTO[] }>("/api/faculty/batches").then((res) => {
      if (!active) return;
      if (res.success) {
        setBatches(res.data.batches);
        if (!initialBatchId && res.data.batches[0]) {
          setBatchId(res.data.batches[0]._id);
        }
      }
      setLoadingBatches(false);
    });
    return () => {
      active = false;
    };
  }, [initialBatchId]);

  useEffect(() => {
    if (!initialSessionId) return;
    let active = true;
    apiFetch<{
      session: AttendanceSessionDTO;
      roster: RosterStudent[];
      canEdit: boolean;
      auditLogs: AttendanceAuditLogDTO[];
    }>(`/api/faculty/attendance/${initialSessionId}`).then((res) => {
      if (!active) return;
      if (res.success) {
        setActiveSession(res.data.session);
        setRoster(res.data.roster);
        setCanEdit(res.data.canEdit);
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
    setOpening(true);
    const res = await apiFetch<{ session: AttendanceSessionDTO; roster: RosterStudent[] }>("/api/faculty/attendance", {
      method: "POST",
      json: { batchId, sessionDate },
    });
    if (!res.success) {
      setOpening(false);
      toast.error(res.error.message);
      return;
    }
    await loadSessionById(res.data.session._id);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Take Daily Attendance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Select your assigned batch and class date to open the attendance register.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Select Batch &amp; Date</CardTitle>
          <CardDescription>Only active batches assigned to you on scheduled days are permitted.</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingBatches ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> Loading assigned batches…
            </div>
          ) : batches.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck />}
              title="No assigned batches"
              description="Ask the institute administrator to assign a batch to your faculty profile."
            />
          ) : (
            <form onSubmit={openRegister} className="grid gap-4 sm:grid-cols-12 sm:items-end">
              <Field label="Assigned Batch" htmlFor="ft-batch" className="sm:col-span-6">
                <NativeSelect id="ft-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.batchName} ({formatTimeRange(b.startTime, b.endTime)}) — {b.classroom}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Attendance Date (IST)" htmlFor="ft-date" className="sm:col-span-3">
                <Input
                  id="ft-date"
                  type="date"
                  max={todayIST()}
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                />
              </Field>
              <div className="sm:col-span-3">
                <Button type="submit" variant="accent" className="w-full" disabled={opening}>
                  {opening && <LoaderCircle className="animate-spin" />}
                  Load Register
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {activeSession && (
        <AttendanceRegister
          key={activeSession._id}
          mode="faculty"
          session={activeSession}
          initialRoster={roster}
          canEdit={canEdit}
          auditLogs={auditLogs}
          onSaved={() => loadSessionById(activeSession._id)}
        />
      )}
    </div>
  );
}
