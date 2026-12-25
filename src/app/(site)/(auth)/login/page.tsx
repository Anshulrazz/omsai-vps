import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/forms/auth-forms";
import { ContinueWithGoogleButton } from "@/components/forms/google-button";
import { getCurrentUser } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  description: `Sign in to your ${SITE.name} student, faculty, or administrator portal.`,
  path: "/login",
  noIndex: true,
});

type LoginRole = "student" | "faculty" | "admin";

const ROLE_COPY: Record<LoginRole, { title: string; subtitle: string; hint: string }> = {
  student: {
    title: "Student Portal Login",
    subtitle: "Enter your registered email address or 10-digit mobile number and password.",
    hint: "Access your course content, batch timetable, attendance, study materials, and online exams.",
  },
  faculty: {
    title: "Faculty Portal Login",
    subtitle: "Enter your faculty portal email or mobile number and password.",
    hint: "Manage assigned batches, mark daily attendance, upload study materials, and create MCQ tests.",
  },
  admin: {
    title: "Administrator Login",
    subtitle: "Enter your administrator email or mobile number and password.",
    hint: "Manage admissions, students, faculty, batches, courses, study materials, and examinations.",
  },
};

export default async function LoginPage(props: {
  searchParams: Promise<{ next?: string; role?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect(
      user.role === "admin"
        ? "/admin/dashboard"
        : user.role === "faculty"
          ? "/faculty/dashboard"
          : "/student/dashboard",
    );
  }

  const { next, role: rawRole, error } = await props.searchParams;
  const activeRole: LoginRole =
    rawRole === "faculty" || rawRole === "admin" ? rawRole : "student";
  const copy = ROLE_COPY[activeRole];

  return (
    <section className="relative overflow-hidden bg-surface py-12 sm:py-20">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="container-page relative grid items-center gap-10 lg:grid-cols-12">
        <div className="hidden space-y-6 lg:col-span-5 lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold tracking-wider text-navy-800 uppercase">
            <ShieldCheck className="size-4 text-royal-600" aria-hidden /> Student, Faculty &amp; Admin Portal
          </span>
          <h1 className="text-4xl font-bold text-navy-900">Sign In to Your Account</h1>
          <p className="text-base leading-relaxed text-slate-600">{copy.hint}</p>
          <ul className="space-y-3 text-sm text-navy-800">
            {[
              "Sign in using your registered email or mobile number",
              "Students: track admissions, batches, materials & online exams",
              "Faculty: take attendance, upload materials & manage tests",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto w-full max-w-md lg:col-span-7 lg:max-w-lg">
          <div className="rounded-3xl border bg-white p-6 shadow-lift sm:p-9">
            <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-2xl bg-surface p-1.5">
              {(["student", "faculty", "admin"] as const).map((r) => (
                <Link
                  key={r}
                  href={`/login?role=${r}${next ? `&next=${encodeURIComponent(next)}` : ""}`}
                  className={cn(
                    "rounded-xl py-2 text-center text-xs font-semibold capitalize transition",
                    activeRole === r
                      ? "bg-navy-900 text-white shadow-xs"
                      : "text-slate-600 hover:text-navy-900",
                  )}
                >
                  {r}
                </Link>
              ))}
            </div>

            <h1 className="text-2xl font-bold text-navy-900 lg:text-2xl">{copy.title}</h1>
            <p className="mt-1.5 mb-6 text-sm text-muted-foreground">{copy.subtitle}</p>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <LoginForm nextUrl={next} />

            {activeRole === "student" && (
              <div className="mt-4">
                <ContinueWithGoogleButton nextUrl={next} />
              </div>
            )}

            {activeRole === "faculty" ? (
              <p className="mt-6 border-t pt-5 text-center text-xs text-muted-foreground">
                Faculty accounts are created by the institute administrator from the Admin → Faculty panel.
              </p>
            ) : (
              <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
                New to {SITE.shortName}?{" "}
                <Link href="/signup" className="font-semibold text-royal-600 hover:underline">
                  Register as a Student
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
