"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog as D } from "radix-ui";
import { NotificationBell } from "./notification-bell";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Database,
  ExternalLink,
  FileText,
  Film,
  FolderTree,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutDashboard,
  Library,
  Menu,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sliders,
  Tags,
  TrendingUp,
  UploadCloud,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { LogoutButton } from "./logout-button";

const LINKS = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/students", label: "Students & Admissions", icon: Users },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/admin/faculty", label: "Faculty", icon: UserCheck },
  { href: "/admin/gallery", label: "Campus Diary", icon: ImageIcon },
  { href: "/admin/settings", label: "Website Settings", icon: Settings },
];

const BATCH_LINKS = [
  { href: "/admin/batches", label: "All Batches", icon: Layers, exact: true },
  { href: "/admin/batches/create", label: "Create Batch", icon: PlusCircle, exact: false },
  { href: "/admin/batches/assign", label: "Assign Students", icon: UserPlus, exact: false },
  { href: "/admin/batches/timetable", label: "Batch Timetable", icon: CalendarDays, exact: false },
  { href: "/admin/batches/records", label: "Student Batch Records", icon: ClipboardList, exact: false },
];

const ATTENDANCE_LINKS = [
  { href: "/admin/attendance", label: "Attendance Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/attendance/take", label: "Take Attendance", icon: ClipboardCheck, exact: false },
  { href: "/admin/attendance/batches", label: "All Batch Attendance", icon: Layers, exact: false },
  { href: "/admin/attendance/students", label: "Student Attendance", icon: Users, exact: false },
  { href: "/admin/attendance/reports", label: "Attendance Reports", icon: BarChart3, exact: false },
  { href: "/admin/attendance/settings", label: "Attendance Settings", icon: Sliders, exact: false },
];

const MATERIALS_LINKS = [
  { href: "/admin/materials", label: "All Study Materials", icon: FileText, exact: true },
  { href: "/admin/materials/upload", label: "Upload Content", icon: UploadCloud, exact: false },
  { href: "/admin/materials/batches", label: "Batch-Wise Content", icon: FolderTree, exact: false },
  { href: "/admin/materials/subjects", label: "Subject Management", icon: BookOpen, exact: false },
  { href: "/admin/materials/categories", label: "Content Categories", icon: Tags, exact: false },
  { href: "/admin/materials/assignments", label: "Assignments", icon: ClipboardList, exact: false },
  { href: "/admin/materials/videos", label: "Video Lectures", icon: Film, exact: false },
  { href: "/admin/materials/analytics", label: "Content Analytics", icon: BarChart3, exact: false },
];

const EXAM_LINKS = [
  { href: "/admin/exams", label: "Examination Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/exams/create", label: "Create New Test", icon: PlusCircle, exact: false },
  { href: "/admin/exams/all", label: "All Examinations", icon: FileText, exact: false },
  { href: "/admin/exams/question-bank", label: "Question Bank", icon: Database, exact: false },
  { href: "/admin/exams/questions/add", label: "Add Questions", icon: HelpCircle, exact: false },
  { href: "/admin/exams/subjects", label: "Manage Subjects", icon: BookOpen, exact: false },
  { href: "/admin/exams/results", label: "Results & Evaluation", icon: Award, exact: false },
  { href: "/admin/exams/performance", label: "Student Performance", icon: TrendingUp, exact: false },
  { href: "/admin/exams/settings", label: "Examination Settings", icon: Sliders, exact: false },
];

