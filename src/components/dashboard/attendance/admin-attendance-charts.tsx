"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AdminAttendanceCharts({
  batchChart,
  monthlyTrend,
}: {
  batchChart: { batch: string; percentage: number; present: number; conducted: number }[];
  monthlyTrend: { month: string; percentage: number; present: number; total: number }[];
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle>Batch-Wise Attendance (%)</CardTitle>
          <CardDescription>Attendance rate across active training batches.</CardDescription>
        </CardHeader>
        <CardContent>
          {batchChart.length === 0 ? (
            <div className="grid h-72 place-items-center rounded-xl border border-dashed bg-surface/60 text-sm text-muted-foreground">
              No active batch attendance recorded yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={batchChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="batch" tick={{ fontSize: 11, fill: "#5b6578" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#5b6578" }} />
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 13 }} />
                  <Bar dataKey="percentage" name="Attendance %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle>Monthly Attendance Trend (%)</CardTitle>
          <CardDescription>6-month attendance trend calculated from conducted sessions.</CardDescription>
        </CardHeader>
        <CardContent>
          {monthlyTrend.every((m) => m.total === 0) ? (
            <div className="grid h-72 place-items-center rounded-xl border border-dashed bg-surface/60 text-sm text-muted-foreground">
              No conducted attendance sessions recorded over the last 6 months.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#5b6578" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#5b6578" }} />
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 13 }} />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    name="Attendance %"
                    stroke="#F59E0B"
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#142B52" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
