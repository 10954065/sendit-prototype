"use client";

import { Download, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IosInstallSteps } from "@/components/pwa/install-card";
import { usePwa } from "@/components/pwa/pwa-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function NotificationPrefs({ initial }: { initial: { newMessage: boolean; answerReactions: boolean; productUpdates: boolean } }) {
  const toast = useToast();
  const [prefs, setPrefs] = useState(initial);
  async function update(k: keyof typeof prefs, value: boolean) {
    setPrefs((p) => ({ ...p, [k]: value }));
    const res = await api("/api/settings/notifications", { method: "PATCH", json: { [k]: value } });
    if (!res.ok) {
      setPrefs((p) => ({ ...p, [k]: !value }));
      toast.show("Couldn't save", { tone: "error" });
    }
  }
  return (
    <div className="divide-y-2 divide-line rounded-[1.5rem] border-2 border-line bg-surface px-4">
      <Switch checked={prefs.newMessage} onChange={(v) => void update("newMessage", v)} label="New messages" description="In-app alert when someone sends you a message" />
      <Switch checked={prefs.answerReactions} onChange={(v) => void update("answerReactions", v)} label="Reactions" description="When people react to your public answers" />
      <Switch checked={prefs.productUpdates} onChange={(v) => void update("productUpdates", v)} label="Product news" description="Occasional updates about new features" />
    </div>
  );
}

export function ThemePicker({ current }: { current: "system" | "light" | "dark" }) {
  const router = useRouter();
  const [theme, setTheme] = useState(current);
  async function choose(t: typeof theme) {
    setTheme(t);
    await api("/api/settings/theme", { method: "POST", json: { theme: t } });
    router.refresh();
  }
  const opts = [
    { v: "system", label: "System", icon: Monitor },
    { v: "light", label: "Light", icon: Sun },
    { v: "dark", label: "Dark", icon: Moon },
  ] as const;
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
      {opts.map(({ v, label, icon: Icon }) => (
        <button key={v} type="button" role="radio" aria-checked={theme === v} onClick={() => void choose(v)} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl border-2 text-sm font-bold", theme === v ? "border-ink bg-ink text-bg" : "border-line")}>
          <Icon className="size-5" /> {label}
        </button>
      ))}
    </div>
  );
}

export function InstallRow() {
  const pwa = usePwa();
  const [open, setOpen] = useState(false);
  if (pwa.isStandalone) return <p className="rounded-[1.5rem] bg-lime-soft p-4 text-sm font-semibold">✅ You&apos;re using the installed Lowkie app.</p>;
  return (
    <div className="flex items-center justify-between gap-3 rounded-[1.5rem] border-2 border-line bg-surface p-4">
      <div>
        <p className="font-semibold">Install Lowkie</p>
        <p className="text-sm text-muted">Add it to your home screen for one-tap access.</p>
      </div>
      {pwa.canPromptInstall ? (
        <Button size="sm" variant="dark" onClick={() => void pwa.promptInstall()}><Download className="size-4" /> Install</Button>
      ) : (
        <Button size="sm" variant="dark" onClick={() => setOpen(true)}>How to</Button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Install Lowkie">
        {pwa.platform === "ios" ? (
          <IosInstallSteps nonSafari={pwa.isIosNonSafari} />
        ) : (
          <div className="space-y-2 text-[15px]">
            <p><strong>Android (Chrome, Edge, Samsung Internet):</strong> open the browser menu ⋮ and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
            <p><strong>Desktop Chrome / Edge:</strong> click the install icon in the address bar.</p>
            <p className="text-sm text-muted">Firefox on desktop doesn&apos;t support installing web apps, but Lowkie works fully in the browser.</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button variant="outline" block loading={loading} onClick={async () => {
      setLoading(true);
      await authClient.signOut();
      router.replace("/login");
      router.refresh();
    }}>
      <LogOut className="size-4" /> Log out
    </Button>
  );
}
