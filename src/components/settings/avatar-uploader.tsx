"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { decodePhoto, drawScaled, encodeForUpload, PhotoError } from "@/lib/image/photo";

const AVATAR_EDGE = 256;

/** Square-crops on-device to 256px before upload (fast on mobile data); the server re-encodes again. */
async function prepareAvatar(file: File): Promise<Blob> {
  const photo = await decodePhoto(file);
  try {
    return await encodeForUpload(drawScaled(photo, AVATAR_EDGE, "square"));
  } finally {
    photo.release();
  }
}

type Props = {
  initialUrl: string | null;
  name: string;
  /** Compact: just the avatar with a camera badge (Me page). Full: avatar plus buttons (Settings). */
  variant?: "full" | "compact";
  size?: number;
};

export function AvatarUploader({ initialUrl, name, variant = "full", size }: Props) {
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [isBusy, setIsBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setIsBusy(true);
    try {
      const blob = await prepareAvatar(file);
      const form = new FormData();
      form.append("avatar", blob, blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg");
      const res = await fetch("/api/profile/avatar", { method: "POST", body: form, credentials: "same-origin" });
      const body = (await res.json().catch(() => null)) as { data?: { avatarUrl: string }; error?: { message: string } } | null;
      if (!res.ok || !body?.data) throw new Error(body?.error?.message ?? "Upload failed. Check your connection and try again.");
      setUrl(body.data.avatarUrl);
      toast.show("Looking good ✨", { tone: "success" });
      router.refresh();
    } catch (e) {
      const message = e instanceof PhotoError || e instanceof Error ? e.message : "Upload failed";
      toast.show(message, { tone: "error" });
    } finally {
      setIsBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function handleRemove() {
    setIsBusy(true);
    const res = await api("/api/profile/avatar", { method: "DELETE" });
    setIsBusy(false);
    if (!res.ok) return toast.show(res.error?.message ?? "Couldn't remove your photo", { tone: "error" });
    setUrl(null);
    router.refresh();
  }

  const fileInput = (
    <input ref={input} type="file" accept="image/*" className="sr-only" id={`avatar-input-${variant}`} data-testid="avatar-input" onChange={(e) => void handleFile(e.target.files?.[0])} />
  );

  if (variant === "compact") {
    const px = size ?? 72;
    return (
      <div className="relative shrink-0" style={{ width: px, height: px }}>
        {fileInput}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={isBusy}
          aria-label={url ? "Change profile photo" : "Add profile photo"}
          className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/60"
        >
          <Avatar src={url} name={name} size={px} className={isBusy ? "opacity-60" : undefined} />
          <span className="absolute -bottom-1 -right-1 inline-flex size-8 items-center justify-center rounded-full border-2 border-ink bg-lime text-[#16121F] shadow-pop transition-transform group-hover:scale-105 group-active:scale-95">
            <Camera className="size-4" aria-hidden="true" />
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      {fileInput}
      <Avatar src={url} name={name} size={size ?? 80} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="dark" loading={isBusy} onClick={() => input.current?.click()}><Camera className="size-4" /> {url ? "Change photo" : "Add photo"}</Button>
        {url ? <Button size="sm" variant="ghost" onClick={handleRemove} disabled={isBusy}><Trash2 className="size-4" /> Remove</Button> : null}
      </div>
    </div>
  );
}
