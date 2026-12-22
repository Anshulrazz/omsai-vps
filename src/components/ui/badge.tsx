import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "border-navy-100 bg-navy-50 text-navy-700",
        royal: "border-royal-100 bg-royal-50 text-royal-700",
        accent: "border-saffron-200 bg-saffron-50 text-saffron-700",
        success: "border-green-200 bg-green-50 text-green-700",
        warning: "border-amber-200 bg-amber-50 text-amber-700",
        danger: "border-red-200 bg-red-50 text-red-700",
        muted: "border-slate-200 bg-slate-100 text-slate-600",
        outline: "border-white/25 bg-white/10 text-white",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

const STATUS_VARIANT: Record<string, VariantProps<typeof badgeVariants>["variant"]> = {
  pending: "warning",
  "under-review": "royal",
  approved: "success",
  rejected: "danger",
  cancelled: "muted",
  contacted: "royal",
  resolved: "success",
  active: "success",
  inactive: "muted",
  published: "success",
  scheduled: "royal",
  draft: "muted",
  archived: "muted",
  closed: "muted",
  submitted: "royal",
  late: "warning",
  evaluated: "success",
  resubmission_requested: "danger",
  available: "success",
  upcoming: "royal",
  expired: "muted",
  in_progress: "warning",
  paused: "warning",
  pass: "success",
  fail: "danger",
  easy: "success",
  medium: "warning",
  hard: "danger",
  auto_submitted: "royal",
  "almost-full": "warning",
  full: "danger",
  suspended: "warning",
  completed: "royal",
  removed: "muted",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  "under-review": "Under review",
  approved: "Admission confirmed",
  rejected: "Not approved",
  cancelled: "Cancelled",
  contacted: "Contacted",
  resolved: "Resolved",
  active: "Active",
  inactive: "Inactive",
  published: "Published",
  scheduled: "Scheduled",
  draft: "Draft",
  archived: "Archived",
  closed: "Closed",
  submitted: "Submitted",
  late: "Late",
  evaluated: "Evaluated",
  resubmission_requested: "Resubmit",
  available: "Available",
  upcoming: "Upcoming",
  expired: "Expired",
  in_progress: "In Progress",
  paused: "Paused",
  pass: "Pass",
  fail: "Fail",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  auto_submitted: "Auto Submitted",
  "almost-full": "Almost Full",
  full: "Full",
  suspended: "Suspended",
  completed: "Completed",
  removed: "Removed",
};

function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "default"} className={className}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export { Badge, StatusBadge, badgeVariants };
