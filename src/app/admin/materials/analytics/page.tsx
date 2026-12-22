import { CalendarPlus, ClipboardList, FileText, Film, Library } from "lucide-react";
import { AdminMaterialsAnalytics } from "@/components/dashboard/materials/admin-materials-analytics";
import { Card, CardContent } from "@/components/ui/card";
import { connectDB } from "@/lib/db";
import { getAdminMaterialsAnalytics } from "@/services/materials";

export default async function AdminMaterialAnalyticsPage() {
  await connectDB();
  const data = await getAdminMaterialsAnalytics();
  const { counts } = data;

  const kpis = [
    { label: "Total Uploaded Materials", value: counts.totalMaterials, icon: Library, tone: "bg-navy-50 text-navy-700" },
    { label: "Total PDF Notes", value: counts.totalPdfs, icon: FileText, tone: "bg-red-50 text-red-600" },
    { label: "Total Video Lectures", value: counts.totalVideos, icon: Film, tone: "bg-purple-50 text-purple-600" },
    { label: "Total Assignments", value: counts.totalAssignments, icon: ClipboardList, tone: "bg-saffron-50 text-saffron-700" },
    { label: "Uploaded This Month", value: counts.uploadedThisMonth, icon: CalendarPlus, tone: "bg-green-50 text-green-700" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Learning Content Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live database telemetry for uploaded notes, video lectures, assignments, and student downloads.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{k.label}</p>
                  <p className="mt-2 font-heading text-3xl font-extrabold text-navy-900">{k.value}</p>
                </div>
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${k.tone}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AdminMaterialsAnalytics data={data} />
    </div>
  );
}
