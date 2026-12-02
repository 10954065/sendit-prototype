"use client";

import { ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function SensitiveReveal({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  if (shown) return <>{children}</>;
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <ShieldAlert className="size-8" aria-hidden="true" />
      <p className="font-bold">This message may contain hurtful or sensitive content.</p>
      <p className="text-sm opacity-80">You don&apos;t have to read it. You can report or block without opening it.</p>
      <Button size="sm" variant="dark" onClick={() => setShown(true)}>Show message</Button>
    </div>
  );
}
