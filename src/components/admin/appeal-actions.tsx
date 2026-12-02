"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

export function AppealActions({ appealId, canResolve }: { appealId: string; canResolve: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  if (!canResolve) return <p className="text-sm text-muted">Only admins can resolve appeals.</p>;
  async function resolve(decision: "upheld" | "overturned") {
    setLoading(decision);
    const res = await api(`/api/admin/appeals/${appealId}`, { method: "PATCH", json: { decision, note } });
    setLoading(null);
    if (!res.ok) return toast.show(res.error?.message ?? "Failed", { tone: "error" });
    toast.show("Appeal resolved", { tone: "success" });
    router.refresh();
  }
  return (
    <div className="space-y-2">
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Decision note" aria-label="Decision note" maxLength={500} />
      <div className="flex gap-2">
        <Button size="sm" variant="lime" loading={loading === "overturned"} disabled={note.trim().length < 3} onClick={() => void resolve("overturned")}>Overturn & reinstate</Button>
        <Button size="sm" variant="soft" loading={loading === "upheld"} disabled={note.trim().length < 3} onClick={() => void resolve("upheld")}>Uphold</Button>
      </div>
    </div>
  );
}
