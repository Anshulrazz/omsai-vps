import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, route } from "@/lib/api";
import { logAdminAction } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { examSettingsSchema, facultyExamPermissionsSchema } from "@/lib/validations/exams";
import { Faculty } from "@/models/Faculty";
import { SiteSettings } from "@/models/SiteSettings";
import { getExamSettings } from "@/services/exams";

export const GET = route(async () => {
  await requireAdmin();
  await connectDB();

  const [examSettings, facultyDocs] = await Promise.all([
    getExamSettings(),
    Faculty.find({ userId: { $ne: null } })
      .select("_id name designation examPermissions")
      .sort({ name: 1 })
      .lean(),
  ]);

  return ok({
    examSettings,
    faculty: serialize(
      facultyDocs.map((f) => ({
        _id: String(f._id),
        name: f.name,
        designation: f.designation,
        examPermissions: {
          canCreateQuestions: f.examPermissions?.canCreateQuestions ?? true,
          canCreateTests: f.examPermissions?.canCreateTests ?? true,
          canScheduleTests: f.examPermissions?.canScheduleTests ?? true,
        },
      })),
    ),
  });
});

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const json = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!json) throw Errors.badRequest("Invalid JSON body.");
  await connectDB();

  if (typeof json.facultyId === "string") {
    const parsed = facultyExamPermissionsSchema.parse(json);
    const updated = await Faculty.findByIdAndUpdate(
      parsed.facultyId,
      {
        $set: {
          examPermissions: {
            canCreateQuestions: parsed.canCreateQuestions,
            canCreateTests: parsed.canCreateTests,
            canScheduleTests: parsed.canScheduleTests,
          },
        },
      },
      { new: true },
    ).lean();
    if (!updated) throw Errors.notFound("Faculty member");

    await logAdminAction(
      admin,
      "UPDATE_FACULTY_EXAM_PERMISSIONS",
      "Faculty",
      parsed.facultyId,
      `${updated.name}: Q=${parsed.canCreateQuestions}, Test=${parsed.canCreateTests}, Schedule=${parsed.canScheduleTests}`,
      getClientIp(req),
    );
    return ok(serialize(updated), { message: "Faculty examination permissions updated." });
  }

  const parsedSettings = examSettingsSchema.parse(json);
  await SiteSettings.findOneAndUpdate(
    { key: "site" },
    { $set: { examSettings: parsedSettings } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  await logAdminAction(admin, "UPDATE_EXAM_SETTINGS", "SiteSettings", "site", "Updated examination security & notification policies", getClientIp(req));
  return ok(parsedSettings, { message: "Examination settings saved." });
});
