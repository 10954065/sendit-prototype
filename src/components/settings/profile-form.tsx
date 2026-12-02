"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { LIMITS } from "@/lib/constants";
import { profileUpdateSchema } from "@/lib/validation";

interface ProfileFormProps {
  initial: { username: string; displayName: string; bio: string; prompt: string; acceptingMessages: boolean; showPublicAnswers: boolean };
}

export function ProfileForm({ initial }: ProfileFormProps) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((prev) => ({ ...prev, [k]: value }));

  async function save(patch: Partial<typeof v>) {
    const parsed = profileUpdateSchema.safeParse(patch);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return false;
    }
    setErrors({});
    setSaving(true);
    const res = await api("/api/profile", { method: "PATCH", json: parsed.data });
    setSaving(false);
    if (!res.ok) {
      if (res.error?.code === "username_taken") setErrors({ username: res.error.message });
      else toast.show(res.error?.message ?? "Couldn't save", { tone: "error" });
      return false;
    }
    toast.show("Saved", { tone: "success" });
    router.refresh();
    return true;
  }

  async function toggle(k: "acceptingMessages" | "showPublicAnswers", value: boolean) {
    set(k, value);
    if (!(await save({ [k]: value }))) set(k, !value);
  }

  return (
    <div className="space-y-6">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ username: v.username, displayName: v.displayName, bio: v.bio, prompt: v.prompt });
        }}
      >
        <Field label="Display name" error={errors.displayName}>{(p) => <Input {...p} value={v.displayName} maxLength={LIMITS.displayNameMax} onChange={(e) => set("displayName", e.target.value)} />}</Field>
        <Field label="Username" hint="Changing it changes your link, and old shared links will stop working." error={errors.username}>
          {(p) => <Input {...p} value={v.username} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={24} onChange={(e) => set("username", e.target.value)} />}
        </Field>
        <Field label="Bio" hint={`${v.bio.length}/${LIMITS.bioMax}`} error={errors.bio}>{(p) => <Textarea {...p} rows={3} value={v.bio} maxLength={LIMITS.bioMax} onChange={(e) => set("bio", e.target.value)} />}</Field>
        <Field label="Send-page prompt" hint="Shown at the top of your anonymous link page" error={errors.prompt}>
          {(p) => <Input {...p} value={v.prompt} maxLength={LIMITS.promptMax} onChange={(e) => set("prompt", e.target.value)} />}
        </Field>
        <Button type="submit" loading={saving}>Save profile</Button>
      </form>
      <div className="divide-y-2 divide-line rounded-[1.5rem] border-2 border-line bg-surface px-4">
        <Switch checked={v.acceptingMessages} onChange={(c) => void toggle("acceptingMessages", c)} label="Receive anonymous messages" description="Turn off to pause your link." />
        <Switch checked={v.showPublicAnswers} onChange={(c) => void toggle("showPublicAnswers", c)} label="Show public answers on my profile" description="Off keeps every answer off your profile and Discover." />
      </div>
    </div>
  );
}
