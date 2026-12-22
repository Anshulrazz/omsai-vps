"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app] boundary caught:", error);
  }, [error]);

  return (
    <main className="grid min-h-[70dvh] place-items-center bg-surface px-4 py-20">
      <div className="max-w-md rounded-2xl border bg-white p-8 text-center shadow-soft">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <AlertTriangle className="size-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-navy-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An unexpected error occurred while loading this page. Please try again.
        </p>
        <Button onClick={reset} variant="accent" className="mt-6">
          <RotateCcw /> Try Again
        </Button>
      </div>
    </main>
  );
}
