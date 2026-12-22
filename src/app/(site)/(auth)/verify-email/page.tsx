"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/http";

function VerifyEmailInner() {
  const sp = useSearchParams();
  const token = sp.get("token") ?? "";
  const [state, setState] = useState<"loading" | "ok" | "err">(token ? "loading" : "err");
  const [message, setMessage] = useState(token ? "Verifying your email…" : "Verification token is missing.");

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiFetch("/api/auth/verify-email", { method: "POST", json: { token } }).then((res) => {
      if (!active) return;
      if (res.success) {
        setState("ok");
        setMessage("Your email address has been verified.");
      } else {
        setState("err");
        setMessage(res.error.message);
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="rounded-3xl border bg-white p-8 text-center shadow-lift">
      {state === "loading" && <LoaderCircle className="mx-auto size-10 animate-spin text-royal-600" />}
      {state === "ok" && <CheckCircle2 className="mx-auto size-10 text-green-700" />}
      {state === "err" && <AlertCircle className="mx-auto size-10 text-red-600" />}
      <h1 className="mt-4 text-2xl font-bold text-navy-900">Email Verification</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild variant="accent">
          <Link href="/student/dashboard">Go to Dashboard</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Sign In</Link>
        </Button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <section className="bg-surface py-16 sm:py-24">
      <div className="container-page mx-auto max-w-md">
        <Suspense
          fallback={
            <div className="rounded-3xl border bg-white p-8 text-center shadow-lift">
              <LoaderCircle className="mx-auto size-8 animate-spin text-royal-600" />
            </div>
          }
        >
          <VerifyEmailInner />
        </Suspense>
      </div>
    </section>
  );
}
