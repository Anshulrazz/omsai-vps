"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CalendarClock, Clock, LoaderCircle, PlusCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DAYS_OF_WEEK, formatTimeRange, WEEKDAYS_MON_SAT } from "@/lib/batch-time";
import { apiFetch } from "@/lib/http";
import { cn } from "@/lib/utils";
import type { BatchConfigDTO } from "@/types";
import type { CourseRef, FacultyRef } from "@/services/batch-page-data";

export function CreateBatchForm({
  courses,
  faculty,
  batchConfig,
}: {
  courses: CourseRef[];
  faculty: FacultyRef[];
  batchConfig: BatchConfigDTO;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"single" | "defaults">("single");
  const defaultCourse = courses[0];

  const [single, setSingle] = useState({
    batchName: defaultCourse ? `${defaultCourse.code} Morning Batch` : "",
    batchCode: defaultCourse ? `${defaultCourse.code}-0900` : "",
    courseId: defaultCourse?._id ?? "",
    startTime: batchConfig.defaultSlots[1]?.startTime ?? "09:00",
    endTime: batchConfig.defaultSlots[1]?.endTime ?? "10:00",
    facultyId: "",
    classroom: "Computer Lab 1",
    capacity: 20,
    daysOfWeek: [...WEEKDAYS_MON_SAT] as string[],
    status: "active" as "active" | "inactive",
  });
  const [savingSingle, setSavingSingle] = useState(false);

  const [bulkGen, setBulkGen] = useState({
    courseId: defaultCourse?._id ?? "",
    facultyId: "",
    classroom: "Computer Lab 1",
    capacity: 20,
    namePrefix: defaultCourse?.code ?? "",
    daysOfWeek: [...WEEKDAYS_MON_SAT] as string[],
  });
  const [savingGen, setSavingGen] = useState(false);

  function pickPresetSlot(label: string, startTime: string, endTime: string) {
    const course = courses.find((c) => c._id === single.courseId);
    const codePrefix = course?.code.toUpperCase().replace(/[^A-Z0-9]/g, "") || "BATCH";
    const slotNum = label.replace(/\D/g, "") || startTime.replace(":", "");
    setSingle((s) => ({
      ...s,
      startTime,
      endTime,
      batchName: `${course?.code ?? "Training"} ${label}`,
      batchCode: `${codePrefix}-B${slotNum}`,
    }));
  }

  async function submitSingle(e: React.FormEvent) {
    e.preventDefault();
    setSavingSingle(true);
    const res = await apiFetch("/api/admin/batches", {
      method: "POST",
      json: {
        ...single,
        facultyId: single.facultyId || null,
      },
    });
    setSavingSingle(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Batch created successfully!");
    router.push("/admin/batches");
    router.refresh();
  }

  async function submitGenerateDefaults(e: React.FormEvent) {
    e.preventDefault();
    setSavingGen(true);
    const res = await apiFetch<{ created: unknown[]; skipped: string[] }>("/api/admin/batches", {
      method: "POST",
      json: {
        mode: "generate-defaults",
        ...bulkGen,
        facultyId: bulkGen.facultyId || null,
      },
    });
    setSavingGen(false);
    if (!res.success) {
      toast.error(res.error.message);
      return;
    }
    toast.success(res.message || "Default hourly batches created!");
    router.push("/admin/batches");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Create Training Batch</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an hourly or custom batch, or generate all {batchConfig.defaultSlots.length} default hourly slots
            (8:00 AM – 6:00 PM).
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/batches">
            <ArrowLeft /> All Batches
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("single")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            mode === "single" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <PlusCircle className="size-4" /> Single / Custom Batch
        </button>
        <button
          type="button"
          onClick={() => setMode("defaults")}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
            mode === "defaults" ? "bg-navy-800 text-white" : "bg-white text-slate-600 hover:bg-navy-50",
          )}
        >
          <Sparkles className="size-4" /> Generate 10 Default Hourly Batches (8 AM – 6 PM)
        </button>
      </div>

      {mode === "single" ? (
        <Card>
          <CardHeader>
            <CardTitle>Batch Details</CardTitle>
            <CardDescription>Click a preset hourly slot or specify custom Start and End times.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitSingle} className="space-y-5">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <Clock className="size-3.5" /> Quick-Pick Hourly Slot (IST)
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  {batchConfig.defaultSlots.map((slot) => {
                    const active = single.startTime === slot.startTime && single.endTime === slot.endTime;
                    return (
                      <button
                        type="button"
                        key={slot.label}
                        onClick={() => pickPresetSlot(slot.label, slot.startTime, slot.endTime)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-left transition",
                          active
                            ? "border-royal-600 bg-royal-50 text-royal-800 ring-2 ring-royal-100"
                            : "bg-surface text-slate-700 hover:border-navy-200",
                        )}
                      >
                        <span className="block text-xs font-bold">{slot.label}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Course" htmlFor="cb-course" required>
                  <NativeSelect
                    id="cb-course"
                    value={single.courseId}
                    onChange={(e) => {
                      const c = courses.find((x) => x._id === e.target.value);
                      setSingle((s) => ({
                        ...s,
                        courseId: e.target.value,
                        batchName: c ? `${c.code} Batch` : s.batchName,
                      }));
                    }}
                  >
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Faculty / Instructor" htmlFor="cb-faculty">
                  <NativeSelect
                    id="cb-faculty"
                    value={single.facultyId}
                    onChange={(e) => setSingle({ ...single, facultyId: e.target.value })}
                  >
                    <option value="">Not Assigned Yet</option>
                    {faculty.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name} ({f.designation})
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Batch Name" htmlFor="cb-name" required>
                  <Input
                    id="cb-name"
                    required
                    placeholder="e.g. ADCA Morning Batch"
                    value={single.batchName}
                    onChange={(e) => setSingle({ ...single, batchName: e.target.value })}
                  />
                </Field>
                <Field label="Batch Number / Code" htmlFor="cb-code" required hint="Unique identifier e.g. ADCA-B2">
                  <Input
                    id="cb-code"
                    required
                    placeholder="ADCA-B2"
                    value={single.batchCode}
                    onChange={(e) => setSingle({ ...single, batchCode: e.target.value.toUpperCase() })}
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <Field label="Start Time" htmlFor="cb-start" required>
                  <Input
                    id="cb-start"
                    type="time"
                    required
                    value={single.startTime}
                    onChange={(e) => setSingle({ ...single, startTime: e.target.value })}
                  />
                </Field>
                <Field label="End Time" htmlFor="cb-end" required>
                  <Input
                    id="cb-end"
                    type="time"
                    required
                    value={single.endTime}
                    onChange={(e) => setSingle({ ...single, endTime: e.target.value })}
                  />
                </Field>
                <Field label="Classroom / Lab" htmlFor="cb-room" required>
                  <Input
                    id="cb-room"
                    required
                    placeholder="Computer Lab 1"
                    value={single.classroom}
                    onChange={(e) => setSingle({ ...single, classroom: e.target.value })}
                  />
                </Field>
                <Field label="Max Student Capacity" htmlFor="cb-cap" required>
                  <Input
                    id="cb-cap"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={single.capacity}
                    onChange={(e) => setSingle({ ...single, capacity: Number(e.target.value) || 1 })}
                  />
                </Field>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-navy-800">Batch Days</p>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const active = single.daysOfWeek.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() =>
                          setSingle((s) => ({
                            ...s,
                            daysOfWeek: active ? s.daysOfWeek.filter((d) => d !== day) : [...s.daysOfWeek, day],
                          }))
                        }
                        className={cn(
                          "rounded-lg border px-3.5 py-2 text-xs font-semibold transition",
                          active ? "border-navy-800 bg-navy-800 text-white" : "bg-white text-slate-600",
                        )}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                  <Switch
                    checked={single.status === "active"}
                    onCheckedChange={(v) => setSingle({ ...single, status: v ? "active" : "inactive" })}
                  />
                  Active (eligible for student assignment)
                </label>
                <Button type="submit" variant="accent" size="lg" disabled={savingSingle}>
                  {savingSingle && <LoaderCircle className="animate-spin" />}
                  Create Batch
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-5 text-saffron-600" /> Generate All Default Hourly Slots
            </CardTitle>
            <CardDescription>
              Creates up to {batchConfig.defaultSlots.length} hourly batches (08:00 AM to 06:00 PM) for the chosen
              course. Existing batch codes are safely skipped.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitGenerateDefaults} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Course" htmlFor="gen-course" required>
                  <NativeSelect
                    id="gen-course"
                    value={bulkGen.courseId}
                    onChange={(e) => {
                      const c = courses.find((x) => x._id === e.target.value);
                      setBulkGen({ ...bulkGen, courseId: e.target.value, namePrefix: c?.code ?? "" });
                    }}
                  >
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Faculty / Instructor (optional)" htmlFor="gen-fac">
                  <NativeSelect
                    id="gen-fac"
                    value={bulkGen.facultyId}
                    onChange={(e) => setBulkGen({ ...bulkGen, facultyId: e.target.value })}
                  >
                    <option value="">Not Assigned Yet</option>
                    {faculty.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Batch Name Prefix" htmlFor="gen-prefix">
                  <Input
                    id="gen-prefix"
                    value={bulkGen.namePrefix}
                    onChange={(e) => setBulkGen({ ...bulkGen, namePrefix: e.target.value })}
                  />
                </Field>
                <Field label="Classroom / Lab" htmlFor="gen-room" required>
                  <Input
                    id="gen-room"
                    required
                    value={bulkGen.classroom}
                    onChange={(e) => setBulkGen({ ...bulkGen, classroom: e.target.value })}
                  />
                </Field>
                <Field label="Capacity per Slot" htmlFor="gen-cap" required>
                  <Input
                    id="gen-cap"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={bulkGen.capacity}
                    onChange={(e) => setBulkGen({ ...bulkGen, capacity: Number(e.target.value) || 20 })}
                  />
                </Field>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-navy-800">Days of Week</p>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const active = bulkGen.daysOfWeek.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() =>
                          setBulkGen((s) => ({
                            ...s,
                            daysOfWeek: active ? s.daysOfWeek.filter((d) => d !== day) : [...s.daysOfWeek, day],
                          }))
                        }
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                          active ? "border-navy-800 bg-navy-800 text-white" : "bg-white text-slate-600",
                        )}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end border-t pt-4">
                <Button type="submit" variant="accent" size="lg" disabled={savingGen}>
                  {savingGen && <LoaderCircle className="animate-spin" />}
                  Generate Hourly Batches
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
