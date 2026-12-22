import { DAYS_OF_WEEK, type DayOfWeek } from "./batch-time";

export const IST_TZ = "Asia/Kolkata";

/** Returns current date in Asia/Kolkata as "YYYY-MM-DD". */
export function todayIST(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function toISTDateString(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return todayIST();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${day}`;
}

export function isFutureDateIST(dateStr: string): boolean {
  return dateStr > todayIST();
}

export function dateStrToISTStart(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00+05:30`);
}

export function dateStrToISTEnd(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+05:30`);
}

export function weekdayIST(dateStr: string): DayOfWeek {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  const name = d.toLocaleDateString("en-US", { timeZone: IST_TZ, weekday: "long" });
  return (DAYS_OF_WEEK as readonly string[]).includes(name) ? (name as DayOfWeek) : "Monday";
}

export function formatDateLabelIST(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  return d.toLocaleDateString("en-IN", {
    timeZone: IST_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function calculateAttendancePercentage(present: number, conducted: number): number {
  if (conducted <= 0) return 0;
  return Math.round((present / conducted) * 1000) / 10;
}

export function monthBounds(monthStr: string): { start: string; end: string; daysInMonth: number; year: number; month: number } {
  const match = monthStr.match(/^(\d{4})-(\d{2})$/);
  const fallback = todayIST().slice(0, 7);
  const [, yStr, mStr] = match ?? fallback.match(/^(\d{4})-(\d{2})$/)!;
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(year, month, 0).getDate();
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
  return { start, end, daysInMonth, year, month };
}
