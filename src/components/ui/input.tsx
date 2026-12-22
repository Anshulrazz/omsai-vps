import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full min-w-0 rounded-xl border border-input bg-white px-3.5 text-[15px] text-ink shadow-xs transition-colors outline-none placeholder:text-slate-400 focus-visible:border-royal-500 focus-visible:ring-4 focus-visible:ring-royal-100 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 aria-invalid:border-destructive aria-invalid:ring-red-100";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const isFile = type === "file";
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        base,
        isFile
          ? "h-auto cursor-pointer py-2 text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-navy-800 hover:file:bg-navy-100"
          : "h-11",
        className,
      )}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(base, "min-h-28 py-3 leading-relaxed", className)} {...props} />;
}

function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(base, "h-11 appearance-none pr-10", className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-slate-500"
        fill="currentColor"
      >
        <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" />
      </svg>
    </div>
  );
}

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("text-sm font-medium text-navy-800", className)} {...props} />;
}

export { Input, Textarea, NativeSelect, Label };
