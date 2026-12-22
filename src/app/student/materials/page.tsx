import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StudentMaterialsView } from "@/components/dashboard/student-materials-view";
import { Button } from "@/components/ui/button";
import { requireStudentPage } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Learning Resources & Study Materials — ${SITE.name}.`,
  path: "/student/materials",
  noIndex: true,
});

export default async function StudentMaterialsPage(props: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireStudentPage();
  const { tab } = await props.searchParams;
  const initialTab =
    tab === "pdf" || tab === "videos" || tab === "assignments" || tab === "recent" || tab === "saved"
      ? tab
      : "all";

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="outline" size="sm">
          <Link href="/student/dashboard">
            <ArrowLeft className="size-4" /> Back to Student Dashboard
          </Link>
        </Button>
      </div>
      <StudentMaterialsView initialTab={initialTab} />
    </div>
  );
}
