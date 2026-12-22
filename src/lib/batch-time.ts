export const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const WEEKDAYS_MON_SAT = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export type BatchSlotItem = {
  label: string;
  startTime: string;
  endTime: string;
};

export const DEFAULT_OPERATING_HOURS = {
  openingTime: "08:00",
  closingTime: "18:00",
} as const;

export const DEFAULT_BATCH_SLOTS: BatchSlotItem[] = [
  { label: "Batch 1", startTime: "08:00", endTime: "09:00" },
  { label: "Batch 2", startTime: "09:00", endTime: "10:00" },
  { label: "Batch 3", startTime: "10:00", endTime: "11:00" },
  { label: "Batch 4", startTime: "11:00", endTime: "12:00" },
  { label: "Batch 5", startTime: "12:00", endTime: "13:00" },
  { label: "Batch 6", startTime: "13:00", endTime: "14:00" },
  { label: "Batch 7", startTime: "14:00", endTime: "15:00" },
  { label: "Batch 8", startTime: "15:00", endTime: "16:00" },
  { label: "Batch 9", startTime: "16:00", endTime: "17:00" },
  { label: "Batch 10", startTime: "17:00", endTime: "18:00" },
];

/**
 * Normalizes "09:00", "9:00", "09:00 AM", or "05:30 PM" to 24-hour "HH:MM".
 * Returns null if invalid.
 */
export function normalizeTime24(input: string): string | null {
  const clean = input.trim().toUpperCase();
  const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    let h = Number.parseInt(match12[1]!, 10);
    const m = Number.parseInt(match12[2]!, 10);
    const ampm = match12[3]!;
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    if (ampm === "AM") {
      if (h === 12) h = 0;
    } else if (h !== 12) {
      h += 12;
    }
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Number.parseInt(match24[1]!, 10);
    const m = Number.parseInt(match24[2]!, 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  return null;
}

export function timeToMinutes(hhmm: string): number {
  const norm = normalizeTime24(hhmm);
  if (!norm) return -1;
  const [h, m] = norm.split(":").map(Number);
  return h! * 60 + m!;
}

export function formatTime12h(hhmm: string): string {
  const norm = normalizeTime24(hhmm);
  if (!norm) return hhmm;
  const [h, m] = norm.split(":").map(Number);
  const ampm = h! >= 12 ? "PM" : "AM";
  const h12 = h! % 12 === 0 ? 12 : h! % 12;
  return `${String(h12).padStart(2, "0")}:${String(m!).padStart(2, "0")} ${ampm}`;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
}

export function batchesOverlap(
  a: { startTime: string; endTime: string; daysOfWeek: string[] },
  b: { startTime: string; endTime: string; daysOfWeek: string[] },
): boolean {
  const daySet = new Set(a.daysOfWeek);
  const sharesDay = b.daysOfWeek.some((d) => daySet.has(d));
  if (!sharesDay) return false;

  const sA = timeToMinutes(a.startTime);
  const eA = timeToMinutes(a.endTime);
  const sB = timeToMinutes(b.startTime);
  const eB = timeToMinutes(b.endTime);
  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) return false;
  return sA < eB && sB < eA;
}

export type BatchAvailabilityStatus = "available" | "almost-full" | "full" | "inactive";

export function getBatchAvailability(batch: { status: string; capacity: number; assignedCount: number }) {
  const capacity = Math.max(0, batch.capacity);
  const assignedCount = Math.max(0, batch.assignedCount);
  const availableSeats = Math.max(0, capacity - assignedCount);
  const occupancyPercent = capacity > 0 ? Math.min(100, Math.round((assignedCount / capacity) * 100)) : 0;

  let availabilityStatus: BatchAvailabilityStatus = "available";
  let label = "Available";

  if (batch.status !== "active") {
    availabilityStatus = "inactive";
    label = "Inactive";
  } else if (availableSeats <= 0) {
    availabilityStatus = "full";
    label = "Full";
  } else if (assignedCount / capacity >= 0.8) {
    availabilityStatus = "almost-full";
    label = "Almost Full";
  }

  return {
    availableSeats,
    occupancyPercent,
    availabilityStatus,
    label,
  };
}

export function formatISTDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatISTDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatStudentCode(user: { _id?: string; studentCode?: string | null; createdAt?: string | Date }): string {
  if (user.studentCode) return user.studentCode;
  const year = user.createdAt ? new Date(user.createdAt).getFullYear() : 2026;
  const suffix = (user._id ?? "").slice(-4).toUpperCase() || "0001";
  return `OMS-${year}-${suffix}`;
}

const COURSE_COLORS = [
  { bg: "bg-royal-50", border: "border-royal-200", text: "text-royal-800", pill: "bg-royal-600 text-white", accent: "#2563EB" },
  { bg: "bg-saffron-50", border: "border-saffron-200", text: "text-saffron-800", pill: "bg-saffron-500 text-navy-950", accent: "#F59E0B" },
  { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-800", pill: "bg-emerald-600 text-white", accent: "#16A34A" },
  { bg: "bg-navy-50", border: "border-navy-200", text: "text-navy-800", pill: "bg-navy-800 text-white", accent: "#142B52" },
  { bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-800", pill: "bg-violet-600 text-white", accent: "#7C3AED" },
  { bg: "bg-cyan-50", border: "border-cyan-200", text: "text-cyan-800", pill: "bg-cyan-600 text-white", accent: "#0891B2" },
  { bg: "bg-rose-50", border: "border-rose-200", text: "text-rose-800", pill: "bg-rose-600 text-white", accent: "#E11D48" },
  { bg: "bg-teal-50", border: "border-teal-200", text: "text-teal-800", pill: "bg-teal-600 text-white", accent: "#0D9488" },
] as const;

export function courseColorPalette(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return COURSE_COLORS[hash % COURSE_COLORS.length]!;
}
