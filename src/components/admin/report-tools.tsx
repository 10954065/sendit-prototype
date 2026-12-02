"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ v: T; label: string; disabled?: boolean }>; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={value === o.v} disabled={o.disabled} onClick={() => onChange(o.v)} className={cn("min-h-11 rounded-2xl border-2 px-3 text-sm font-bold disabled:opacity-40", value === o.v ? "border-ink bg-ink text-bg" : "border-line")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ResolveReportForm({ reportId, isAdmin, hasOwner }: { reportId: string; isAdmin: boolean; hasOwner: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [content, setContent] = useState<"dismiss" | "hide" | "remove" | "restore">("remove");
  const [user, setUser] = useState<"none" | "warn" | "suspend" | "ban">("none");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <section className="space-y-4 rounded-[1.5rem] border-2 border-ink bg-surface p-5">
      <h2 className="font-display text-lg font-extrabold">Decision</h2>
      <Choice label="Content" value={content} onChange={setContent} options={[{ v: "remove", label: "Remove" }, { v: "hide", label: "Hide" }, { v: "restore", label: "Restore" }, { v: "dismiss", label: "Dismiss" }]} />
      {hasOwner ? (
        <>
          <p className="text-sm font-bold">Account action</p>
          <Choice label="Account action" value={user} onChange={setUser} options={[{ v: "none", label: "None" }, { v: "warn", label: "Warn" }, { v: "suspend", label: "Suspend" }, { v: "ban", label: "Ban", disabled: !isAdmin }]} />
        </>
      ) : <p className="text-xs text-muted">Anonymous message senders are never penalised from the recipient queue. Use the audited sender lookup if a safety investigation requires it.</p>}
      <Field label="Note (recorded in audit log)">{(p) => <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} />}</Field>
      <Button block variant="dark" loading={loading} disabled={note.trim().length < 3} onClick={async () => {
        setLoading(true);
        const res = await api(`/api/admin/reports/${reportId}`, { method: "PATCH", json: { content, user, note } });
        setLoading(false);
        if (!res.ok) return toast.show(res.error?.message ?? "Failed", { tone: "error" });
        toast.show("Report resolved", { tone: "success" });
        router.push("/admin/reports");
        router.refresh();
      }} data-testid="resolve-report">Resolve report</Button>
    </section>
  );
}

export function SenderLookup({ messageId }: { messageId: string }) {
  const [justification, setJustification] = useState("");
  const [result, setResult] = useState<null | { senderType: string; account: { username: string; status: string } | null; consent: { choice: string; version: string } | null }>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <section className="space-y-3 rounded-[1.5rem] border-2 border-danger/60 bg-surface p-5">
      <h2 className="font-display text-lg font-extrabold">Sender identity (break-glass)</h2>
      <p className="text-sm text-muted">Only for credible safety threats or valid legal requests. Your name, time and justification are permanently audit-logged. IPs and device data are never shown.</p>
      {result ? (
        <div className="rounded-2xl bg-surface-2 p-3 text-sm">
          <p>Sender type: <strong>{result.senderType}</strong></p>
          {result.account ? <p>Account: <strong>@{result.account.username}</strong> ({result.account.status})</p> : <p>No account (guest or deleted).</p>}
          {result.consent ? <p>Consent: {result.consent.choice} (v{result.consent.version})</p> : null}
        </div>
      ) : (
        <>
          <Field label="Justification (min. 20 characters)" error={error}>{(p) => <Textarea {...p} value={justification} onChange={(e) => setJustification(e.target.value)} rows={3} maxLength={500} />}</Field>
          <Button variant="danger" block loading={loading} disabled={justification.trim().length < 20} onClick={async () => {
            setLoading(true);
            const res = await api<NonNullable<typeof result>>("/api/admin/sender-lookup", { method: "POST", json: { messageId, justification } });
            setLoading(false);
            if (!res.ok || !res.data) return setError(res.error?.message ?? "Lookup failed");
            setResult(res.data);
          }}>Reveal sender account</Button>
        </>
      )}
    </section>
  );
}
