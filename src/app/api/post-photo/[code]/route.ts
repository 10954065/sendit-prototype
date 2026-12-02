import { getPublicPromptPhoto } from "@/server/services/post-photos";

/** Public photo for an open post. Cached briefly so a closed or removed post stops showing it within minutes. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const photo = await getPublicPromptPhoto(code.toLowerCase());
  if (!photo) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
