"use client";

import { Copy, Lock, Trash2, Unlock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { copyText, trackShare } from "@/lib/share";
import { publicAppUrl } from "@/lib/utils";

export function PostActions({ id, code, text, active }: { id: string; code: string; text: string; active: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const link = `${publicAppUrl()}/p/${code}`;

  async function copy() {
    if (await copyText(`${text} 👀 Reply anonymously: ${link}`)) {
      trackShare({ target: "prompt", channel: "copy_link" });
      toast.show("Post + link copied", { tone: "success" });
    }
  }
  async function toggle() {
    setBusy(true);
    const res = await api(`/api/prompts/${id}`, { method: "PATCH", json: { active: !active } });
    setBusy(false);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't update", { tone: "error" });
    toast.show(active ? "Closed — the link stops taking replies" : "Reopened", { tone: "success" });
    router.refresh();
  }
  async function remove() {
    setBusy(true);
    const res = await api(`/api/prompts/${id}`, { method: "DELETE" });
    setBusy(false);
    setConfirm(false);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't delete", { tone: "error" });
    toast.show("Post deleted. Replies stay in your inbox.");
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="dark" onClick={copy} disabled={!active}><Copy className="size-4" /> Copy link</Button>
      <Button size="sm" variant="soft" onClick={toggle} loading={busy}>{active ? <Lock className="size-4" /> : <Unlock className="size-4" />} {active ? "Close" : "Reopen"}</Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirm(true)} aria-label="Delete post"><Trash2 className="size-4" /></Button>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete this post?" description="The link stops working. Replies you already got stay in your inbox.">
        <div className="flex gap-2">
          <Button variant="soft" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button variant="danger" onClick={remove} loading={busy}>Delete</Button>
        </div>
      </Sheet>
    </div>
  );
}
