import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StudentExamsView } from "@/components/dashboard/student-exams-view";
import { Button } from "@/components/ui/button";
import { requireStudentPage } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  description: `Online Tests & Examinations — ${SITE.name}.`,
  path: "/student/exams",
  noIndex: true,
});

export default async function StudentExamsPage(props: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireStudentPage();
  const { tab } = await props.searchParams;
  const initialMenu =
    tab === "upcoming" || tab === "ongoing" || tab === "completed" || tab === "results" || tab === "practice"
      ? tab
      : "available";

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="outline" size="sm">
          <Link href="/student/dashboard">
            <ArrowLeft className="size-4" /> Back to Student Dashboard
          </Link>
        </Button>
      </div>
      <StudentExamsView initialMenu={initialMenu} />
    </div>
  );
}
