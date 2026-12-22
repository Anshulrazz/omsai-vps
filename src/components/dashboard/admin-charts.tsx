"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLORS = ["#f59e0b", "#2563eb", "#16a34a", "#dc2626", "#94a3b8"];

export function AdminCharts({
  monthlyActivity,
  applicationsByStatus,
}: {
  monthlyActivity: { month: string; students: number; enquiries: number; applications: number }[];
  applicationsByStatus: { status: string; count: number }[];
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle>6-Month Activity Overview</CardTitle>
          <CardDescription>Live monthly student registrations, course applications, and enquiries.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyActivity} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#5b6578" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6578" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e2e8f0",
                    fontSize: 13,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="students" name="Registrations" fill="#142B52" radius={[6, 6, 0, 0]} />
                <Bar dataKey="applications" name="Applications" fill="#2563EB" radius={[6, 6, 0, 0]} />
                <Bar dataKey="enquiries" name="Enquiries" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle>Applications by Status</CardTitle>
          <CardDescription>Current admission pipeline breakdown from MongoDB.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={applicationsByStatus} layout="vertical" margin={{ top: 8, right: 16, left: 16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6578" }} />
                <YAxis type="category" dataKey="status" width={92} tick={{ fontSize: 12, fill: "#172033" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e2e8f0",
                    fontSize: 13,
                  }}
                />
                <Bar dataKey="count" name="Applications" radius={[0, 6, 6, 0]}>
                  {applicationsByStatus.map((entry, idx) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
