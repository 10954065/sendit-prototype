"use client";

export type ShareChannel =
  | "download" | "native" | "whatsapp" | "copy_link" | "instagram_export"
  | "snapchat_export" | "tiktok_export" | "x" | "facebook" | "telegram" | "sms";

export function trackShare(payload: { target: "answer" | "profile" | "link" | "prompt"; channel: ShareChannel; answerId?: string }): void {
  void fetch("/api/shares", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
    credentials: "same-origin",
  }).catch(() => undefined);
}

export function canNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

export function canShareFiles(file: File): boolean {
  try {
    return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** Returns "shared", "cancelled" (user closed the sheet) or "unsupported". Never claims a post happened. */
export async function nativeShare(data: ShareData): Promise<"shared" | "cancelled" | "unsupported"> {
  if (!canNativeShare()) return "unsupported";
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    return (error as DOMException)?.name === "AbortError" ? "cancelled" : "unsupported";
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Post on X; without a url it posts just the text. */
export function xUrl(text: string, url?: string | null): string {
  const base = `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
  return url ? `${base}&url=${encodeURIComponent(url)}` : base;
}

export function facebookUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

/**
 * Snapchat's Creative Kit for Web link (what Snap's own share button opens): on a phone it
 * opens Snapchat's camera with the page's sticker card and the link attached as a tappable
 * pill, like sharing from X. On a computer it shows a Snapcode to scan with the phone.
 * Snapchat reads og:title / og:site_name / snapchat:sticker from the shared page.
 */
export function snapchatUrl(url: string): string {
  return `https://snapchat.com/scan?attachmentUrl=${encodeURIComponent(url)}`;
}

export function telegramUrl(text: string, url: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/** Phones and tablets, where app links (snapchat.com/scan, wa.me) jump straight into the app. */
export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android|iphone|ipad|ipod|mobile|silk|kindle|opera mini/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent));
}

/** Snapchat camera with the link attached. Same behaviour as Snap's share button: same tab on phones, a popup on computers. */
export function openSnapchat(url: string): void {
  const target = snapchatUrl(url);
  if (isMobileDevice()) {
    window.location.href = target;
    return;
  }
  window.open(target, "_blank", "noopener,noreferrer,width=769,height=700");
}

/** Opens the phone's texting app with the message filled in (works on iOS and Android). */
export function smsUrl(text: string): string {
  return `sms:?&body=${encodeURIComponent(text)}`;
}

export type StoryApp = "instagram" | "snapchat" | "tiktok";

/**
 * One-tap share to a story app, the way NGL does it on the web: the link goes to the
 * clipboard (for the link sticker) and the image goes straight to the phone's share menu,
 * where Instagram Stories, Snapchat and TikTok are listed. Call it directly from the tap
 * handler with nothing awaited before it, or iOS refuses to open the share menu.
 */
export function shareImageToApp(file: File, link: string | null): Promise<"shared" | "cancelled" | "unsupported"> {
  if (link) void copyText(link);
  if (!canShareFiles(file)) return Promise.resolve("unsupported");
  return nativeShare({ files: [file] });
}

export function haptic(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* unsupported (e.g. iOS) */
  }
}
