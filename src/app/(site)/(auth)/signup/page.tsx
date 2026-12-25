import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { SignupForm } from "@/components/forms/auth-forms";
import { ContinueWithGoogleButton } from "@/components/forms/google-button";
import { getCurrentUser } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getCourseOptions } from "@/services/content";

export const metadata = pageMetadata({
  description: `Register as a student at ${SITE.name} to apply for computer training courses online.`,
  path: "/signup",
  noIndex: true,
});

export default async function SignupPage(props: { searchParams: Promise<{ course?: string }> }) {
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

  const [{ course }, courses] = await Promise.all([props.searchParams, getCourseOptions()]);
  const validCourse = courses.some((c) => c._id === course) ? course : "";

  return (
    <section className="relative overflow-hidden bg-surface py-12 sm:py-20">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="container-page relative grid items-center gap-10 lg:grid-cols-12">
        <div className="hidden space-y-6 lg:col-span-5 lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-saffron-200 bg-saffron-50 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-saffron-700 uppercase">
            <GraduationCap className="size-4" aria-hidden /> Student Registration
          </span>
          <h1 className="text-4xl font-bold text-navy-900">Start Your Practical Learning Journey</h1>
          <p className="text-base leading-relaxed text-slate-600">
            Create your student account to apply for certificate or diploma programmes and follow your admission status
            step by step.
          </p>
          <ul className="space-y-3 text-sm text-navy-800">
            {[
              "Apply online for ADCA, DCA, CCA, DCHN, Tally, AutoCAD & more",
              "View transparent course fees and durations",
              "Receive updates once the institute reviews your application",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto w-full max-w-lg lg:col-span-7">
          <div className="rounded-3xl border bg-white p-6 shadow-lift sm:p-9">
            <h1 className="text-2xl font-bold text-navy-900">Student Registration</h1>
            <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
              Fill in your details below to create your {SITE.shortName} student account.
            </p>

            <SignupForm courses={courses} defaultCourseId={validCourse} />

            <div className="mt-4">
              <ContinueWithGoogleButton />
            </div>

            <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-royal-600 hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