export function AdminShell({
  adminName,
  children,
}: {
  adminName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isBatchSection = pathname.startsWith("/admin/batches");
  const isAttendanceSection = pathname.startsWith("/admin/attendance");
  const isMaterialsSection = pathname.startsWith("/admin/materials");
  const isExamsSection = pathname.startsWith("/admin/exams");

  const [sectionOverride, setSectionOverride] = useState<{
    batches?: boolean;
    attendance?: boolean;
    materials?: boolean;
    exams?: boolean;
  }>({});

  const batchOpen = sectionOverride.batches ?? isBatchSection;
  const attendanceOpen = sectionOverride.attendance ?? isAttendanceSection;
  const materialsOpen = sectionOverride.materials ?? isMaterialsSection;
  const examsOpen = sectionOverride.exams ?? isExamsSection;

  const activeSectionTitle =
    LINKS.find((l) => pathname.startsWith(l.href))?.label ??
    BATCH_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    ATTENDANCE_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    MATERIALS_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    EXAM_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    "Administration";

  const navList = (onNavigate?: () => void) => (
    <ul className="space-y-1">
      {LINKS.slice(0, 3).map((item) => {
        const Icon = item.icon;
        const active = pathname.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                  : "text-navy-100 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}

      {/* Batch Management Collapsible Menu */}
      <li className="mt-2 border-t border-white/10 pt-2">
        <button
          type="button"
          onClick={() => setSectionOverride((s) => ({ ...s, batches: !batchOpen }))}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
            isBatchSection ? "bg-white/10 text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          <span className="flex items-center gap-3">
            <CalendarClock className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <span>Batch Management</span>
          </span>
          <span className="flex items-center gap-1.5">
            {!batchOpen && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
                {BATCH_LINKS.length}
              </span>
            )}
            <ChevronDown className={cn("size-4 transition-transform", batchOpen && "rotate-180")} />
          </span>
        </button>
        {batchOpen && (
          <ul className="mt-1 space-y-1 pl-3">
            {BATCH_LINKS.map((sub) => {
              const SubIcon = sub.icon;
              const active = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
              return (
                <li key={sub.href}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition",
                      active
                        ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                        : "text-navy-200 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" aria-hidden />
                    <span>{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>

      {/* Learning Content Management Collapsible Menu */}
      <li className="mb-2 border-b border-white/10 pt-1 pb-2">
        <button
          type="button"
          onClick={() => setSectionOverride((s) => ({ ...s, materials: !materialsOpen }))}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
            isMaterialsSection ? "bg-white/10 text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          <span className="flex items-center gap-3">
            <Library className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <span>Learning Content</span>
          </span>
          <span className="flex items-center gap-1.5">
            {!materialsOpen && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
                {MATERIALS_LINKS.length}
              </span>
            )}
            <ChevronDown className={cn("size-4 transition-transform", materialsOpen && "rotate-180")} />
          </span>
        </button>
        {materialsOpen && (
          <ul className="mt-1 space-y-1 pl-3">
            {MATERIALS_LINKS.map((sub) => {
              const SubIcon = sub.icon;
              const active = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
              return (
                <li key={sub.href}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition",
                      active
                        ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                        : "text-navy-200 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" aria-hidden />
                    <span>{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>

      {/* Attendance Management Collapsible Menu */}
      <li className="pt-1">
        <button
          type="button"
          onClick={() => setSectionOverride((s) => ({ ...s, attendance: !attendanceOpen }))}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
            isAttendanceSection ? "bg-white/10 text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          <span className="flex items-center gap-3">
            <ClipboardCheck className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <span>Attendance</span>
          </span>
          <span className="flex items-center gap-1.5">
            {!attendanceOpen && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
                {ATTENDANCE_LINKS.length}
              </span>
            )}
            <ChevronDown className={cn("size-4 transition-transform", attendanceOpen && "rotate-180")} />
          </span>
        </button>
        {attendanceOpen && (
          <ul className="mt-1 space-y-1 pl-3">
            {ATTENDANCE_LINKS.map((sub) => {
              const SubIcon = sub.icon;
              const active = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
              return (
                <li key={sub.href}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition",
                      active
                        ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                        : "text-navy-200 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" aria-hidden />
                    <span>{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>

      {/* Learning Content Management Collapsible Menu */}
      <li className="mb-2 border-b border-white/10 pt-1 pb-2">
        <button
          type="button"
          onClick={() => setSectionOverride((s) => ({ ...s, materials: !materialsOpen }))}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
            isMaterialsSection ? "bg-white/10 text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          <span className="flex items-center gap-3">
            <Library className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <span>Learning Content</span>
          </span>
          <span className="flex items-center gap-1.5">
            {!materialsOpen && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
                {MATERIALS_LINKS.length}
              </span>
            )}
            <ChevronDown className={cn("size-4 transition-transform", materialsOpen && "rotate-180")} />
          </span>
        </button>
        {materialsOpen && (
          <ul className="mt-1 space-y-1 pl-3">
            {MATERIALS_LINKS.map((sub) => {
              const SubIcon = sub.icon;
              const active = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
              return (
                <li key={sub.href}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition",
                      active
                        ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                        : "text-navy-200 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" aria-hidden />
                    <span>{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>

      {/* Online Examination Collapsible Menu */}
      <li className="mb-2 border-b border-white/10 pt-1 pb-2">
        <button
          type="button"
          onClick={() => setSectionOverride((s) => ({ ...s, exams: !examsOpen }))}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
            isExamsSection ? "bg-white/10 text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          <span className="flex items-center gap-3">
            <GraduationCap className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <span>Online Examination</span>
          </span>
          <span className="flex items-center gap-1.5">
            {!examsOpen && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
                {EXAM_LINKS.length}
              </span>
            )}
            <ChevronDown className={cn("size-4 transition-transform", examsOpen && "rotate-180")} />
          </span>
        </button>
        {examsOpen && (
          <ul className="mt-1 space-y-1 pl-3">
            {EXAM_LINKS.map((sub) => {
              const SubIcon = sub.icon;
              const active = sub.exact ? pathname === sub.href : pathname.startsWith(sub.href);
              return (
                <li key={sub.href}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition",
                      active
                        ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                        : "text-navy-200 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <SubIcon className="size-3.5 shrink-0" aria-hidden />
                    <span>{sub.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>

      {LINKS.slice(3).map((item) => {
        const Icon = item.icon;
        const active = pathname.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-saffron-500 font-semibold text-navy-950 shadow-sm"
                  : "text-navy-100 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col bg-navy-950 text-white lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo light />
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-3 px-3 text-[11px] font-semibold tracking-widest text-navy-300 uppercase">
            Administration
          </p>
          {navList()}
        </div>
        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
            <ShieldCheck className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{adminName}</p>
              <p className="text-[11px] text-navy-300">Administrator</p>
            </div>
          </div>
          <LogoutButton variant="ghost" className="w-full justify-start text-navy-100 hover:bg-white/10 hover:text-white" />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <D.Trigger asChild>
                <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open admin menu">
                  <Menu className="size-5" />
                </Button>
              </D.Trigger>
              <SheetContent side="left" className="bg-navy-950 text-white" aria-describedby={undefined}>
                <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
                  <D.Title className="sr-only">Admin Navigation</D.Title>
                  <Logo light />
                  <D.Close asChild>
                    <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" aria-label="Close menu">
                      <X className="size-5" />
                    </Button>
                  </D.Close>
                </div>
                <div className="flex-1 overflow-y-auto p-4">{navList(() => setMobileOpen(false))}</div>
                <div className="border-t border-white/10 p-4">
                  <LogoutButton variant="ghost" className="w-full justify-start text-white hover:bg-white/10" />
                </div>
              </SheetContent>
            </D.Root>
            <Badge variant="accent" className="hidden sm:inline-flex">
              Admin Panel
            </Badge>
            <span className="truncate font-heading text-sm font-semibold text-navy-900">{activeSectionTitle}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <Button asChild variant="outline" size="sm">
              <Link href="/" target="_blank">
                View Website <ExternalLink className="size-3.5" />
              </Link>
            </Button>
            <LogoutButton className="hidden sm:inline-flex" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
