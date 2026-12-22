"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  History,
  LoaderCircle,
  Lock,
  RotateCcw,
  Save,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatISTDateTime, formatTimeRange } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { AttendanceAuditLogDTO, AttendanceSessionDTO, AttendanceStatus } from "@/types";

export type RosterStudent = {
  studentId: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  joiningDate: string;
  status: AttendanceStatus | null;
  remarks: string;
  recordId: string | null;
};

const STATUS_OPTS: { value: AttendanceStatus; activeClass: string }[] = [
  { value: "Present", activeClass: "border-green-600 bg-green-600 text-white" },
  { value: "Absent", activeClass: "border-red-600 bg-red-600 text-white" },
  { value: "Late", activeClass: "border-amber-500 bg-amber-500 text-navy-950" },
  { value: "Leave", activeClass: "border-royal-600 bg-royal-600 text-white" },
];

export function AttendanceRegister({
  mode,
  session,
  initialRoster,
  canEdit,
  auditLogs: initialAuditLogs = [],
  onSaved,
}: {
  mode: "faculty" | "admin";
  session: AttendanceSessionDTO;
  initialRoster: RosterStudent[];
  canEdit: boolean;
  auditLogs?: AttendanceAuditLogDTO[];
  onSaved?: () => void;
}) {
  const [roster, setRoster] = useState<RosterStudent[]>(initialRoster);
  const [sessionRemarks, setSessionRemarks] = useState(session.remarks ?? "");
  const [sessionStatus, setSessionStatus] = useState(session.sessionStatus);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [changeReason, setChangeReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const batch = typeof session.batchId === "object" && session.batchId ? session.batchId : null;
  const course = typeof session.courseId === "object" && session.courseId ? session.courseId : null;
  const faculty = typeof session.facultyId === "object" && session.facultyId ? session.facultyId : null;

  const isSubmitted = sessionStatus === "Submitted";
  const isLocked = sessionStatus === "Locked";
  const isCancelled = sessionStatus === "Cancelled";
  const editable = canEdit && !isLocked && !isCancelled;

  const counts = {
    total: roster.length,
    present: roster.filter((r) => r.status === "Present").length,
    absent: roster.filter((r) => r.status === "Absent").length,
    late: roster.filter((r) => r.status === "Late").length,
    leave: roster.filter((r) => r.status === "Leave").length,
    unmarked: roster.filter((r) => r.status === null).length,
  };

  function setStatus(studentId: string, status: AttendanceStatus | null) {
    if (!editable) return;
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)));
  }

  function setRemarks(studentId: string, remarks: string) {
    if (!editable) return;
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, remarks } : r)));
  }

  function markAll(status: AttendanceStatus | null) {
    if (!editable) return;
    setRoster((prev) => prev.map((r) => ({ ...r, status })));
  }

  function requestSave() {
    if (roster.length === 0) {
      toast.error("No eligible students are assigned to this batch.");
      return;
    }
    if (counts.unmarked > 0) {
      toast.error(`${counts.unmarked} student(s) are still unmarked. Mark every student before saving.`);
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmSave(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitted && !changeReason.trim()) {
      toast.error("Provide a reason for editing submitted attendance.");
      return;
    }

    setSubmitting(true);
    const entries = roster.map((r) => ({
      studentId: r.studentId,
      status: r.status!,
      remarks: r.remarks,
    }));

    const base = mode === "admin" ? "/api/admin/attendance" : "/api/faculty/attendance";
    const endpoint = isSubmitted ? `${base}/${session._id}/update` : `${base}/${session._id}/${mode === "admin" ? "update" : "submit"}`;
    const method = isSubmitted || mode === "admin" ? "PATCH" : "POST";

    const res = await apiFetch<{ session: AttendanceSessionDTO }>(endpoint, {
      method,
      json: {
        records: entries,
        remarks: sessionRemarks,
        changeReason: changeReason.trim() || "Initial attendance submission",
      },
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    setSessionStatus(res.data.session.sessionStatus);
    setConfirmOpen(false);
    setChangeReason("");
    toast.success(isSubmitted ? "Attendance updated with audit log!" : "Attendance saved!");

    // Refresh session audit logs
    const detail = await apiFetch<{ auditLogs: AttendanceAuditLogDTO[] }>(`${base}/${session._id}`);
    if (detail.success) setAuditLogs(detail.data.auditLogs);
    onSaved?.();
  }

  return (
    <div className="space-y-6">
      {/* Official Institute Attendance Header */}
      <Card className="overflow-hidden border-navy-100">
        <div className="flex flex-col justify-between gap-4 bg-navy-900 px-6 py-5 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-saffron-400 uppercase">{SITE.name}</p>
            <h2 className="mt-1 font-heading text-xl font-bold text-white">
              {batch?.batchName ?? "Batch"} ({batch?.batchCode ?? ""})
            </h2>
            <p className="mt-1 text-sm text-navy-200">
              Course: <strong className="text-white">{course?.title ?? "—"}</strong> · Room:{" "}
              <strong className="text-white">{batch?.classroom ?? "—"}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isLocked ? "warning" : isCancelled ? "danger" : isSubmitted ? "success" : "accent"}>
              {sessionStatus}
            </Badge>
          </div>
        </div>
        <CardContent className="grid gap-4 bg-surface p-5 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Attendance Date (IST)</p>
            <p className="mt-0.5 font-semibold text-navy-900">{formatDateLabelIST(session.sessionDate)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Class Time</p>
            <p className="mt-0.5 font-semibold text-royal-700">{formatTimeRange(session.startTime, session.endTime)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Faculty</p>
            <p className="mt-0.5 font-semibold text-navy-900">{faculty?.name ?? "Institute Faculty"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Eligible Students</p>
            <p className="mt-0.5 font-semibold text-navy-900">{counts.total} student(s)</p>
          </div>
        </CardContent>
      </Card>

      {isLocked && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <Lock className="size-5 shrink-0" />
          <span>
            This attendance session is <strong>Locked</strong>.{" "}
            {mode === "admin" ? "Unlock it from All Batch Attendance to make corrections." : "Contact admin for any corrections."}
          </span>
        </div>
      )}

      {!editable && !isLocked && !isCancelled && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="size-5 shrink-0" />
          <span>The faculty editing window for this submitted session has closed. Contact an administrator for corrections.</span>
        </div>
      )}

      {isCancelled && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <XCircle className="size-5 shrink-0" />
          <span>This class session was marked Cancelled and is excluded from conducted classes.</span>
        </div>
      )}

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Students", value: counts.total, cls: "bg-white text-navy-900" },
          { label: "Present", value: counts.present, cls: "border-green-200 bg-green-50 text-green-800" },
          { label: "Absent", value: counts.absent, cls: "border-red-200 bg-red-50 text-red-800" },
          { label: "Late", value: counts.late, cls: "border-amber-200 bg-amber-50 text-amber-800" },
          { label: "Leave", value: counts.leave, cls: "border-royal-200 bg-royal-50 text-royal-800" },
          { label: "Not Marked", value: counts.unmarked, cls: "border-slate-200 bg-slate-100 text-slate-700" },
        ].map((item) => (
          <div key={item.label} className={cn("rounded-xl border p-3.5 text-center shadow-xs", item.cls)}>
            <p className="font-heading text-2xl font-extrabold">{item.value}</p>
            <p className="text-[11px] font-semibold uppercase">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions & Register Table */}
      {roster.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck />}
          title="No eligible students for this date"
          description="Only students with an active batch assignment whose joining date is on or before this session date appear in the register."
        />
      ) : (
        <Card>
          <CardHeader className="flex-col justify-between gap-4 border-b sm:flex-row sm:items-center">
            <div>
              <CardTitle>Attendance Register</CardTitle>
              <CardDescription>Select one status for each student. Default starts Unmarked.</CardDescription>
            </div>
            {editable && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => markAll("Present")}>
                  <CheckCircle2 className="text-green-600" /> Mark All Present
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => markAll("Absent")}>
                  <XCircle className="text-red-600" /> Mark All Absent
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => markAll(null)}>
                  <RotateCcw /> Reset All
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-surface text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <th className="p-3.5">Student ID</th>
                    <th className="p-3.5">Student Name</th>
                    <th className="p-3.5">Attendance Status</th>
                    <th className="p-3.5">Remarks (Optional)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {roster.map((row) => (
                    <tr key={row.studentId} className="hover:bg-surface/60">
                      <td className="p-3.5 font-mono text-xs font-semibold text-royal-700">{row.studentCode}</td>
                      <td className="p-3.5">
                        <p className="font-semibold text-navy-900">{row.fullName}</p>
                        <p className="text-xs text-muted-foreground">{row.phone}</p>
                      </td>
                      <td className="p-3.5">
                        <div role="radiogroup" aria-label={`Attendance for ${row.fullName}`} className="flex flex-wrap gap-1.5">
                          {STATUS_OPTS.map((opt) => {
                            const selected = row.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                disabled={!editable}
                                onClick={() => setStatus(row.studentId, opt.value)}
                                className={cn(
                                  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                                  selected
                                    ? opt.activeClass
                                    : "border-border bg-white text-slate-600 hover:border-navy-300 hover:text-navy-900",
                                  !editable && "cursor-not-allowed opacity-75",
                                )}
                              >
                                {opt.value}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <Input
                          value={row.remarks}
                          disabled={!editable}
                          onChange={(e) => setRemarks(row.studentId, e.target.value)}
                          placeholder="Optional note…"
                          className="h-9 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t bg-surface p-5 sm:flex-row sm:items-end">
              <Field label="Session Remarks (optional)" htmlFor="sess-remarks" className="flex-1">
                <Input
                  id="sess-remarks"
                  disabled={!editable}
                  value={sessionRemarks}
                  onChange={(e) => setSessionRemarks(e.target.value)}
                  placeholder="Topic covered or session observation…"
                />
              </Field>
              {editable && (
                <Button type="button" variant="accent" size="lg" onClick={requestSave}>
                  <Save /> {isSubmitted ? "Save Corrections" : "Save Attendance"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Audit Logs */}
      {auditLogs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="size-4 text-royal-600" /> Attendance Audit History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {auditLogs.map((log) => {
              const stu = typeof log.studentId === "object" && log.studentId ? log.studentId : null;
              const actor = typeof log.changedBy === "object" && log.changedBy ? log.changedBy : null;
              return (
                <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-surface p-3 text-xs">
                  <div>
                    <span className="font-semibold text-navy-900">{stu?.fullName ?? "Student"}</span>:{" "}
                    <StatusBadge status={log.previousStatus === "Present" ? "approved" : log.previousStatus === "Absent" ? "rejected" : "pending"} className="mx-1" />{" "}
                    <span className="font-semibold">{log.previousStatus} → {log.newStatus}</span>
                    {log.changeReason && <span className="ml-2 text-muted-foreground">({log.changeReason})</span>}
                  </div>
                  <span className="text-slate-500">
                    {actor?.fullName ?? "User"} · {formatISTDateTime(log.changedAt)}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Save Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isSubmitted ? "Confirm Attendance Corrections" : "Confirm Attendance Submission"}</DialogTitle>
            <DialogDescription>
              Review the summary below before saving to MongoDB for {formatDateLabelIST(session.sessionDate)}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={confirmSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Present</p>
                <p className="font-bold text-green-700">{counts.present}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Absent</p>
                <p className="font-bold text-red-700">{counts.absent}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Late</p>
                <p className="font-bold text-amber-700">{counts.late}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Leave</p>
                <p className="font-bold text-royal-700">{counts.leave}</p>
              </div>
            </div>

            {isSubmitted && (
              <Field label="Reason for Correction / Edit" htmlFor="corr-reason" required>
                <Textarea
                  id="corr-reason"
                  required
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="e.g., Student arrived late with permission; corrected from Absent to Late"
                />
              </Field>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={submitting}>
                {submitting && <LoaderCircle className="animate-spin" />}
                Confirm &amp; Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
