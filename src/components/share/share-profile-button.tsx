"use client";

import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { copyText, nativeShare, trackShare } from "@/lib/share";
import { publicAppUrl } from "@/lib/utils";

export function ShareProfileButton({ username, displayName }: { username: string; displayName: string }) {
  const toast = useToast();
  async function share() {
    const url = `${publicAppUrl()}/u/${username}?src=profile_share`;
    const r = await nativeShare({ title: `${displayName} on Lowkie`, text: `Check out ${displayName} on Lowkie 👀`, url });
    if (r === "shared") return trackShare({ target: "profile", channel: "native" });
    if (r === "unsupported" && (await copyText(url))) {
      trackShare({ target: "profile", channel: "copy_link" });
      toast.show("Profile link copied", { tone: "success" });
    }
  }
  return (
    <Button variant="outline" size="lg" block onClick={share} data-testid="share-profile">
      <Share2 className="size-4" /> Share profile
    </Button>
  );
}
