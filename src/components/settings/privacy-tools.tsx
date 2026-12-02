"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

export function ClearBlocks({ count }: { count: number }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  if (count === 0) return <p className="text-sm text-muted">You haven&apos;t blocked anyone.</p>;
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm">You&apos;ve blocked <strong>{count}</strong> sender{count === 1 ? "" : "s"}. You never see who they are.</p>
      <Button size="sm" variant="soft" loading={loading} onClick={async () => {
        setLoading(true);
        const res = await api("/api/settings/blocks", { method: "DELETE" });
        setLoading(false);
        toast.show(res.ok ? "All blocks removed" : "Couldn't remove blocks", { tone: res.ok ? "success" : "error" });
        router.refresh();
      }}>Unblock all</Button>
    </div>
  );
}
