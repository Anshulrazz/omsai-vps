import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Reset your ${SITE.name} student, faculty, or administrator account password.`,
  path: "/forgot-password",
  noIndex: true,
});

export default function ForgotPasswordPage() {
  return (
    <section className="relative bg-surface py-14 sm:py-24">
      <div className="container-page mx-auto max-w-md">
        <div className="rounded-3xl border bg-white p-6 shadow-lift sm:p-9">
          <h1 className="text-2xl font-bold text-navy-900">Forgot Password</h1>
          <p className="mt-2 mb-6 text-sm text-muted-foreground">
            Enter the registered email address for your Student, Faculty, or Admin account and we will send you a password reset link.
          </p>
          <ForgotPasswordForm />
          <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
            Remembered your password?{" "}
            <Link href="/login" className="font-semibold text-royal-600 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
