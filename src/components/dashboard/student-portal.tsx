"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  Clock,
  FileCheck2,
  GraduationCap,
  Inbox,
  IndianRupee,
  KeyRound,
  Library,
  LoaderCircle,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { StudentAttendanceView, type StudentAttendanceData } from "./student-attendance-view";
import { StudentBatchView } from "./student-batch-view";
import { StudentExamsView } from "./student-exams-view";
import { StudentMaterialsView } from "./student-materials-view";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState, Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { apiFetch, applyFieldErrors } from "@/lib/http";
import { cn, formatDate, formatINR } from "@/lib/utils";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordInput,
  type ProfileInput,
} from "@/lib/validations/auth";
import type {
  ApplicationDTO,
  BatchAssignmentDTO,
  BatchHistoryDTO,
  BatchNotificationDTO,
  CourseDTO,
  EnquiryDTO,
  NotificationDTO,
} from "@/types";

type StudentProfile = {
  _id: string;
  studentCode?: string;
  fullName: string;
  email: string;
  phone: string;
  interestedCourse: { _id: string; title: string; code: string; slug: string } | null;
  emailVerified: string | null;
  createdAt: string;
};

type TabKey = "overview" | "batch" | "attendance" | "materials" | "exams" | "enquiries" | "notifications" | "profile";

