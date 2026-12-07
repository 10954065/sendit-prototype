import { appUrl } from "@/server/env";
import { sitePreviewImage } from "@/server/og/share-cards";

/** Link preview for lowkie.link and every page that has no preview of its own. */
export async function GET() {
  return sitePreviewImage(new URL(appUrl()).host);
}
