"use client";

import { useMemo, useState } from "react";
import { BookOpen, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { CourseDTO } from "@/types";
import { CourseCard } from "./course-card";

type SortKey = "featured" | "fee-asc" | "fee-desc" | "duration";

export function CourseDirectory({
  courses,
  categories,
  initialCategory = "",
  initialQuery = "",
  initialDuration = "",
}: {
  courses: CourseDTO[];
  categories: string[];
  initialCategory?: string;
  initialQuery?: string;
  initialDuration?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [duration, setDuration] = useState(initialDuration);
  const [sort, setSort] = useState<SortKey>("featured");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const months = Number(duration) || 0;

    let list = courses.filter((c) => {
      if (needle) {
        const hit =
          c.title.toLowerCase().includes(needle) ||
          c.code.toLowerCase().includes(needle) ||
          c.shortDescription.toLowerCase().includes(needle) ||
          c.category.toLowerCase().includes(needle);
        if (!hit) return false;
      }
      if (category && c.category !== category && !c.learningAreas.includes(category)) return false;
      if (months && !c.durationOptions.some((d) => d.months === months)) return false;
      return true;
    });

    const minFee = (c: CourseDTO) => Math.min(...c.durationOptions.map((d) => d.fee));
    const minMonths = (c: CourseDTO) => Math.min(...c.durationOptions.map((d) => d.months));

    if (sort === "fee-asc") list = [...list].sort((a, b) => minFee(a) - minFee(b));
    if (sort === "fee-desc") list = [...list].sort((a, b) => minFee(b) - minFee(a));
    if (sort === "duration") list = [...list].sort((a, b) => minMonths(a) - minMonths(b));
    return list;
  }, [courses, query, category, duration, sort]);

  const hasFilters = Boolean(query.trim() || category || duration || sort !== "featured");

  function resetAll() {
    setQuery("");
    setCategory("");
    setDuration("");
    setSort("featured");
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border bg-white p-4 shadow-soft sm:p-6">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by course name or code (e.g. ADCA, Tally, AutoCAD)…"
              aria-label="Search courses"
              className="pl-10"
            />
          </div>
          <div className="md:col-span-3">
            <NativeSelect
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              aria-label="Filter by duration"
            >
              <option value="">All Durations</option>
              <option value="3">3 Months</option>
              <option value="6">6 Months</option>
              <option value="12">1 Year (12 Months)</option>
            </NativeSelect>
          </div>
          <div className="md:col-span-4">
            <NativeSelect
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort courses"
            >
              <option value="featured">Sort: Recommended</option>
              <option value="fee-asc">Fee: Low to High</option>
              <option value="fee-desc">Fee: High to Low</option>
              <option value="duration">Duration: Shortest First</option>
            </NativeSelect>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <SlidersHorizontal className="size-3.5" aria-hidden /> Category:
          </span>
          <button
            type="button"
            onClick={() => setCategory("")}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
              !category
                ? "border-navy-800 bg-navy-800 text-white"
                : "border-border bg-surface text-slate-600 hover:border-navy-200 hover:text-navy-800",
            )}
          >
            All ({courses.length})
          </button>
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <button
                type="button"
                key={cat}
                onClick={() => setCategory(active ? "" : cat)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                  active
                    ? "border-royal-600 bg-royal-600 text-white"
                    : "border-border bg-surface text-slate-600 hover:border-navy-200 hover:text-navy-800",
                )}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Showing <strong className="text-navy-900">{filtered.length}</strong> of{" "}
          <strong className="text-navy-900">{courses.length}</strong> training programmes
        </p>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={resetAll}>
            <RotateCcw className="size-3.5" /> Reset filters
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="No matching courses found"
          description="Try clearing a filter or searching with a broader term such as Computer, Accounting, Hardware or AutoCAD."
          action={
            <Button variant="outline" onClick={resetAll}>
              Show All Courses
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course, idx) => (
            <CourseCard key={course._id} course={course} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
