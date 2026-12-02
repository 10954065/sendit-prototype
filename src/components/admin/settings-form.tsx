"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

export interface PlatformSettingsView {
  registrationOpen: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  messageMaxLength: number;
  guestMessagesEnabled: boolean;
  aiEnabled: boolean;
  aiModerationEnabled: boolean;
  aiModel: string;
  aiModerationModel: string;
  aiDailyBudgetUsd: number;
  brandTagline: string;
}

export function SettingsForm({ initial, aiConfigured }: { initial: PlatformSettingsView; aiConfigured: boolean }) {
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof PlatformSettingsView>(k: K, v: PlatformSettingsView[K]) => setS((p) => ({ ...p, [k]: v }));
  return (
    <form className="space-y-6" onSubmit={async (e) => {
      e.preventDefault();
      setSaving(true);
      const res = await api("/api/admin/settings", { method: "PUT", json: s });
      setSaving(false);
      toast.show(res.ok ? "Settings saved" : res.error?.message ?? "Failed", { tone: res.ok ? "success" : "error" });
    }}>
      <section className="divide-y-2 divide-line rounded-[1.5rem] border-2 border-line bg-surface px-4">
        <Switch checked={s.registrationOpen} onChange={(v) => set("registrationOpen", v)} label="Registration open" />
        <Switch checked={s.guestMessagesEnabled} onChange={(v) => set("guestMessagesEnabled", v)} label="Guest messages" description="Allow people without accounts to send" />
        <Switch checked={s.maintenanceMode} onChange={(v) => set("maintenanceMode", v)} label="Maintenance mode" description="Pauses message sending platform-wide" />
      </section>
      <Field label="Maintenance message">{(p) => <Input {...p} value={s.maintenanceMessage} maxLength={200} onChange={(e) => set("maintenanceMessage", e.target.value)} />}</Field>
      <Field label="Max message length (50 to 1000)">{(p) => <Input {...p} type="number" min={50} max={1000} value={s.messageMaxLength} onChange={(e) => set("messageMaxLength", Number(e.target.value))} />}</Field>
      <Field label="Brand tagline">{(p) => <Input {...p} value={s.brandTagline} maxLength={80} onChange={(e) => set("brandTagline", e.target.value)} />}</Field>
      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold">AI (Groq)</h2>
        {!aiConfigured ? <p className="rounded-2xl bg-coral-soft p-3 text-sm font-semibold">GROQ_API_KEY is not set on the server, so AI features use fallbacks.</p> : null}
        <div className="divide-y-2 divide-line rounded-[1.5rem] border-2 border-line bg-surface px-4">
          <Switch checked={s.aiEnabled} onChange={(v) => set("aiEnabled", v)} label="AI features enabled" />
          <Switch checked={s.aiModerationEnabled} onChange={(v) => set("aiModerationEnabled", v)} label="AI-assisted moderation" description="Flags only. Never penalises accounts." />
        </div>
        <Field label="Model (blank = default openai/gpt-oss-20b)">{(p) => <Input {...p} value={s.aiModel} maxLength={80} onChange={(e) => set("aiModel", e.target.value)} placeholder="openai/gpt-oss-20b" />}</Field>
        <Field label="Moderation model (blank = default)">{(p) => <Input {...p} value={s.aiModerationModel} maxLength={80} onChange={(e) => set("aiModerationModel", e.target.value)} placeholder="openai/gpt-oss-20b" />}</Field>
        <Field label="Daily AI budget (USD, estimated)">{(p) => <Input {...p} type="number" min={0} step={0.5} value={s.aiDailyBudgetUsd} onChange={(e) => set("aiDailyBudgetUsd", Number(e.target.value))} />}</Field>
      </section>
      <Button type="submit" variant="dark" loading={saving}>Save settings</Button>
    </form>
  );
}

export function RoleForm() {
  const toast = useToast();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<"admin" | "moderator" | "none">("moderator");
  const [loading, setLoading] = useState(false);
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => {
      e.preventDefault();
      setLoading(true);
      const res = await api("/api/admin/roles", { method: "PUT", json: { username, role } });
      setLoading(false);
      toast.show(res.ok ? `Role updated for @${username}` : res.error?.message ?? "Failed", { tone: res.ok ? "success" : "error" });
    }}>
      <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" aria-label="Username" className="sm:flex-1" />
      <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} aria-label="Role" className="h-12 rounded-2xl border-2 border-line bg-surface px-3 font-bold">
        <option value="moderator">Moderator</option>
        <option value="admin">Admin</option>
        <option value="none">Remove role</option>
      </select>
      <Button type="submit" variant="dark" loading={loading} disabled={username.length < 3}>Apply</Button>
    </form>
  );
}
