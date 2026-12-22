"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  ClipboardList,
  Download,
  History,
  LoaderCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import {
  formatISTDate,
  formatISTDateTime,
  formatStudentCode,
  formatTimeRange,
} from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import type { BatchAssignmentDTO, BatchDTO, BatchHistoryDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

type AvailBatch = BatchDTO & {
  availabilityLabel: string;
  hasConflict: boolean;
  conflictReason: string;
};

export function StudentBatchDirectory({
  courses,
  batches,
  faculty,
  initialBatchId = "",
}: {
  courses: CourseRef[];
  batches: BatchDTO[];
  faculty: FacultyRef[];
  initialBatchId?: string;
}) {
  const [rows, setRows] = useState<BatchAssignmentDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState(initialBatchId);
  const [facultyFilter, setFacultyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("newest");

  // History modal
  const [historyTarget, setHistoryTarget] = useState<BatchAssignmentDTO | null>(null);
  const [historyList, setHistoryList] = useState<BatchHistoryDTO[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState<BatchAssignmentDTO | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editStatus, setEditStatus] = useState<BatchAssignmentDTO["assignmentStatus"]>("active");
  const [editRemarks, setEditRemarks] = useState("");
  const [editReason, setEditReason] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Transfer modal
  const [transferTarget, setTransferTarget] = useState<BatchAssignmentDTO | null>(null);
  const [transferOptions, setTransferOptions] = useState<AvailBatch[]>([]);
  const [loadingTransfer, setLoadingTransfer] = useState(false);
  const [newBatchId, setNewBatchId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [overrideConflict, setOverrideConflict] = useState(false);
  const [savingTransfer, setSavingTransfer] = useState(false);

  const buildParams = useCallback(
    (pg = page) => {
      const sp = new URLSearchParams({ page: String(pg), limit: "20", sort });
      if (q.trim()) sp.set("q", q.trim());
      if (courseFilter) sp.set("courseId", courseFilter);
      if (batchFilter) sp.set("batchId", batchFilter);
      if (facultyFilter) sp.set("facultyId", facultyFilter);
      if (statusFilter) sp.set("status", statusFilter);
      return sp;
    },
    [page, sort, q, courseFilter, batchFilter, facultyFilter, statusFilter],
  );

  const refresh = useCallback(async () => {
    const sp = buildParams(page);
    const res = await apiFetch<BatchAssignmentDTO[]>(`/api/admin/batch-assignments?${sp.toString()}`);
    if (res.success) {
      setRows(res.data);
      setTotal(res.meta?.total ?? res.data.length);
      setTotalPages(res.meta?.totalPages ?? 1);
    }
    setLoading(false);
  }, [buildParams, page]);

  useEffect(() => {
    let active = true;
    const sp = buildParams(page);
    apiFetch<BatchAssignmentDTO[]>(`/api/admin/batch-assignments?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) {
        setRows(res.data);
        setTotal(res.meta?.total ?? res.data.length);
        setTotalPages(res.meta?.totalPages ?? 1);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [buildParams, page]);

  async function openHistory(row: BatchAssignmentDTO) {
    setHistoryTarget(row);
    setLoadingHistory(true);
    const res = await apiFetch<BatchHistoryDTO[]>(`/api/admin/batch-assignments/${row._id}/history`);
    if (res.success) setHistoryList(res.data);
    else toast.error(res.error.message);
    setLoadingHistory(false);
  }

  function openEdit(row: BatchAssignmentDTO) {
    setEditTarget(row);
    setEditDate(row.joiningDate ? new Date(row.joiningDate).toISOString().slice(0, 10) : "");
    setEditStatus(row.assignmentStatus);
    setEditRemarks(row.adminRemarks ?? "");
    setEditReason("");
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    const res = await apiFetch(`/api/admin/batch-assignments/${editTarget._id}`, {
      method: "PATCH",
      json: {
        joiningDate: editDate,
        assignmentStatus: editStatus,
        adminRemarks: editRemarks,
        changeReason: editReason,
      },
    });
    setSavingEdit(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Assignment updated");
    setEditTarget(null);
    refresh();
  }

  async function openTransfer(row: BatchAssignmentDTO) {
    setTransferTarget(row);
    setNewBatchId("");
    setTransferReason("");
    setOverrideConflict(false);
    setLoadingTransfer(true);

    const stuId = typeof row.studentId === "object" && row.studentId ? row.studentId._id : String(row.studentId ?? "");
    const cId = typeof row.courseId === "object" && row.courseId ? row.courseId._id : String(row.courseId ?? "");
    const sp = new URLSearchParams({
      courseId: cId,
      studentId: stuId,
      excludeAssignmentId: row._id,
    });
    const res = await apiFetch<AvailBatch[]>(`/api/admin/batches/availability?${sp.toString()}`);
    if (res.success) {
      const currentBatchId = typeof row.batchId === "object" && row.batchId ? row.batchId._id : String(row.batchId ?? "");
      setTransferOptions(res.data.filter((b) => b._id !== currentBatchId));
    } else {
      toast.error(res.error.message);
    }
    setLoadingTransfer(false);
  }

  const chosenTransferBatch = transferOptions.find((b) => b._id === newBatchId) ?? null;

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferTarget || !newBatchId) return;
    setSavingTransfer(true);
    const res = await apiFetch("/api/admin/batches/transfer", {
      method: "POST",
      json: {
        assignmentId: transferTarget._id,
        newBatchId,
        changeReason: transferReason,
        overrideConflict,
      },
    });
    setSavingTransfer(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Student transferred to new batch");
    setTransferTarget(null);
    refresh();
  }

  async function toggleSuspend(row: BatchAssignmentDTO) {
    const nextStatus = row.assignmentStatus === "suspended" ? "active" : "suspended";
    const res = await apiFetch(`/api/admin/batch-assignments/${row._id}`, {
      method: "PATCH",
      json: {
        assignmentStatus: nextStatus,
        changeReason: nextStatus === "suspended" ? "Suspended by administrator" : "Reactivated by administrator",
      },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success(nextStatus === "suspended" ? "Assignment suspended" : "Assignment reactivated");
    refresh();
  }

  async function removeAssignment(id: string) {
    const res = await apiFetch(`/api/admin/batch-assignments/${id}`, { method: "DELETE" });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Assignment removed");
    refresh();
  }

  const csvUrl = `/api/admin/batch-assignments?${buildParams(1).toString()}&format=csv`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Student Batch Directory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search, filter, transfer, update, and export student batch assignment records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={csvUrl} download="student-batch-records.csv">
              <Download /> Export CSV
            </a>
          </Button>
          <Button asChild variant="accent">
            <Link href="/admin/batches/assign">
              <UserPlus /> Assign Student
            </Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search Student ID, name, mobile…"
              className="pl-10"
            />
          </div>
          <NativeSelect
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.code}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={batchFilter}
            onChange={(e) => {
              setBatchFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.batchCode} — {b.batchName}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={facultyFilter}
            onChange={(e) => {
              setFacultyFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Faculty</option>
            {faculty.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </NativeSelect>
          <div className="grid grid-cols-2 gap-2">
            <NativeSelect
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="completed">Completed</option>
              <option value="removed">Removed</option>
            </NativeSelect>
            <NativeSelect value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">Newest</option>
              <option value="joining">Joining</option>
              <option value="name">Name</option>
              <option value="timing">Timing</option>
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center p-12 text-sm text-muted-foreground">
            <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading batch directory…
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No student batch records found"
          description="Assign eligible students to a batch to track their schedule, joining date, and transfer history."
          action={
            <Button asChild variant="accent">
              <Link href="/admin/batches/assign">Assign Students</Link>
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-white shadow-soft">
          <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b bg-surface text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <th className="p-3.5">Student ID</th>
                <th className="p-3.5">Student Name</th>
                <th className="p-3.5">Mobile</th>
                <th className="p-3.5">Enrolled Course</th>
                <th className="p-3.5">Assigned Batch</th>
                <th className="p-3.5">Timing</th>
                <th className="p-3.5">Faculty</th>
                <th className="p-3.5">Joining Date</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => {
                const stu = typeof row.studentId === "object" && row.studentId ? row.studentId : null;
                const cr = typeof row.courseId === "object" && row.courseId ? row.courseId : null;
                const bt = typeof row.batchId === "object" && row.batchId ? row.batchId : null;
                const fac = bt && typeof bt.facultyId === "object" && bt.facultyId ? bt.facultyId.name : "Not Assigned";
                const removed = row.assignmentStatus === "removed";
                return (
                  <tr key={row._id} className="hover:bg-surface/60">
                    <td className="p-3.5 font-mono text-xs font-semibold text-royal-700">
                      {stu ? formatStudentCode(stu) : "—"}
                    </td>
                    <td className="p-3.5 font-semibold text-navy-900">{stu?.fullName ?? "Student"}</td>
                    <td className="p-3.5 text-slate-600">{stu?.phone ?? "—"}</td>
                    <td className="p-3.5">
                      <span className="font-semibold text-navy-900">{cr?.code ?? "—"}</span>
                    </td>
                    <td className="p-3.5">
                      <div className="font-medium text-navy-900">{bt?.batchName ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">{bt?.classroom ?? ""}</div>
                    </td>
                    <td className="p-3.5 whitespace-nowrap text-slate-700">
                      {bt ? formatTimeRange(bt.startTime, bt.endTime) : "—"}
                    </td>
                    <td className="p-3.5 text-slate-600">{fac}</td>
                    <td className="p-3.5 whitespace-nowrap text-slate-600">{formatISTDate(row.joiningDate)}</td>
                    <td className="p-3.5">
                      <StatusBadge status={row.assignmentStatus} />
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="View History"
                          aria-label="View History"
                          onClick={() => openHistory(row)}
                        >
                          <History className="size-4" />
                        </Button>
                        {!removed && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Edit Assignment"
                              aria-label="Edit Assignment"
                              onClick={() => openEdit(row)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Transfer Batch"
                              aria-label="Transfer Batch"
                              onClick={() => openTransfer(row)}
                            >
                              <ArrowRightLeft className="size-4 text-royal-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title={row.assignmentStatus === "suspended" ? "Reactivate" : "Suspend"}
                              aria-label={row.assignmentStatus === "suspended" ? "Reactivate" : "Suspend"}
                              onClick={() => toggleSuspend(row)}
                            >
                              {row.assignmentStatus === "suspended" ? (
                                <PlayCircle className="size-4 text-green-700" />
                              ) : (
                                <PauseCircle className="size-4 text-amber-600" />
                              )}
                            </Button>
                            <ConfirmDialog
                              title="Remove batch assignment?"
                              description={`Remove ${stu?.fullName ?? "this student"} from ${bt?.batchName ?? "the batch"}? History will remain preserved.`}
                              confirmLabel="Remove"
                              onConfirm={() => removeAssignment(row._id)}
                              trigger={
                                <Button variant="ghost" size="icon-sm" title="Remove" aria-label="Remove assignment">
                                  <Trash2 className="size-4 text-red-600" />
                                </Button>
                              }
                            />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing page {page} of {totalPages} ({total} total record(s))
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* History Modal */}
      <Dialog open={historyTarget !== null} onOpenChange={(o) => !o && setHistoryTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Assignment History</DialogTitle>
            <DialogDescription>
              Immutable audit trail of batch assignments, transfers, and schedule changes.
            </DialogDescription>
          </DialogHeader>
          {loadingHistory ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading history…
            </div>
          ) : historyList.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No history records found.</p>
          ) : (
            <ol className="space-y-3">
              {historyList.map((h) => {
                const prevB = typeof h.previousBatchId === "object" && h.previousBatchId ? h.previousBatchId : null;
                const newB = typeof h.newBatchId === "object" && h.newBatchId ? h.newBatchId : null;
                const adminObj = typeof h.changedBy === "object" && h.changedBy ? h.changedBy : null;
                return (
                  <li key={h._id} className="rounded-xl border bg-surface p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-heading font-bold text-navy-900 capitalize">
                        {h.actionType.replace("_", " ")}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatISTDateTime(h.changedAt)}</span>
                    </div>
                    <p className="mt-1.5 text-slate-700">
                      {prevB ? `${prevB.batchName} (${formatTimeRange(h.previousStartTime, h.previousEndTime)}) → ` : ""}
                      {newB ? `${newB.batchName} (${formatTimeRange(h.newStartTime, h.newEndTime)})` : "Removed"}
                    </p>
                    {h.changeReason && (
                      <p className="mt-1 text-xs text-slate-600">
                        <strong>Reason:</strong> {h.changeReason}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">Changed by: {adminObj?.fullName ?? "Administrator"}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Assignment Modal */}
      <Dialog open={editTarget !== null} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Batch Assignment</DialogTitle>
            <DialogDescription>Update joining date, status, or remarks.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <Field label="Joining Date" htmlFor="ea-date" required>
              <Input id="ea-date" type="date" required value={editDate} onChange={(e) => setEditDate(e.target.value)} />
            </Field>
            <Field label="Status" htmlFor="ea-status">
              <NativeSelect
                id="ea-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as BatchAssignmentDTO["assignmentStatus"])}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="completed">Completed</option>
              </NativeSelect>
            </Field>
            <Field label="Admin Remarks" htmlFor="ea-rem">
              <Textarea id="ea-rem" value={editRemarks} onChange={(e) => setEditRemarks(e.target.value)} />
            </Field>
            <Field label="Reason for Change (recorded in history)" htmlFor="ea-reason">
              <Input id="ea-reason" value={editReason} onChange={(e) => setEditReason(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingEdit}>
                {savingEdit && <LoaderCircle className="animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transfer Batch Modal */}
      <Dialog open={transferTarget !== null} onOpenChange={(o) => !o && setTransferTarget(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Transfer Student to Another Batch</DialogTitle>
            <DialogDescription>
              Historical records are preserved automatically and the student will receive a notification.
            </DialogDescription>
          </DialogHeader>
          {loadingTransfer ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading available batches…
            </div>
          ) : transferOptions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No other batches exist for this course. Create another batch first.
            </p>
          ) : (
            <form onSubmit={submitTransfer} className="space-y-4">
              <Field label="Target Batch" htmlFor="tr-batch" required>
                <NativeSelect
                  id="tr-batch"
                  required
                  value={newBatchId}
                  onChange={(e) => {
                    setNewBatchId(e.target.value);
                    setOverrideConflict(false);
                  }}
                >
                  <option value="">Choose target batch…</option>
                  {transferOptions.map((b) => (
                    <option
                      key={b._id}
                      value={b._id}
                      disabled={b.status !== "active" || (b.availableSeats ?? 0) <= 0}
                    >
                      {b.batchName} ({formatTimeRange(b.startTime, b.endTime)}) — {b.availableSeats} left [{b.availabilityLabel}]
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              {chosenTransferBatch?.hasConflict && (
                <label className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4"
                    checked={overrideConflict}
                    onChange={(e) => setOverrideConflict(e.target.checked)}
                  />
                  <span>
                    <AlertTriangle className="mr-1 inline size-3.5" />
                    {chosenTransferBatch.conflictReason}. Check to authorize overlap.
                  </span>
                </label>
              )}

              <Field label="Reason for Transfer" htmlFor="tr-reason" required>
                <Textarea
                  id="tr-reason"
                  required
                  placeholder="e.g., Student requested evening batch due to college timings"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                />
              </Field>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setTransferTarget(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  disabled={savingTransfer || !newBatchId || (chosenTransferBatch?.hasConflict && !overrideConflict)}
                >
                  {savingTransfer && <LoaderCircle className="animate-spin" />}
                  Confirm Transfer
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
