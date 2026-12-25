"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog as D } from "radix-ui";
import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Database,
  ExternalLink,
  FileText,
  Film,
  FolderTree,
  GraduationCap,
  History,
  Layers,
  Menu,
  PlusCircle,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { LogoutButton } from "./logout-button";
import { NotificationBell } from "./notification-bell";

const LINKS = [
  { href: "/faculty/batches", label: "My Batches", icon: Layers },
  { href: "/faculty/attendance", label: "Take Attendance", icon: ClipboardCheck },
  { href: "/faculty/history", label: "Attendance History", icon: History },
  { href: "/faculty/reports", label: "Attendance Reports", icon: BarChart3 },
];

const MATERIAL_LINKS = [
  { href: "/faculty/materials", label: "My Uploaded Content", icon: FileText, exact: true },
  { href: "/faculty/materials/upload", label: "Upload New Content", icon: UploadCloud, exact: false },
  { href: "/faculty/materials/batches", label: "Batch-Wise Materials", icon: FolderTree, exact: false },
  { href: "/faculty/assignments", label: "Assignments", icon: ClipboardList, exact: false },
  { href: "/faculty/videos", label: "Video Lectures", icon: Film, exact: false },
];

const EXAM_LINKS = [
  { href: "/faculty/exams", label: "My Examinations", icon: GraduationCap, exact: true },
  { href: "/faculty/exams/create", label: "Create MCQ Test", icon: PlusCircle, exact: false },
  { href: "/faculty/question-bank", label: "Question Bank", icon: Database, exact: false },
];

export function FacultyShell({
  facultyName,
  children,
}: {
  facultyName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeLabel =
    LINKS.find((l) => pathname.startsWith(l.href))?.label ??
    MATERIAL_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    EXAM_LINKS.find((l) => (l.exact ? pathname === l.href : pathname.startsWith(l.href)))?.label ??
    "Faculty Portal";

  const navList = (onNavigate?: () => void) => (
    <div className="space-y-4">
      <p className="px-3 text-[11px] font-semibold tracking-widest text-saffron-400 uppercase">
        Attendance Management
      </p>
      <ul className="space-y-1">
        {LINKS.map((item) => {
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

      <div className="flex items-center justify-between px-3 pt-4">
        <p className="text-[11px] font-semibold tracking-widest text-saffron-400 uppercase">Study Materials</p>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
          {MATERIAL_LINKS.length}
        </span>
      </div>
      <ul className="space-y-1">
        {MATERIAL_LINKS.map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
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

      <div className="flex items-center justify-between px-3 pt-4">
        <p className="text-[11px] font-semibold tracking-widest text-saffron-400 uppercase">Online Examinations</p>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200">
          {EXAM_LINKS.length}
        </span>
      </div>
      <ul className="space-y-1">
        {EXAM_LINKS.map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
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
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside className="hidden w-68 shrink-0 flex-col bg-navy-950 text-white lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo light />
        </div>
        <div className="flex-1 overflow-y-auto p-4">{navList()}</div>
        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
            <ShieldCheck className="size-4 shrink-0 text-saffron-400" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{facultyName}</p>
              <p className="text-[11px] text-navy-300">Faculty Portal</p>
            </div>
          </div>
          <LogoutButton variant="ghost" className="w-full justify-start text-navy-100 hover:bg-white/10 hover:text-white" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <D.Trigger asChild>
                <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open faculty menu">
                  <Menu className="size-5" />
                </Button>
              </D.Trigger>
              <SheetContent side="left" className="bg-navy-950 text-white" aria-describedby={undefined}>
                <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
                  <D.Title className="sr-only">Faculty Navigation</D.Title>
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
            <Badge variant="royal" className="hidden sm:inline-flex">
              Faculty Portal
            </Badge>
            <span className="truncate font-heading text-sm font-semibold text-navy-900">{activeLabel}</span>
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
