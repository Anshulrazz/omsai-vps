"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type MaterialsAnalyticsPayload = {
  counts: {
    totalMaterials: number;
    totalPdfs: number;
    totalVideos: number;
    totalAssignments: number;
    uploadedThisMonth: number;
  };
  mostViewed: { _id: string; title: string; contentType: string; courseCode: string; count: number }[];
  mostDownloaded: { _id: string; title: string; contentType: string; courseCode: string; count: number }[];
  batchDistribution: { batch: string; batchName: string; count: number }[];
  facultyUploads: { name: string; role: string; count: number }[];
};

export function AdminMaterialsAnalytics({ data }: { data: MaterialsAnalyticsPayload }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Batch-Wise Content Distribution</CardTitle>
            <CardDescription>Number of published/draft resources assigned per batch.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.batchDistribution.length === 0 ? (
              <div className="grid h-72 place-items-center rounded-xl border border-dashed bg-surface/60 text-sm text-muted-foreground">
                No batch content distribution data yet.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.batchDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="batch" tick={{ fontSize: 11, fill: "#5b6578" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6578" }} />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 13 }} />
                    <Bar dataKey="count" name="Materials" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Faculty &amp; Admin Uploads</CardTitle>
            <CardDescription>Total learning resources uploaded by instructor/staff account.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.facultyUploads.length === 0 ? (
              <div className="grid h-72 place-items-center rounded-xl border border-dashed bg-surface/60 text-sm text-muted-foreground">
                No uploads recorded yet.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.facultyUploads} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5b6578" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6578" }} />
                    <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 13 }} />
                    <Bar dataKey="count" name="Uploads" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Most Viewed Materials</CardTitle>
            <CardDescription>Aggregate view &amp; video play activity.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.mostViewed.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No views recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.mostViewed.map((m) => (
                  <li key={m._id} className="flex items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{m.title}</p>
                      <p className="text-slate-500">
                        {m.courseCode} · {m.contentType}
                      </p>
                    </div>
                    <span className="rounded-full bg-royal-50 px-2.5 py-1 font-bold text-royal-700">{m.count} views</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Most Downloaded Materials</CardTitle>
            <CardDescription>Aggregate file download activity.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.mostDownloaded.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No downloads recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.mostDownloaded.map((m) => (
                  <li key={m._id} className="flex items-center justify-between gap-3 rounded-xl border bg-surface px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{m.title}</p>
                      <p className="text-slate-500">
                        {m.courseCode} · {m.contentType}
                      </p>
                    </div>
                    <span className="rounded-full bg-green-50 px-2.5 py-1 font-bold text-green-700">{m.count} dl</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
