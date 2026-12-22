"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, GraduationCap, LoaderCircle, Pencil, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/http";
import { cn, formatDate, formatINR } from "@/lib/utils";
import type { ApplicationDTO, EnquiryDTO } from "@/types";

type StudentRow = {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  status: "active" | "inactive";
  interestedCourse: { _id: string; title: string; code: string } | null;
  applicationCount: number;
  approvedCount: number;
  createdAt: string;
};

type StudentDetail = {
  student: StudentRow;
  applications: ApplicationDTO[];
  enquiries: EnquiryDTO[];
};

export function AdminStudentsManager({ initialTab = "students" }: { initialTab?: "students" | "applications" }) {
  const [tab, setTab] = useState<"students" | "applications">(initialTab);

  // Students state
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentStatus, setStudentStatus] = useState("");
  const [loadingStudents, setLoadingStudents] = useState(true);

  // Applications state
  const [apps, setApps] = useState<ApplicationDTO[]>([]);
  const [appQuery, setAppQuery] = useState("");
  const [appStatus, setAppStatus] = useState("");
  const [loadingApps, setLoadingApps] = useState(true);

  // Student Detail / Edit modal
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [editStudent, setEditStudent] = useState<StudentRow | null>(null);
  const [editForm, setEditForm] = useState({ fullName: "", phone: "", email: "", status: "active" as "active" | "inactive" });
  const [savingStudent, setSavingStudent] = useState(false);

  // Application review modal
  const [reviewApp, setReviewApp] = useState<ApplicationDTO | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ApplicationDTO["applicationStatus"]>("pending");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [savingApp, setSavingApp] = useState(false);

  const refreshStudents = useCallback(async () => {
    setLoadingStudents(true);
    const sp = new URLSearchParams({ limit: "50" });
    if (studentQuery.trim()) sp.set("q", studentQuery.trim());
    if (studentStatus) sp.set("status", studentStatus);
    const res = await apiFetch<StudentRow[]>(`/api/admin/students?${sp.toString()}`);
    if (res.success) setStudents(res.data);
    setLoadingStudents(false);
  }, [studentQuery, studentStatus]);

  const refreshApplications = useCallback(async () => {
    setLoadingApps(true);
    const sp = new URLSearchParams({ limit: "50" });
    if (appQuery.trim()) sp.set("q", appQuery.trim());
    if (appStatus) sp.set("status", appStatus);
    const res = await apiFetch<ApplicationDTO[]>(`/api/applications?${sp.toString()}`);
    if (res.success) setApps(res.data);
    setLoadingApps(false);
  }, [appQuery, appStatus]);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ limit: "50" });
    if (studentQuery.trim()) sp.set("q", studentQuery.trim());
    if (studentStatus) sp.set("status", studentStatus);
    apiFetch<StudentRow[]>(`/api/admin/students?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setStudents(res.data);
      setLoadingStudents(false);
    });
    return () => {
      active = false;
    };
  }, [studentQuery, studentStatus]);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams({ limit: "50" });
    if (appQuery.trim()) sp.set("q", appQuery.trim());
    if (appStatus) sp.set("status", appStatus);
    apiFetch<ApplicationDTO[]>(`/api/applications?${sp.toString()}`).then((res) => {
      if (!active) return;
      if (res.success) setApps(res.data);
      setLoadingApps(false);
    });
    return () => {
      active = false;
    };
  }, [appQuery, appStatus]);

  async function openStudentDetail(id: string) {
    const res = await apiFetch<StudentDetail>(`/api/admin/students/${id}`);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setDetail(res.data);
  }

  function openStudentEdit(s: StudentRow) {
    setEditStudent(s);
    setEditForm({ fullName: s.fullName, phone: s.phone, email: s.email, status: s.status });
  }

  async function saveStudentRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!editStudent) return;
    setSavingStudent(true);
    const res = await apiFetch<StudentRow>(`/api/admin/students/${editStudent._id}`, {
      method: "PATCH",
      json: editForm,
    });
    setSavingStudent(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Student record updated");
    setEditStudent(null);
    refreshStudents();
  }

  async function toggleStudentStatus(s: StudentRow, active: boolean) {
    const res = await apiFetch<StudentRow>(`/api/admin/students/${s._id}`, {
      method: "PATCH",
      json: { status: active ? "active" : "inactive" },
    });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setStudents((prev) => prev.map((row) => (row._id === s._id ? { ...row, status: active ? "active" : "inactive" } : row)));
    toast.success(active ? "Account activated" : "Account deactivated");
  }

  function openReview(app: ApplicationDTO) {
    setReviewApp(app);
    setReviewStatus(app.applicationStatus);
    setReviewRemarks(app.adminRemarks ?? "");
  }

  async function saveApplicationReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewApp) return;
    setSavingApp(true);
    const res = await apiFetch<ApplicationDTO>(`/api/applications/${reviewApp._id}`, {
      method: "PATCH",
      json: { applicationStatus: reviewStatus, adminRemarks: reviewRemarks.trim() },
    });
    setSavingApp(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Application status updated");
    setReviewApp(null);
    refreshApplications();
    refreshStudents();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Students &amp; Course Applications</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage registered student accounts and confirm or review course admission applications.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        <button
          type="button"
          onClick={() => setTab("students")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            tab === "students" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <Users className="size-4" /> Registered Students ({students.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("applications")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            tab === "applications" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <GraduationCap className="size-4" /> Course Applications ({apps.length})
        </button>
      </div>

      {tab === "students" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Search by name, mobile, or email…"
                  className="pl-10"
                />
              </div>
              <div className="sm:col-span-4">
                <NativeSelect value={studentStatus} onChange={(e) => setStudentStatus(e.target.value)}>
                  <option value="">All Account Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </NativeSelect>
              </div>
            </CardContent>
          </Card>

          {loadingStudents ? (
            <Card>
              <CardContent className="flex items-center justify-center p-12 text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading students…
              </CardContent>
            </Card>
          ) : students.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title="No students found"
              description="Registered student accounts will appear here."
            />
          ) : (
            <div className="grid gap-3">
              {students.map((s) => (
                <Card key={s._id}>
                  <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-heading text-base font-bold text-navy-900">{s.fullName}</h2>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {s.phone} · {s.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Joined {formatDate(s.createdAt)} · {s.applicationCount} application(s) ({s.approvedCount} confirmed)
                        {s.interestedCourse ? ` · Interested: ${s.interestedCourse.code}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 self-end lg:self-center">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                        <Switch checked={s.status === "active"} onCheckedChange={(v) => toggleStudentStatus(s, v)} />
                        Active
                      </label>
                      <Button variant="outline" size="sm" onClick={() => openStudentDetail(s._id)}>
                        <Eye /> Details
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openStudentEdit(s)}>
                        <Pencil /> Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "applications" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={appQuery}
                  onChange={(e) => setAppQuery(e.target.value)}
                  placeholder="Search by student name, phone, or course…"
                  className="pl-10"
                />
              </div>
              <div className="sm:col-span-4">
                <NativeSelect value={appStatus} onChange={(e) => setAppStatus(e.target.value)}>
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="under-review">Under Review</option>
                  <option value="approved">Admission Confirmed</option>
                  <option value="rejected">Not Approved</option>
                  <option value="cancelled">Cancelled</option>
                </NativeSelect>
              </div>
            </CardContent>
          </Card>

          {loadingApps ? (
            <Card>
              <CardContent className="flex items-center justify-center p-12 text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 size-4 animate-spin" /> Loading applications…
              </CardContent>
            </Card>
          ) : apps.length === 0 ? (
            <EmptyState
              icon={<GraduationCap />}
              title="No applications found"
              description="Course applications submitted by students will appear here for review."
            />
          ) : (
            <div className="grid gap-3">
              {apps.map((app) => {
                const st = typeof app.studentId === "object" && app.studentId ? app.studentId : null;
                const cr = typeof app.courseId === "object" && app.courseId ? app.courseId : null;
                return (
                  <Card key={app._id}>
                    <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-heading text-base font-bold text-navy-900">
                            {st?.fullName ?? "Student"} — {cr ? `${cr.code} (${cr.title})` : "Course"}
                          </h2>
                          <StatusBadge status={app.applicationStatus} />
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {app.selectedDuration} · {formatINR(app.selectedFee)} · {st?.phone} · Applied{" "}
                          {formatDate(app.appliedAt)}
                        </p>
                        {app.studentNote && (
                          <p className="mt-1.5 text-xs text-slate-600">
                            <strong>Student note:</strong> {app.studentNote}
                          </p>
                        )}
                        {app.adminRemarks && (
                          <p className="mt-1 text-xs text-royal-700">
                            <strong>Admin remarks:</strong> {app.adminRemarks}
                          </p>
                        )}
                      </div>
                      <Button variant="accent" size="sm" onClick={() => openReview(app)} className="self-end lg:self-center">
                        Update Status
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Student Detail Modal */}
      <Dialog open={detail !== null} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.student.fullName}</DialogTitle>
            <DialogDescription>
              {detail?.student.email} · {detail?.student.phone}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-5">
              <div>
                <h3 className="font-heading text-sm font-semibold text-navy-900">Course Applications</h3>
                {detail.applications.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No course applications.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {detail.applications.map((a) => {
                      const c = typeof a.courseId === "object" && a.courseId ? a.courseId : null;
                      return (
                        <li key={a._id} className="flex items-center justify-between rounded-xl border bg-surface p-3 text-sm">
                          <span>
                            <strong>{c?.code}</strong> — {a.selectedDuration} ({formatINR(a.selectedFee)})
                          </span>
                          <StatusBadge status={a.applicationStatus} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="font-heading text-sm font-semibold text-navy-900">Enquiries</h3>
                {detail.enquiries.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No enquiries linked to this student.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {detail.enquiries.map((e) => (
                      <li key={e._id} className="rounded-xl border bg-surface p-3 text-sm">
                        <div className="flex items-center justify-between">
                          <strong>{e.subject || e.courseInterested || "Enquiry"}</strong>
                          <StatusBadge status={e.status} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{e.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Student Modal */}
      <Dialog open={editStudent !== null} onOpenChange={(o) => !o && setEditStudent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Student Record</DialogTitle>
            <DialogDescription>Update contact details or account status.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveStudentRecord} className="space-y-4">
            <Field label="Full Name" htmlFor="es-name" required>
              <Input
                id="es-name"
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              />
            </Field>
            <Field label="Mobile Number" htmlFor="es-phone" required>
              <Input
                id="es-phone"
                required
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </Field>
            <Field label="Email Address" htmlFor="es-email" required>
              <Input
                id="es-email"
                type="email"
                required
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </Field>
            <Field label="Account Status" htmlFor="es-status">
              <NativeSelect
                id="es-status"
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value as "active" | "inactive" })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </NativeSelect>
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditStudent(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingStudent}>
                {savingStudent && <LoaderCircle className="animate-spin" />}
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Application Modal */}
      <Dialog open={reviewApp !== null} onOpenChange={(o) => !o && setReviewApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Course Application</DialogTitle>
            <DialogDescription>
              Approving this application notifies the student and confirms their admission.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveApplicationReview} className="space-y-4">
            <Field label="Admission Status" htmlFor="ra-status">
              <NativeSelect
                id="ra-status"
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as ApplicationDTO["applicationStatus"])}
              >
                <option value="pending">Pending</option>
                <option value="under-review">Under Review</option>
                <option value="approved">Admission Confirmed (Approved)</option>
                <option value="rejected">Not Approved</option>
                <option value="cancelled">Cancelled</option>
              </NativeSelect>
            </Field>
            <Field label="Remarks for Student (optional)" htmlFor="ra-remarks">
              <Textarea
                id="ra-remarks"
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder="e.g., Please visit the institute desk with documents to join the morning batch."
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReviewApp(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={savingApp}>
                {savingApp && <LoaderCircle className="animate-spin" />}
                Save Status
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
