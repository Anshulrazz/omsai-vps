import { ResetPasswordForm } from "@/components/forms/auth-forms";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Set a new password for your ${SITE.name} account.`,
  path: "/reset-password",
  noIndex: true,
});

export default async function ResetPasswordPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;

  return (
    <section className="relative bg-surface py-14 sm:py-24">
      <div className="container-page mx-auto max-w-md">
        <div className="rounded-3xl border bg-white p-6 shadow-lift sm:p-9">
          <h1 className="text-2xl font-bold text-navy-900">Reset Password</h1>
          <p className="mt-2 mb-6 text-sm text-muted-foreground">Choose a strong new password for your account.</p>
          <ResetPasswordForm token={token ?? ""} />
        </div>
      </div>
    </section>
  );
}
