"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { apiFetch, applyFieldErrors } from "@/lib/http";
import { enquirySchema, type EnquiryInput } from "@/lib/validations";

type CourseOption = { _id: string; title: string; code: string };

export function EnquiryForm({
  courses,
  defaultCourse = "",
  source = "contact",
  compact = false,
}: {
  courses: CourseOption[];
  defaultCourse?: string;
  source?: "contact" | "course" | "home";
  compact?: boolean;
}) {
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<EnquiryInput>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      courseInterested: defaultCourse,
      subject: defaultCourse ? `Enquiry regarding ${defaultCourse}` : "",
      message: "",
      source,
      website: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await apiFetch<{ id?: string }>("/api/enquiries", {
      method: "POST",
      json: values,
    });

    if (!res.success) {
      applyFieldErrors(res.error.fields, form.setError);
      toast.error(res.error.message);
      return;
    }

    toast.success("Enquiry submitted successfully!");
    setSubmitted(true);
    form.reset({
      fullName: "",
      phone: "",
      email: "",
      courseInterested: defaultCourse,
      subject: defaultCourse ? `Enquiry regarding ${defaultCourse}` : "",
      message: "",
      source,
      website: "",
    });
  });

  if (submitted) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50/70 p-6 text-center sm:p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-green-100 text-green-700">
          <CheckCircle2 className="size-7" />
        </div>
        <h3 className="mt-4 font-heading text-xl font-semibold text-navy-900">Enquiry Received</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          Thank you for reaching out to OM SAI INSTITUTE OF IT &amp; MANAGEMENT. Our team will contact you shortly.
        </p>
        <Button variant="outline" className="mt-5" onClick={() => setSubmitted(false)}>
          Send Another Enquiry
        </Button>
      </div>
    );
  }

  const busy = form.formState.isSubmitting;
  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {/* Honeypot field to catch automated spam without disturbing real users */}
      <div className="hidden" aria-hidden>
        <label htmlFor={`website-${source}`}>Website</label>
        <input id={`website-${source}`} tabIndex={-1} autoComplete="off" {...form.register("website")} />
      </div>

      <div className={compact ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
        <Field label="Full Name" htmlFor={`fullName-${source}`} required error={errors.fullName?.message}>
          <Input
            id={`fullName-${source}`}
            placeholder="Enter your full name"
            aria-invalid={Boolean(errors.fullName)}
            {...form.register("fullName")}
          />
        </Field>
        <Field label="Mobile Number" htmlFor={`phone-${source}`} required error={errors.phone?.message}>
          <Input
            id={`phone-${source}`}
            type="tel"
            inputMode="tel"
            placeholder="10-digit mobile number"
            aria-invalid={Boolean(errors.phone)}
            {...form.register("phone")}
          />
        </Field>
      </div>

      <div className={compact ? "space-y-4" : "grid gap-4 sm:grid-cols-2"}>
        <Field label="Email Address" htmlFor={`email-${source}`} error={errors.email?.message}>
          <Input
            id={`email-${source}`}
            type="email"
            placeholder="you@example.com (optional)"
            aria-invalid={Boolean(errors.email)}
            {...form.register("email")}
          />
        </Field>
        <Field label="Interested Course" htmlFor={`course-${source}`} error={errors.courseInterested?.message}>
          <NativeSelect
            id={`course-${source}`}
            aria-invalid={Boolean(errors.courseInterested)}
            {...form.register("courseInterested")}
          >
            <option value="">General / Not sure yet</option>
            {courses.map((c) => (
              <option key={c._id} value={`${c.title} (${c.code})`}>
                {c.code} — {c.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Field label="Subject" htmlFor={`subject-${source}`} error={errors.subject?.message}>
        <Input
          id={`subject-${source}`}
          placeholder="Admission enquiry, fee details, batch timings…"
          aria-invalid={Boolean(errors.subject)}
          {...form.register("subject")}
        />
      </Field>

      <Field label="Message" htmlFor={`message-${source}`} required error={errors.message?.message}>
        <Textarea
          id={`message-${source}`}
          placeholder="Write your question or preferred course details…"
          aria-invalid={Boolean(errors.message)}
          {...form.register("message")}
        />
      </Field>

      <Button type="submit" variant="accent" size="lg" className="w-full sm:w-auto" disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Send />}
        {busy ? "Submitting Enquiry…" : "Submit Enquiry"}
      </Button>
    </form>
  );
}
