import { ok, parseJson, route } from "@/server/api";
import { getViewer, requireApiProfile } from "@/server/auth/viewer";
import { listPublicAnswers, saveAnswer } from "@/server/services/answers";
import { findActiveProfileByUsername } from "@/server/services/profiles";
import { answerSchema } from "@/lib/validation";

/** Public feed (Discover) or a single user's public answers. */
export const GET = route(async (req) => {
  const viewer = await getViewer();
  const username = req.nextUrl.searchParams.get("username");
  const cursor = req.nextUrl.searchParams.get("cursor")?.slice(0, 120) ?? undefined;
  let userId: string | undefined;
  if (username) {
    const p = await findActiveProfileByUsername(username);
    if (!p || !p.showPublicAnswers) return ok({ items: [], nextCursor: null });
    userId = p.userId;
  }
  return ok(await listPublicAnswers({ userId, cursor, viewerId: viewer?.user.id ?? null }));
});

export const POST = route(async (req) => {
  const viewer = await requireApiProfile();
  const input = await parseJson(req, answerSchema);
  const answer = await saveAnswer(viewer.user.id, input);
  return ok({ id: answer.id, visibility: answer.visibility, theme: answer.theme, showCta: answer.showCta }, { status: 201 });
});
