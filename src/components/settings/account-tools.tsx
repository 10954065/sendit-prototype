"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { passwordSchema } from "@/lib/validation";

export function ChangePassword() {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const currentPassword = String(fd.get("current") ?? "");
    const parsed = passwordSchema.safeParse(String(fd.get("next") ?? ""));
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Invalid password");
    setLoading(true);
    const { error: err } = await authClient.changePassword({ currentPassword, newPassword: parsed.data, revokeOtherSessions: true });
    setLoading(false);
    if (err) return setError(err.message ?? "Couldn't change password");
    setError(null);
    form.reset();
    toast.show("Password changed. Other devices were signed out.", { tone: "success" });
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <Field label="Current password">{(p) => <PasswordInput {...p} name="current" autoComplete="current-password" />}</Field>
      <Field label="New password" hint="8+ characters with letters and numbers" error={error}>{(p) => <PasswordInput {...p} name="next" autoComplete="new-password" />}</Field>
      <Button type="submit" variant="dark" loading={loading}>Change password</Button>
    </form>
  );
}

export function ResendVerification({ email }: { email: string }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  return (
    <Button size="sm" variant="soft" loading={loading} onClick={async () => {
      setLoading(true);
      const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/settings/account" });
      setLoading(false);
      toast.show(error ? "Couldn't send right now" : "Verification email sent", { tone: error ? "error" : "success" });
    }}>Send verification email</Button>
  );
}

export function AppealForm({ actionId }: { actionId: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setLoading(true);
      const res = await api("/api/appeals", { method: "POST", json: { message, ...(actionId ? { moderationActionId: actionId } : {}) } });
      setLoading(false);
      if (!res.ok) return toast.show(res.error?.message ?? "Couldn't submit appeal", { tone: "error" });
      toast.show("Appeal submitted. A person will review it.", { tone: "success" });
      setMessage("");
      router.refresh();
    }}>
      <Field label="Tell us why this decision should be reviewed" hint="At least 10 characters">
        {(p) => <Textarea {...p} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4} />}
      </Field>
      <Button type="submit" variant="dark" loading={loading} disabled={message.trim().length < 10}>Submit appeal</Button>
    </form>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function remove() {
    setLoading(true);
    const res = await api("/api/account", { method: "DELETE", json: { password, confirm } });
    setLoading(false);
    if (!res.ok) return setError(res.error?.message ?? "Couldn't delete account");
    router.replace("/?deleted=1");
    router.refresh();
  }
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete your account?" description="This permanently deletes your profile, inbox, answers and settings. It can't be undone.">
        <div className="space-y-3">
          <Field label="Your password">{(p) => <PasswordInput {...p} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />}</Field>
          <Field label='Type "DELETE" to confirm' error={error}>{(p) => <Input {...p} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" />}</Field>
          <Button variant="danger" block loading={loading} disabled={confirm !== "DELETE" || !password} onClick={remove}>Permanently delete</Button>
        </div>
      </Sheet>
    </>
  );
}
