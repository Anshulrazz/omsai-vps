import { Skeleton } from "@/components/ui/card";

export default function CoursesLoading() {
  return (
    <div className="bg-surface">
      <div className="bg-navy-900 py-16">
        <div className="container-page space-y-4">
          <Skeleton className="h-5 w-40 bg-white/15" />
          <Skeleton className="h-10 w-80 bg-white/20" />
          <Skeleton className="h-5 w-96 max-w-full bg-white/15" />
        </div>
      </div>
      <div className="container-page space-y-6 py-14">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
