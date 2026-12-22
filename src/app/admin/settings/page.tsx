import { AdminSettingsManager } from "@/components/dashboard/admin-settings";
import { getSettings } from "@/services/settings";

export default async function AdminSettingsPage() {
  const settings = await getSettings();
  return <AdminSettingsManager initialSettings={settings} />;
}
