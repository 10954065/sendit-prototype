"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

/** Downscale on-device to 256×256 WebP before upload (fast on mobile data; server re-encodes again). */
async function downscale(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");
  const scale = Math.max(size / bitmap.width, size / bitmap.height);
  const w = bitmap.width * scale;
  const h = bitmap.height * scale;
  ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Encode failed"))), "image/webp", 0.85));
}

export function AvatarUploader({ initialUrl, name }: { initialUrl: string | null; name: string }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|heic|heif)$/.test(file.type)) return toast.show("Choose a PNG, JPEG or WebP image", { tone: "error" });
    setBusy(true);
    try {
      const blob = await downscale(file);
      const form = new FormData();
      form.append("avatar", blob, "avatar.webp");
      const res = await fetch("/api/profile/avatar", { method: "POST", body: form, credentials: "same-origin" });
      const body = (await res.json().catch(() => null)) as { data?: { avatarUrl: string }; error?: { message: string } } | null;
      if (!res.ok || !body?.data) throw new Error(body?.error?.message ?? "Upload failed");
      setUrl(body.data.avatarUrl);
      toast.show("Looking good ✨", { tone: "success" });
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Upload failed", { tone: "error" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    const res = await api("/api/profile/avatar", { method: "DELETE" });
    setBusy(false);
    if (res.ok) setUrl(null);
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar src={url} name={name} size={80} />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="avatar-input" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button size="sm" variant="dark" loading={busy} onClick={() => input.current?.click()}><Camera className="size-4" /> {url ? "Change photo" : "Add photo"}</Button>
        {url ? <Button size="sm" variant="ghost" onClick={remove} disabled={busy}><Trash2 className="size-4" /> Remove</Button> : null}
      </div>
    </div>
  );
}
