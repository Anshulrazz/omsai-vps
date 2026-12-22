import { AdminAttendanceSettings } from "@/components/dashboard/attendance/admin-attendance-settings";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { InstituteHoliday } from "@/models/InstituteHoliday";
import { getAttendanceSettings } from "@/services/attendance";
import type { InstituteHolidayDTO } from "@/types";

export default async function AdminAttendanceSettingsPage() {
  await connectDB();
  const [settings, holidays] = await Promise.all([
    getAttendanceSettings(),
    InstituteHoliday.find().sort({ date: -1 }).lean(),
  ]);
  return <AdminAttendanceSettings initialSettings={settings} initialHolidays={serialize<InstituteHolidayDTO[]>(holidays)} />;
}
