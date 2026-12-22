import { AdminShell } from "@/components/dashboard/admin-shell";
import { requireAdminPage } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  description: `Administrator Dashboard — ${SITE.name}.`,
  path: "/admin/dashboard",
  noIndex: true,
});

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  return <AdminShell adminName={admin.fullName}>{children}</AdminShell>;
}
