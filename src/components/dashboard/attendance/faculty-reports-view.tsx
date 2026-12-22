"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { apiFetch } from "@/lib/http";
import type { BatchDTO } from "@/types";

export function FacultyReportsView() {
  const [batches, setBatches] = useState<BatchDTO[]>([]);
  const [batchId, setBatchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<{ batches: BatchDTO[] }>("/api/faculty/batches").then((res) => {
      if (active && res.success) setBatches(res.data.batches);
    });
    return () => {
      active = false;
    };
  }, []);

  function exportUrl(format: "pdf" | "csv" | "xlsx") {
    const sp = new URLSearchParams({ format });
    if (batchId) sp.set("batchId", batchId);
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    return `/api/faculty/attendance/history?${sp.toString()}`;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Batch Attendance Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate and download attendance reports for your assigned batches in PDF, CSV, or Excel format.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Filters</CardTitle>
          <CardDescription>Choose a batch and optional date range before exporting.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label="Assigned Batch" htmlFor="fr-batch">
            <NativeSelect id="fr-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">All My Assigned Batches</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchName} ({b.batchCode})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From Date" htmlFor="fr-from">
              <Input id="fr-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="To Date" htmlFor="fr-to">
              <Input id="fr-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-3 border-t pt-4">
            <Button asChild variant="accent">
              <a href={exportUrl("pdf")} download="faculty-attendance-report.pdf">
                <FileText /> Download PDF
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={exportUrl("csv")} download="faculty-attendance-report.csv">
                <Download /> Download CSV
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={exportUrl("xlsx")} download="faculty-attendance-report.xlsx">
                <FileSpreadsheet /> Download Excel (.xlsx)
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
