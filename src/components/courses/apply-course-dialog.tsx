"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Clock, GraduationCap, IndianRupee, LoaderCircle, LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import { cn, formatINR } from "@/lib/utils";
import type { CourseDTO, SessionUser } from "@/types";

export function ApplyCourseDialog({
  course,
  user,
  triggerLabel = "Apply Now",
  triggerVariant = "accent",
  className,
}: {
  course: CourseDTO;
  user: SessionUser | null;
  triggerLabel?: string;
  triggerVariant?: "accent" | "default" | "royal";
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(course.durationOptions[0]?.label ?? "");
  const [studentNote, setStudentNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const activeOption = course.durationOptions.find((d) => d.label === selectedDuration) ?? course.durationOptions[0];

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOption) return;
    setBusy(true);
    const res = await apiFetch("/api/applications", {
      method: "POST",
      json: {
        courseId: course._id,
        selectedDuration: activeOption.label,
        studentNote: studentNote.trim(),
      },
    });
    setBusy(false);

    if (!res.success) {
      toast.error(res.error.message);
      return;
    }

    toast.success("Application submitted!");
    setSubmitted(true);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSubmitted(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size="lg" className={className}>
          <GraduationCap /> {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply for {course.code}</DialogTitle>
          <DialogDescription>{course.title}</DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-navy-100 bg-navy-50/70 p-4 text-sm leading-relaxed text-navy-800">
              Create a free student account or sign in to submit your course application online and track its admission
              status from your dashboard.
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button asChild variant="accent" className="w-full">
                <Link href={`/signup?course=${encodeURIComponent(course._id)}`}>
                  <UserPlus /> Register as Student
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href={`/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`}>
                  <LogIn /> Login
                </Link>
              </Button>
            </div>
          </div>
        ) : user.role === "admin" ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              You are signed in with an administrator account. Course applications are submitted by student accounts.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/admin/students?tab=applications">Manage Student Applications</Link>
            </Button>
          </div>
        ) : submitted ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-green-100 text-green-700">
              <CheckCircle2 className="size-6" />
            </div>
            <h4 className="font-heading text-base font-semibold text-navy-900">Application Submitted</h4>
            <p className="text-sm text-muted-foreground">
              Your application is currently <strong>pending</strong>. Admission is officially confirmed once reviewed and
              approved by the institute administrator.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild variant="default">
                <Link href="/student/dashboard">Go to Student Dashboard</Link>
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitApplication} className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium text-navy-800">Select Duration &amp; Fee</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {course.durationOptions.map((opt) => {
                  const active = opt.label === activeOption?.label;
                  return (
                    <button
                      type="button"
                      key={opt.label}
                      onClick={() => setSelectedDuration(opt.label)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border p-3.5 text-left transition",
                        active
                          ? "border-royal-600 bg-royal-50/70 ring-2 ring-royal-100"
                          : "border-border bg-white hover:border-navy-200",
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Clock className="size-3.5" /> Duration
                      </span>
                      <span className="mt-0.5 font-heading font-semibold text-navy-900">{opt.label}</span>
                      <span className="mt-2 flex items-center gap-1 text-sm font-bold text-royal-700">
                        <IndianRupee className="size-3.5" />
                        {formatINR(opt.fee).replace("₹", "")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Field
              label="Note for Admission Desk (optional)"
              htmlFor="apply-note"
              hint="Mention preferred batch timing or any question."
            >
              <Textarea
                id="apply-note"
                value={studentNote}
                onChange={(e) => setStudentNote(e.target.value)}
                placeholder="e.g., Morning batch preferred"
                maxLength={1000}
              />
            </Field>

            <p className="rounded-xl bg-surface p-3 text-xs leading-relaxed text-slate-600">
              Submitting an application registers your interest. You are officially enrolled only after administrator
              confirmation.
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={busy}>
                {busy && <LoaderCircle className="animate-spin" />}
                {busy ? "Submitting…" : "Submit Application"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
