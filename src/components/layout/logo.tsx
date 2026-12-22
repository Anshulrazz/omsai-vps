import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} aria-hidden>
      <defs>
        <linearGradient id="om-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#142B52" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#om-g)" />
      <path d="M13 31.5h22" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
      <rect x="13" y="12" width="22" height="15" rx="3" fill="none" stroke="#fff" strokeWidth="2.4" />
      <path d="M20.5 36h7" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 22.5l3-3.5 3 2.5 4.5-4.5" fill="none" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="35.5" cy="12.5" r="4" fill="#F59E0B" stroke="#142B52" strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("group flex items-center gap-2.5", className)} aria-label="OM SAI INSTITUTE — Home">
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-3" />
      <span className="flex flex-col leading-none">
        <span className={cn("font-heading text-[17px] font-bold tracking-tight", light ? "text-white" : "text-navy-800")}>
          OM SAI <span className="text-saffron-500">INSTITUTE</span>
        </span>
        <span className={cn("mt-1 text-[10px] font-medium tracking-[0.12em] uppercase", light ? "text-navy-200" : "text-slate-500")}>
          of IT &amp; Management
        </span>
      </span>
    </Link>
  );
}
