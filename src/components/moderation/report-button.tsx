"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { ReportSheet } from "./report-sheet";

export function ReportButton({ targetType, targetId, label = "Report" }: { targetType: "message" | "answer" | "profile" | "prompt"; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-muted hover:bg-ink/5 hover:text-ink">
        <Flag className="size-4" /> {label}
      </button>
      <ReportSheet open={open} onClose={() => setOpen(false)} targetType={targetType} targetId={targetId} />
    </>
  );
}
