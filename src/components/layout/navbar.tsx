"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog as D } from "radix-ui";
import { Menu, X, LayoutDashboard, LogIn, UserPlus, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetContent } from "@/components/ui/dialog";
import { NAV_LINKS, telLink } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

type NavUser = { fullName: string; role: "student" | "faculty" | "admin" } | null;

export function Navbar({ user, phone }: { user: NavUser; phone: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const dashboardHref =
    user?.role === "admin"
      ? "/admin/dashboard"
      : user?.role === "faculty"
        ? "/faculty/dashboard"
        : "/student/dashboard";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-all duration-300",
        scrolled ? "border-border bg-white/85 shadow-[0_8px_30px_-12px_rgba(20,43,82,0.18)] backdrop-blur-xl" : "border-transparent bg-white",
      )}
    >
      <nav aria-label="Main" className="container-page flex h-[72px] items-center justify-between gap-4">
        <Logo />

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cn(
                  "relative rounded-lg px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                  isActive(l.href) ? "text-navy-800" : "text-slate-600 hover:text-navy-800",
                )}
              >
                {l.label}
                {isActive(l.href) && <span className="absolute inset-x-3.5 -bottom-[3px] h-0.5 rounded-full bg-saffron-500" />}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <Button asChild>
              <Link href={dashboardHref}>
                <LayoutDashboard /> My Dashboard
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild variant="accent">
                <Link href="/signup">Register Now</Link>
              </Button>
            </>
          )}
        </div>

        <D.Root open={open} onOpenChange={setOpen}>
          <D.Trigger asChild>
            <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </D.Trigger>
          <SheetContent aria-describedby={undefined}>
            <div className="flex h-[72px] items-center justify-between border-b px-5">
              <D.Title className="sr-only">Navigation menu</D.Title>
              <Logo />
              <D.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close menu">
                  <X className="size-5" />
                </Button>
              </D.Close>
            </div>
            <ul className="flex-1 overflow-y-auto px-3 py-4">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(l.href) ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-4 py-3.5 text-[15px] font-medium transition-colors",
                      isActive(l.href) ? "bg-navy-50 text-navy-800" : "text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    {l.label}
                    {isActive(l.href) && <span className="size-2 rounded-full bg-saffron-500" />}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="space-y-2.5 border-t p-5">
              {user ? (
                <Button asChild className="w-full" onClick={() => setOpen(false)}>
                  <Link href={dashboardHref}>
                    <LayoutDashboard /> My Dashboard
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="accent" className="w-full" onClick={() => setOpen(false)}>
                    <Link href="/signup">
                      <UserPlus /> Register Now
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full" onClick={() => setOpen(false)}>
                    <Link href="/login">
                      <LogIn /> Login
                    </Link>
                  </Button>
                </>
              )}
              <a href={telLink(phone)} className="flex items-center justify-center gap-2 pt-2 text-sm font-medium text-slate-600">
                <Phone className="size-4 text-royal-600" /> {phone}
              </a>
            </div>
          </SheetContent>
        </D.Root>
      </nav>
    </header>
  );
}
