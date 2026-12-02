"use client";

import { Share, SquarePlus } from "lucide-react";
import { useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { usePwa } from "./pwa-provider";

/** iOS has no install API, so we teach the real Safari flow. */
export function IosInstallSteps({ nonSafari }: { nonSafari: boolean }) {
  return (
    <div className="space-y-4">
      {nonSafari ? (
        <p className="rounded-2xl bg-coral-soft p-3 text-sm font-semibold">
          On iPhone, apps can only be added to the Home Screen from <strong>Safari</strong>. Open this page in Safari first.
        </p>
      ) : null}
      <ol className="space-y-3 text-[15px]">
        <li className="flex gap-3"><Step n={1} /> Open Lowkie in <strong>Safari</strong>.</li>
        <li className="flex gap-3"><Step n={2} /> <span>Tap the <strong>Share</strong> button <Share className="inline size-4 align-[-2px]" aria-label="Share icon" /> in the toolbar.</span></li>
        <li className="flex gap-3"><Step n={3} /> <span>Scroll and choose <strong>Add to Home Screen</strong> <SquarePlus className="inline size-4 align-[-2px]" aria-label="Add icon" />.</span></li>
        <li className="flex gap-3"><Step n={4} /> Check the name says <strong>Lowkie</strong>.</li>
        <li className="flex gap-3"><Step n={5} /> Tap <strong>Add</strong>. Lowkie appears on your Home Screen.</li>
      </ol>
      <p className="text-sm text-muted">
        Heads up: on iPhone, installed web apps can&apos;t show install banners and some features (like background notifications) depend on your iOS version.
      </p>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-lime text-sm font-extrabold text-[#16121F]">{n}</span>;
}

/**
 * Contextual, dismissible install card. Never a blocking modal; snoozes for 14
 * days on "Not now"; hidden when already installed or unsupported.
 */
export function InstallCard({ force = false }: { force?: boolean }) {
  const pwa = usePwa();
  const [iosOpen, setIosOpen] = useState(false);
  const supported = pwa.canPromptInstall || pwa.needsIosInstructions;
  if (pwa.isStandalone || !supported || (pwa.installSnoozed && !force)) return null;

  return (
    <section aria-label="Install Lowkie" className="flex items-center gap-4 rounded-[1.75rem] border-2 border-ink bg-lime p-4 text-[#16121F]">
      <LogoMark size={52} />
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg font-extrabold leading-tight">Get the Lowkie app</h2>
        <p className="text-sm font-medium">Open your inbox in one tap — full screen, no browser bars.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {pwa.canPromptInstall ? (
            <Button size="sm" variant="dark" onClick={() => void pwa.promptInstall()}>Install app</Button>
          ) : (
            <Button size="sm" variant="dark" onClick={() => setIosOpen(true)}>How to install</Button>
          )}
          {!force ? <Button size="sm" variant="ghost" className="text-[#16121F]" onClick={pwa.snoozeInstall}>Not now</Button> : null}
        </div>
      </div>
      <Sheet open={iosOpen} onClose={() => setIosOpen(false)} title="Add Lowkie to your Home Screen">
        <IosInstallSteps nonSafari={pwa.isIosNonSafari} />
      </Sheet>
    </section>
  );
}
