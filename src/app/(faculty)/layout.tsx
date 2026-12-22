import { FacultyShell } from "@/components/dashboard/faculty-shell";
import { requireFacultyPage } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  description: `Faculty Attendance Portal — ${SITE.name}.`,
  path: "/faculty/dashboard",
  noIndex: true,
});

export default async function FacultyPortalLayout({ children }: { children: React.ReactNode }) {
  const faculty = await requireFacultyPage();
  return <FacultyShell facultyName={faculty.fullName}>{children}</FacultyShell>;
}
