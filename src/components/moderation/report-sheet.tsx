"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { REPORT_REASONS, type ReportReason } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface ReportSheetProps {
  open: boolean;
  onClose: () => void;
  targetType: "message" | "answer" | "profile" | "prompt";
  targetId: string;
  onReported?: () => void;
}

export function ReportSheet({ open, onClose, targetType, targetId, onReported }: ReportSheetProps) {
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!reason) return;
    setLoading(true);
    const res = await api("/api/reports", { method: "POST", json: { targetType, targetId, reason, details } });
    setLoading(false);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't send report", { tone: "error" });
    toast.show("Thanks! Our safety team will review this.", { tone: "success" });
    setReason(null);
    setDetails("");
    onReported?.();
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Report" description="Reports are confidential. If you're in danger, contact local emergency services.">
      <div role="radiogroup" aria-label="Reason" className="grid grid-cols-2 gap-2">
        {REPORT_REASONS.map((r) => (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={reason === r.value}
            onClick={() => setReason(r.value)}
            className={cn("min-h-12 rounded-2xl border-2 px-3 text-left text-sm font-bold", reason === r.value ? "border-ink bg-ink text-bg" : "border-line")}
          >
            {r.label}
          </button>
        ))}
      </div>
      <Field label="Anything else? (optional)" className="mt-4">
        {(p) => <Textarea {...p} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} rows={3} />}
      </Field>
      <Button className="mt-4" block variant="danger" onClick={submit} disabled={!reason} loading={loading} data-testid="report-submit">Send report</Button>
    </Sheet>
  );
}
