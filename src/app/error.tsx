"use client";

import { useEffect } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("page_error", error.digest ?? error.message);
  }, [error]);
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-safe text-center">
      <LogoMark size={72} className="rotate-6" />
      <h1 className="mt-6 text-3xl font-extrabold">Something went sideways</h1>
      <p className="mt-2 max-w-sm text-muted">It&apos;s us, not you. Try again — if it keeps happening, check your connection.</p>
      {error.digest ? <p className="mt-2 text-xs text-muted">Ref: {error.digest}</p> : null}
      <Button className="mt-8" size="lg" onClick={reset}>Try again</Button>
    </main>
  );
}
