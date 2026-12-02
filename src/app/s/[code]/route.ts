import { NextResponse, type NextRequest } from "next/server";
import { resolveLinkCode } from "@/server/services/profiles";

/** Short, revocable link: /s/abc1234 → /send/username */
export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const username = await resolveLinkCode(code.toLowerCase());
  const url = req.nextUrl.clone();
  url.search = "";
  if (!username) {
    url.pathname = "/";
    return NextResponse.redirect(url, 302);
  }
  url.pathname = `/send/${username}`;
  url.searchParams.set("src", req.nextUrl.searchParams.get("src") ?? "short");
  return NextResponse.redirect(url, 302);
}
