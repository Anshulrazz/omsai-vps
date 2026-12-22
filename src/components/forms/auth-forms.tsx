"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, KeyRound, LoaderCircle, LogIn, MailCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch, applyFieldErrors } from "@/lib/http";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  type LoginInput,
  type ResetPasswordInput,
  type SignupInput,
} from "@/lib/validations/auth";

function PasswordInput({
  id,
  placeholder,
  invalid,
  ...rest
}: React.ComponentProps<"input"> & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        placeholder={placeholder}
        aria-invalid={invalid}
        className="pr-11"
        {...rest}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-navy-800"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function safeNext(next: string | undefined, fallback: string) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}

export function LoginForm({ nextUrl }: { nextUrl?: string }) {
  const router = useRouter();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await apiFetch<{ redirectTo: string }>("/api/auth/login", {
      method: "POST",
      json: values,
    });
    if (!res.success) {
      applyFieldErrors(res.error.fields, form.setError);
      toast.error(res.error.message);
      return;
    }
    toast.success("Welcome back!");
    const target = safeNext(nextUrl, res.data.redirectTo);
    router.push(target);
    router.refresh();
  });

  const busy = form.formState.isSubmitting;
  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Email or Mobile Number" htmlFor="login-identifier" required error={errors.identifier?.message}>
        <Input
          id="login-identifier"
          autoComplete="username"
          placeholder="you@example.com or 9719273401"
          aria-invalid={Boolean(errors.identifier)}
          {...form.register("identifier")}
        />
      </Field>

      <Field label="Password" htmlFor="login-password" required error={errors.password?.message}>
        <PasswordInput
          id="login-password"
          autoComplete="current-password"
          placeholder="Enter your password"
          invalid={Boolean(errors.password)}
          {...form.register("password")}
        />
      </Field>

      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-royal-600 hover:underline">
          Forgot password?
        </Link>
      </div>

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" /> : <LogIn />}
        {busy ? "Signing in…" : "Sign In"}
      </Button>
    </form>
  );
}

export function SignupForm({
  courses,
  defaultCourseId = "",
}: {
  courses: { _id: string; title: string; code: string }[];
  defaultCourseId?: string;
}) {
  const router = useRouter();
  const form = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      interestedCourse: defaultCourseId,
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await apiFetch<{ redirectTo: string }>("/api/auth/signup", {
      method: "POST",
      json: values,
    });
    if (!res.success) {
      applyFieldErrors(res.error.fields, form.setError);
      toast.error(res.error.message);
      return;
    }
    toast.success("Account created! Welcome to OM SAI INSTITUTE.");
    router.push(res.data.redirectTo);
    router.refresh();
  });

  const busy = form.formState.isSubmitting;
  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Full Name" htmlFor="signup-name" required error={errors.fullName?.message}>
        <Input
          id="signup-name"
          autoComplete="name"
          placeholder="Enter your full name"
          aria-invalid={Boolean(errors.fullName)}
          {...form.register("fullName")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mobile Number" htmlFor="signup-phone" required error={errors.phone?.message}>
          <Input
            id="signup-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="10-digit mobile number"
            aria-invalid={Boolean(errors.phone)}
            {...form.register("phone")}
          />
        </Field>

        <Field label="Email Address" htmlFor="signup-email" required error={errors.email?.message}>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            {...form.register("email")}
          />
        </Field>
      </div>

      <Field label="Interested Course" htmlFor="signup-course" error={errors.interestedCourse?.message}>
        <NativeSelect
          id="signup-course"
          aria-invalid={Boolean(errors.interestedCourse)}
          {...form.register("interestedCourse")}
        >
          <option value="">Select a course (optional)</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.code} — {c.title}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Password"
          htmlFor="signup-password"
          required
          hint="8+ chars with a letter and number"
          error={errors.password?.message}
        >
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            placeholder="Create password"
            invalid={Boolean(errors.password)}
            {...form.register("password")}
          />
        </Field>

        <Field label="Confirm Password" htmlFor="signup-confirm" required error={errors.confirmPassword?.message}>
          <PasswordInput
            id="signup-confirm"
            autoComplete="new-password"
            placeholder="Re-enter password"
            invalid={Boolean(errors.confirmPassword)}
            {...form.register("confirmPassword")}
          />
        </Field>
      </div>

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" /> : <UserPlus />}
        {busy ? "Creating Account…" : "Create Student Account"}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const form = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await apiFetch("/api/auth/forgot-password", { method: "POST", json: values });
    if (!res.success) {
      applyFieldErrors(res.error.fields, form.setError);
      toast.error(res.error.message);
      return;
    }
    setSent(true);
    toast.success("Password reset instructions sent if the account exists.");
  });

  if (sent) {
    return (
      <div className="space-y-4 rounded-xl border border-green-200 bg-green-50 p-5 text-center">
        <MailCheck className="mx-auto size-10 text-green-700" />
        <h3 className="font-heading text-lg font-semibold text-navy-900">Check Your Inbox</h3>
        <p className="text-sm text-slate-600">
          If an active account exists for that email address, we have sent a password reset link valid for 30 minutes.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Registered Email Address" htmlFor="forgot-email" required error={form.formState.errors.email?.message}>
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(form.formState.errors.email)}
          {...form.register("email")}
        />
      </Field>
      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
        {form.formState.isSubmitting ? "Sending Link…" : "Send Reset Link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await apiFetch("/api/auth/reset-password", { method: "POST", json: values });
    if (!res.success) {
      applyFieldErrors(res.error.fields, form.setError);
      toast.error(res.error.message);
      return;
    }
    setDone(true);
    toast.success("Password updated!");
  });

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-red-600">Missing password reset token. Please request a new reset link.</p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/forgot-password">Request New Link</Link>
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4 rounded-xl border border-green-200 bg-green-50 p-5 text-center">
        <CheckCircle2 className="mx-auto size-10 text-green-700" />
        <h3 className="font-heading text-lg font-semibold text-navy-900">Password Updated</h3>
        <p className="text-sm text-slate-600">Your password has been updated. Sign in with your new password.</p>
        <Button asChild variant="accent" className="w-full">
          <Link href="/login">Continue to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" {...form.register("token")} />
      <Field
        label="New Password"
        htmlFor="reset-password"
        required
        hint="8+ chars with at least one letter and one number"
        error={form.formState.errors.password?.message}
      >
        <PasswordInput
          id="reset-password"
          autoComplete="new-password"
          placeholder="Enter new password"
          invalid={Boolean(form.formState.errors.password)}
          {...form.register("password")}
        />
      </Field>
      <Field label="Confirm New Password" htmlFor="reset-confirm" required error={form.formState.errors.confirmPassword?.message}>
        <PasswordInput
          id="reset-confirm"
          autoComplete="new-password"
          placeholder="Confirm new password"
          invalid={Boolean(form.formState.errors.confirmPassword)}
          {...form.register("confirmPassword")}
        />
      </Field>
      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? <LoaderCircle className="animate-spin" /> : <KeyRound />}
        {form.formState.isSubmitting ? "Updating…" : "Reset Password"}
      </Button>
    </form>
  );
}
