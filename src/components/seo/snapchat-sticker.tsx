import { appUrl } from "@/server/env";

/**
 * Snapchat's web share reads these to put a sticker card on the camera, with the link
 * attached as a tappable pill (https://developers.snap.com/snap-kit/creative-kit/web).
 * Snap documents them as property= tags, which Next's metadata API can't emit, so they're
 * rendered here and React hoists them into <head>.
 */
export function SnapchatSticker({ kind, id, theme }: { kind: "reply" | "post" | "profile" | "answer"; id: string; theme?: string | null }) {
  const query = theme ? `?t=${encodeURIComponent(theme)}` : "";
  return <meta property="snapchat:sticker" content={`${appUrl()}/api/sticker/${kind}/${encodeURIComponent(id)}${query}`} />;
}
