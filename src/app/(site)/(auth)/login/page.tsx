import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/forms/auth-forms";
import { getCurrentUser } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Sign in to your ${SITE.name} student or administrator portal.`,
  path: "/login",
  noIndex: true,
});

export default async function LoginPage(props: { searchParams: Promise<{ next?: string }> }) {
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

  const { next } = await props.searchParams;

  return (
    <section className="relative overflow-hidden bg-surface py-12 sm:py-20">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="container-page relative grid items-center gap-10 lg:grid-cols-12">
        <div className="hidden space-y-6 lg:col-span-5 lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-semibold tracking-wider text-navy-800 uppercase">
            <ShieldCheck className="size-4 text-royal-600" aria-hidden /> Student &amp; Admin Portal
          </span>
          <h1 className="text-4xl font-bold text-navy-900">Sign In to Your Account</h1>
          <p className="text-base leading-relaxed text-slate-600">
            Access your student dashboard to apply for courses, check admission status, review enquiry updates, and
            manage your profile.
          </p>
          <ul className="space-y-3 text-sm text-navy-800">
            {[
              "Sign in using your registered email or mobile number",
              "Track pending and confirmed course admissions",
              "Review institute notifications and enquiry replies",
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
            <h1 className="text-2xl font-bold text-navy-900 lg:text-2xl">Welcome Back</h1>
            <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
              Enter your email address or 10-digit mobile number and password.
            </p>

            <LoginForm nextUrl={next} />

            <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
              New to {SITE.shortName}?{" "}
              <Link href="/signup" className="font-semibold text-royal-600 hover:underline">
                Register as a Student
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
