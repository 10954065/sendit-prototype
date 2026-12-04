"use client";

import { Archive, ArchiveRestore, Ban, Flag, Pin, PinOff, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ReportSheet } from "@/components/moderation/report-sheet";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useCounts } from "@/components/shell/realtime";
import { markGone } from "@/lib/inbox-local";
import { api } from "@/lib/api-client";

export function MessageActions({ id, pinned, archived }: { id: string; pinned: boolean; archived: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const counts = useCounts();
  const [busy, setBusy] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "block" | null>(null);

  async function act(action: "pin" | "unpin" | "archive" | "unarchive") {
    setBusy(action);
    const res = await api(`/api/inbox/${id}`, { method: "PATCH", json: { action } });
    setBusy(null);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't update", { tone: "error" });
    toast.show({ pin: "Pinned", unpin: "Unpinned", archive: "Archived", unarchive: "Moved to inbox" }[action], { tone: "success" });
    router.refresh();
  }

  async function remove() {
    setBusy("delete");
    const res = await api(`/api/inbox/${id}`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't delete", { tone: "error" });
    markGone(id);
    counts.refresh();
    toast.show("Message deleted");
    router.replace("/inbox");
    router.refresh();
  }

  async function block() {
    setBusy("block");
    const res = await api(`/api/inbox/${id}/block`, { method: "POST" });
    setBusy(null);
    setConfirm(null);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't block", { tone: "error" });
    toast.show("Blocked. They can't send you messages anymore.", { tone: "success" });
  }

  const item = "flex h-11 min-w-11 shrink-0 items-center whitespace-nowrap [&_svg]:shrink-0 justify-center gap-1.5 rounded-full border-2 border-line px-3 text-sm font-bold hover:border-ink/40 disabled:opacity-50";
  return (
    <>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="toolbar" aria-label="Message actions">
        <button type="button" className={item} onClick={() => act(pinned ? "unpin" : "pin")} disabled={Boolean(busy)}>
          {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />} {pinned ? "Unpin" : "Pin"}
        </button>
        <button type="button" className={item} onClick={() => act(archived ? "unarchive" : "archive")} disabled={Boolean(busy)}>
          {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} {archived ? "Unarchive" : "Archive"}
        </button>
        <button type="button" className={item} onClick={() => setReportOpen(true)} data-testid="report-open"><Flag className="size-4" /> Report</button>
        <button type="button" className={item} onClick={() => setConfirm("block")} data-testid="block-open"><Ban className="size-4" /> Block sender</button>
        <button type="button" className={`${item} text-danger`} onClick={() => setConfirm("delete")}><Trash2 className="size-4" /> Delete</button>
      </div>
      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} targetType="message" targetId={id} />
      <Sheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "block" ? "Block this sender?" : "Delete this message?"}
        description={confirm === "block" ? "They won't be able to message you again. You'll never see who they are, and they won't be told." : "This removes it from your inbox for good."}
      >
        <div className="flex gap-2">
          <Button variant="soft" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="danger" loading={busy === "block" || busy === "delete"} onClick={confirm === "block" ? block : remove} data-testid="confirm-action">
            {confirm === "block" ? "Block" : "Delete"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
