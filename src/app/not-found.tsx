import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  description: "The requested page could not be found.",
  path: "/404",
  noIndex: true,
});

export default function NotFound() {
  return (
    <main className="grid min-h-[75dvh] place-items-center bg-surface px-4 py-20">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-navy-100 text-navy-800">
          <SearchX className="size-8" aria-hidden />
        </div>
        <h1 className="mt-6 text-3xl font-bold text-navy-900">Page Not Found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The page you are looking for may have moved or does not exist. Explore our computer courses or return to the
          homepage.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild variant="accent">
            <Link href="/">
              <ArrowLeft /> Back to Home
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/courses">Browse Courses</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
