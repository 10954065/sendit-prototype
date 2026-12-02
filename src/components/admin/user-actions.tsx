"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

type Decision = "warn" | "suspend" | "ban" | "reinstate";

export function UserActions({ userId, username, status, isAdmin }: { userId: string; username: string; status: string; isAdmin: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const options: Decision[] = status === "active" ? ["warn", "suspend", ...(isAdmin ? (["ban"] as const) : [])] : ["reinstate"];
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {options.map((d) => (
          <Button key={d} size="sm" variant={d === "ban" ? "danger" : d === "reinstate" ? "lime" : "soft"} onClick={() => setDecision(d)} className="capitalize">{d}</Button>
        ))}
      </div>
      <Sheet open={decision !== null} onClose={() => setDecision(null)} title={`${decision ?? ""} @${username}`} description="The user is notified and can appeal. This is recorded in the audit log.">
        <div className="space-y-3">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (min. 5 characters)" maxLength={500} aria-label="Reason" />
          <Button block variant="dark" loading={loading} disabled={reason.trim().length < 5} onClick={async () => {
            setLoading(true);
            const res = await api(`/api/admin/users/${userId}`, { method: "PATCH", json: { decision, reason } });
            setLoading(false);
            if (!res.ok) return toast.show(res.error?.message ?? "Failed", { tone: "error" });
            toast.show("Done", { tone: "success" });
            setDecision(null);
            setReason("");
            router.refresh();
          }}>Confirm</Button>
        </div>
      </Sheet>
    </>
  );
}