export function StudentPortal({
  initialTab = "overview",
  initialProfile,
  studentCode,
  initialApplications,
  initialBatchAssignments,
  initialBatchHistory,
  initialBatchNotifications,
  initialAttendance,
  initialEnquiries,
  initialNotifications,
  courses,
}: {
  initialTab?: TabKey;
  initialProfile: StudentProfile;
  studentCode: string;
  initialApplications: ApplicationDTO[];
  initialBatchAssignments: BatchAssignmentDTO[];
  initialBatchHistory: BatchHistoryDTO[];
  initialBatchNotifications: BatchNotificationDTO[];
  initialAttendance: StudentAttendanceData;
  initialEnquiries: EnquiryDTO[];
  initialNotifications: NotificationDTO[];
  courses: CourseDTO[];
}) {
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [profile, setProfile] = useState(initialProfile);
  const [applications, setApplications] = useState(initialApplications);
  const [notifications, setNotifications] = useState(initialNotifications);
  const [batchNotifications, setBatchNotifications] = useState(initialBatchNotifications);

  // Apply modal state
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState(
    initialProfile.interestedCourse?._id || courses[0]?._id || "",
  );
  const selectedCourse = courses.find((c) => c._id === selectedCourseId) ?? courses[0];
  const [selectedDuration, setSelectedDuration] = useState(selectedCourse?.durationOptions[0]?.label ?? "");
  const [studentNote, setStudentNote] = useState("");
  const [applying, setApplying] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const unreadBatchCount = batchNotifications.filter((n) => !n.isRead).length;
  const approvedApps = applications.filter((a) => a.applicationStatus === "approved");
  const isAdmitted = approvedApps.length > 0;
  const approvedCount = approvedApps.length;
  const pendingCount = applications.filter((a) => a.applicationStatus === "pending" || a.applicationStatus === "under-review").length;

  function openApplyForCourse(courseId: string) {
    const course = courses.find((c) => c._id === courseId) ?? courses[0];
    if (!course) return;
    setSelectedCourseId(course._id);
    setSelectedDuration(course.durationOptions[0]?.label ?? "");
    setStudentNote("");
    setApplyOpen(true);
  }

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourse) return;
    const duration = selectedDuration || selectedCourse.durationOptions[0]?.label;
    setApplying(true);
    const res = await apiFetch<ApplicationDTO>("/api/applications", {
      method: "POST",
      json: { courseId: selectedCourse._id, selectedDuration: duration, studentNote: studentNote.trim() },
    });
    setApplying(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setApplications((prev) => [res.data, ...prev]);
    toast.success("Application submitted!");
    setApplyOpen(false);
  }

  async function cancelApplication(id: string) {
    const res = await apiFetch<ApplicationDTO>(`/api/applications/${id}`, { method: "PATCH", json: {} });
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    setApplications((prev) => prev.map((a) => (a._id === id ? { ...a, applicationStatus: "cancelled" } : a)));
    toast.success("Application cancelled");
  }

  async function markNotificationsRead(id?: string) {
    const res = await apiFetch("/api/student/notifications", {
      method: "PATCH",
      json: id ? { id } : { all: true },
    });
    if (!res.success) return;
    setNotifications((prev) => prev.map((n) => (!id || n._id === id ? { ...n, read: true } : n)));
  }

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile.fullName,
      phone: profile.phone,
      interestedCourse: profile.interestedCourse?._id ?? "",
    },
  });

  const onSaveProfile = profileForm.handleSubmit(async (values) => {
    const res = await apiFetch<StudentProfile>("/api/student/profile", { method: "PATCH", json: values });
    if (!res.success) {
      applyFieldErrors(res.error.fields, profileForm.setError);
      toast.error(res.error.message);
      return;
    }
    setProfile(res.data);
    toast.success("Profile updated!");
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onChangePassword = passwordForm.handleSubmit(async (values) => {
    const res = await apiFetch("/api/auth/change-password", { method: "POST", json: values });
    if (!res.success) {
      applyFieldErrors(res.error.fields, passwordForm.setError);
      toast.error(res.error.message);
      return;
    }
    toast.success("Password updated!");
    passwordForm.reset();
  });

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-lift sm:p-8">
        <div className="bg-grid-light pointer-events-none absolute inset-0" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold tracking-widest text-saffron-400 uppercase">Student Portal</p>
            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Welcome, {profile.fullName}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-100">
              Apply for training programmes, review your admission status, and manage your profile. Admission is
              officially confirmed only once approved by the institute administrator.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {!isAdmitted ? (
              <>
                <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
                  <DialogTrigger asChild>
                    <Button variant="accent" size="lg">
                      <Plus /> Apply for a Course
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Apply for a Course</DialogTitle>
                      <DialogDescription>
                        Choose a programme and duration option. Fee is calculated from the published institute schedule.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitApplication} className="space-y-4">
                      <Field label="Course" htmlFor="modal-course">
                        <NativeSelect
                          id="modal-course"
                          value={selectedCourse?._id ?? ""}
                          onChange={(e) => {
                            const c = courses.find((item) => item._id === e.target.value);
                            setSelectedCourseId(e.target.value);
                            setSelectedDuration(c?.durationOptions[0]?.label ?? "");
                          }}
                        >
                          {courses.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.code} — {c.title}
                            </option>
                          ))}
                        </NativeSelect>
                      </Field>

                      {selectedCourse && (
                        <Field label="Duration & Published Fee" htmlFor="modal-duration">
                          <NativeSelect
                            id="modal-duration"
                            value={selectedDuration}
                            onChange={(e) => setSelectedDuration(e.target.value)}
                          >
                            {selectedCourse.durationOptions.map((opt) => (
                              <option key={opt.label} value={opt.label}>
                                {opt.label} — {formatINR(opt.fee)}
                              </option>
                            ))}
                          </NativeSelect>
                        </Field>
                      )}

                      <Field label="Note (optional)" htmlFor="modal-note">
                        <Textarea
                          id="modal-note"
                          value={studentNote}
                          onChange={(e) => setStudentNote(e.target.value)}
                          placeholder="Preferred batch timing or note for admission desk…"
                        />
                      </Field>

                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" variant="accent" disabled={applying || !selectedCourse}>
                          {applying && <LoaderCircle className="animate-spin" />}
                          Submit Application
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
                <Button asChild variant="outline-light" size="lg">
                  <Link href="/courses">Explore All Courses</Link>
                </Button>
              </>
            ) : (
              <Button variant="accent" size="lg" onClick={() => setTab("materials")}>
                <Library /> Go to Course Content
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Confirmed Admissions", value: approvedCount, icon: ShieldCheck, tone: "bg-green-50 text-green-700" },
          { label: "Pending / In Review", value: pendingCount, icon: Clock, tone: "bg-amber-50 text-amber-700" },
          { label: "Enquiries Sent", value: initialEnquiries.length, icon: Inbox, tone: "bg-royal-50 text-royal-600" },
          { label: "Unread Notifications", value: unreadCount, icon: Bell, tone: "bg-navy-50 text-navy-700" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="flex items-center gap-4 p-5">
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl", s.tone)}>
                  <Icon className="size-6" aria-hidden />
                </span>
                <div>
                  <p className="font-heading text-2xl font-bold text-navy-900">{s.value}</p>
                  <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b pb-3 sm:flex-wrap">
        {[
          { key: "overview", label: isAdmitted ? "My Admitted Course" : "Courses & Applications", icon: GraduationCap },
          {
            key: "batch",
            label: `My Batch & Timetable${unreadBatchCount ? ` (${unreadBatchCount})` : ""}`,
            icon: CalendarClock,
          },
          {
            key: "attendance",
            label: `My Attendance (${initialAttendance.attendancePercentage}%)`,
            icon: ClipboardCheck,
          },
          { key: "materials", label: "Learning Resources", icon: Library },
          { key: "exams", label: "Online Tests & Exams", icon: FileCheck2 },
          { key: "enquiries", label: `Enquiry History (${initialEnquiries.length})`, icon: Inbox },
          { key: "notifications", label: `Notifications${unreadCount ? ` (${unreadCount})` : ""}`, icon: Bell },
          { key: "profile", label: "Profile & Password", icon: UserRound },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as TabKey)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition",
                active ? "bg-navy-800 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-navy-50 hover:text-navy-800",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Course Applications */}
      {tab === "overview" && (
        <div className="space-y-6">
          {applications.length === 0 ? (
            <EmptyState
              icon={<BookOpen />}
              title="No course applications yet"
              description={
                profile.interestedCourse
                  ? `You selected ${profile.interestedCourse.title} (${profile.interestedCourse.code}) during registration. Apply when you are ready for admission review.`
                  : "You have not enrolled in or applied for a course yet. Browse our published courses to submit an admission application."
              }
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  {profile.interestedCourse && (
                    <Button variant="accent" onClick={() => openApplyForCourse(profile.interestedCourse!._id)}>
                      Apply for {profile.interestedCourse.code}
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setApplyOpen(true)}>
                    Choose a Course
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {applications.map((app) => {
                const courseObj = typeof app.courseId === "object" && app.courseId ? app.courseId : null;
                return (
                  <Card key={app._id}>
                    <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
                      <div>
                        <p className="text-xs font-semibold text-royal-600">{courseObj?.code ?? "Course"}</p>
                        <CardTitle className="mt-1">
                          {courseObj ? (
                            <Link href={`/courses/${courseObj.slug}`} className="hover:underline">
                              {courseObj.title}
                            </Link>
                          ) : (
                            "Course Application"
                          )}
                        </CardTitle>
                        <CardDescription className="mt-1">Applied on {formatDate(app.appliedAt)}</CardDescription>
                      </div>
                      <StatusBadge status={app.applicationStatus} />
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface p-3.5 text-sm">
                        <div>
                          <dt className="flex items-center gap-1 text-xs text-slate-500">
                            <Clock className="size-3.5" /> Duration
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy-900">{app.selectedDuration}</dd>
                        </div>
                        <div>
                          <dt className="flex items-center gap-1 text-xs text-slate-500">
                            <IndianRupee className="size-3.5" /> Course Fee
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy-900">{formatINR(app.selectedFee)}</dd>
                        </div>
                      </dl>

                      {app.adminRemarks && (
                        <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-sm text-navy-900">
                          <span className="font-semibold">Institute Remarks: </span>
                          {app.adminRemarks}
                        </div>
                      )}

                      {app.applicationStatus === "approved" && (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button variant="accent" size="sm" onClick={() => setTab("materials")}>
                            <Library className="size-3.5" /> Learning Resources
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setTab("batch")}>
                            <CalendarClock className="size-3.5" /> Batch &amp; Timetable
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setTab("exams")}>
                            <FileCheck2 className="size-3.5" /> Online Exams
                          </Button>
                        </div>
                      )}

                      {app.applicationStatus === "pending" && (
                        <div className="flex items-center justify-between gap-3 border-t pt-3">
                          <span className="text-xs text-muted-foreground">Awaiting review by institute administration.</span>
                          <ConfirmDialog
                            title="Cancel course application?"
                            description="Are you sure you want to cancel this pending application? You can apply again later."
                            confirmLabel="Yes, cancel"
                            onConfirm={() => cancelApplication(app._id)}
                            trigger={
                              <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50">
                                Cancel
                              </Button>
                            }
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: My Batch & Timetable */}
      {tab === "batch" && (
        <StudentBatchView
          studentName={profile.fullName}
          studentCode={studentCode}
          assignments={initialBatchAssignments}
          history={initialBatchHistory}
          notifications={batchNotifications}
          onNotificationsChange={setBatchNotifications}
        />
      )}

      {/* Tab 3: My Attendance */}
      {tab === "attendance" && <StudentAttendanceView initialData={initialAttendance} />}

      {/* Tab 4: Learning Resources */}
      {tab === "materials" && <StudentMaterialsView embedded />}

      {/* Tab 5: Online Tests & Exams */}
      {tab === "exams" && <StudentExamsView embedded />}

      {/* Tab 4: Enquiry History */}
      {tab === "enquiries" && (
        <div>
          {initialEnquiries.length === 0 ? (
            <EmptyState
              icon={<Inbox />}
              title="No enquiries submitted yet"
              description="Any admission or course enquiries you submit using your account email or mobile number will appear here."
              action={
                <Button asChild variant="accent">
                  <Link href="/contact">Send an Enquiry</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {initialEnquiries.map((enq) => (
                <Card key={enq._id}>
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-heading text-base font-semibold text-navy-900">
                          {enq.subject || enq.courseInterested || "Course Enquiry"}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">Submitted on {formatDate(enq.createdAt)}</p>
                      </div>
                      <StatusBadge status={enq.status} />
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{enq.message}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Notifications */}
      {tab === "notifications" && (
        <div className="space-y-4">
          {unreadCount > 0 && (
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => markNotificationsRead()}>
                <CheckCheck className="size-4" /> Mark all as read
              </Button>
            </div>
          )}
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell />}
              title="No notifications"
              description="Updates regarding your course applications and account will show up here."
            />
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <Card key={n._id} className={cn(!n.read && "border-royal-200 bg-royal-50/30")}>
                  <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        {!n.read && <span className="size-2 rounded-full bg-royal-600" aria-hidden />}
                        <h3 className="font-heading text-sm font-semibold text-navy-900">{n.title}</h3>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                      <p className="mt-1.5 text-xs text-slate-400">{formatDate(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <Button variant="ghost" size="sm" onClick={() => markNotificationsRead(n._id)}>
                        Mark read
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Profile & Change Password */}
      {tab === "profile" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="size-5 text-royal-600" /> Student Profile
              </CardTitle>
              <CardDescription>Keep your contact details and course preference up to date.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSaveProfile} className="space-y-4">
                <Field label="Email Address" htmlFor="prof-email" hint="Registered email address">
                  <Input id="prof-email" value={profile.email} disabled />
                </Field>
                <Field
                  label="Full Name"
                  htmlFor="prof-name"
                  required
                  error={profileForm.formState.errors.fullName?.message}
                >
                  <Input id="prof-name" {...profileForm.register("fullName")} />
                </Field>
                <Field
                  label="Mobile Number"
                  htmlFor="prof-phone"
                  required
                  error={profileForm.formState.errors.phone?.message}
                >
                  <Input id="prof-phone" type="tel" {...profileForm.register("phone")} />
                </Field>
                <Field label="Interested Course" htmlFor="prof-course">
                  <NativeSelect id="prof-course" {...profileForm.register("interestedCourse")}>
                    <option value="">None selected</option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                  {profileForm.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="size-5 text-saffron-600" /> Change Password
              </CardTitle>
              <CardDescription>Use at least 8 characters with a letter and a number.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onChangePassword} className="space-y-4">
                <Field
                  label="Current Password"
                  htmlFor="cp-current"
                  required
                  error={passwordForm.formState.errors.currentPassword?.message}
                >
                  <Input id="cp-current" type="password" {...passwordForm.register("currentPassword")} />
                </Field>
                <Field
                  label="New Password"
                  htmlFor="cp-new"
                  required
                  error={passwordForm.formState.errors.newPassword?.message}
                >
                  <Input id="cp-new" type="password" {...passwordForm.register("newPassword")} />
                </Field>
                <Field
                  label="Confirm New Password"
                  htmlFor="cp-confirm"
                  required
                  error={passwordForm.formState.errors.confirmPassword?.message}
                >
                  <Input id="cp-confirm" type="password" {...passwordForm.register("confirmPassword")} />
                </Field>
                <Button type="submit" variant="accent" disabled={passwordForm.formState.isSubmitting}>
                  {passwordForm.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
