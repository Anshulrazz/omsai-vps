import { connectDB } from "@/lib/db";
import { getClientIp, ok, parseBody, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { attendanceSettingsSchema } from "@/lib/validations/attendance";
import { AttendanceSettings } from "@/models/AttendanceSettings";
import { getAttendanceSettings } from "@/services/attendance";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();
  const settings = await getAttendanceSettings();
  return ok(settings);
});

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const data = await parseBody(req, attendanceSettingsSchema);
  await connectDB();

  await AttendanceSettings.findOneAndUpdate(
    { key: "attendance" },
    {
      $set: {
        key: "attendance",
        ...data,
        timezone: "Asia/Kolkata",
        updatedBy: admin.id,
      },
    },
    { upsert: true, new: true, runValidators: true },
  );

  await logAdminAction(
    admin,
    "update",
    "attendance-settings",
    "attendance",
    `Updated attendance settings (min threshold ${data.minimumAttendancePercentage}%, faculty window ${data.facultyEditWindow}h)`,
    getClientIp(req),
  );

  const fresh = await getAttendanceSettings();
  return ok(fresh, { message: "Attendance settings saved." });
});
