import { NextResponse, type NextRequest } from "next/server";
import { findOpenPromptByCode } from "@/server/services/prompts";

/** Post link: /p/abc1234 → the owner's send page with that post as the question. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const prompt = await findOpenPromptByCode(code.toLowerCase());
  const url = req.nextUrl.clone();
  url.search = "";
  if (!prompt) {
    url.pathname = "/";
    return NextResponse.redirect(url, 302);
  }
  url.pathname = `/send/${prompt.username}`;
  url.searchParams.set("p", prompt.code);
  url.searchParams.set("src", req.nextUrl.searchParams.get("src") ?? "post");
  return NextResponse.redirect(url, 302);
}
