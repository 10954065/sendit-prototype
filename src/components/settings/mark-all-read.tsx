"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useCounts } from "@/components/shell/realtime";
import { api } from "@/lib/api-client";

export function MarkAllRead() {
  const router = useRouter();
  const counts = useCounts();
  const [loading, setLoading] = useState(false);
  return (
    <Button size="sm" variant="soft" loading={loading} onClick={async () => {
      setLoading(true);
      await api("/api/notifications", { method: "POST" });
      setLoading(false);
      counts.refresh();
      router.refresh();
    }}>Mark all read</Button>
  );
}
