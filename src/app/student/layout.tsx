import Link from "next/link";
import { BookOpen, ClipboardCheck, FileCheck2, Home, LayoutDashboard, Library } from "lucide-react";
import { LogoutButton } from "@/components/dashboard/logout-button";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireStudentPage } from "@/lib/auth/session";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  description: `Student Dashboard — ${SITE.name}.`,
  path: "/student/dashboard",
  noIndex: true,
});

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudentPage();

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo />
            <Badge variant="royal" className="hidden sm:inline-flex">
              Student Portal
            </Badge>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/student/dashboard">
                <LayoutDashboard /> Dashboard
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
              <Link href="/student/attendance">
                <ClipboardCheck /> Attendance
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/student/materials">
                <Library /> Learning Resources
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/student/exams">
                <FileCheck2 /> Online Exams
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex">
              <Link href="/">
                <Home /> Website
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex">
              <Link href="/courses">
                <BookOpen /> Courses
              </Link>
            </Button>
            <span className="hidden text-sm font-medium text-slate-600 xl:inline">{user.fullName}</span>
            <NotificationBell />
            <LogoutButton />
          </div>
        </div>
        <nav
          aria-label="Student quick navigation"
          className="container-page flex items-center gap-2 overflow-x-auto border-t bg-surface/80 py-2 sm:hidden"
        >
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 bg-white text-xs">
            <Link href="/student/dashboard">
              <LayoutDashboard className="size-3.5" /> Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 bg-white text-xs">
            <Link href="/student/attendance">
              <ClipboardCheck className="size-3.5" /> Attendance
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 bg-white text-xs">
            <Link href="/student/materials">
              <Library className="size-3.5" /> Resources
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 bg-white text-xs">
            <Link href="/student/exams">
              <FileCheck2 className="size-3.5" /> Exams
            </Link>
          </Button>
        </nav>
      </header>
      <main className="container-page py-8 sm:py-10">{children}</main>
    </div>
  );
}
