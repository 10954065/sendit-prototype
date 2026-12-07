# Architecture

## Overview

```
Browser / installed PWA
  │  HTML (SSR, nonce CSP)        JSON (fetch, same-origin)
  ▼                                ▼
src/proxy.ts: per-request CSP nonce, optimistic auth redirect
  │
src/app/**  (Next.js App Router)
  ├ pages: server components that call services directly
  └ api/**/route.ts: thin handlers wrapped by route() in src/server/api.ts
        (CSRF origin check · zod parsing · error envelope)
  │
src/server/services/*   business logic (no HTTP, no React), unit- and integration-tested
src/server/ai/*         Groq client, prompts, guarded feature functions
src/server/auth/*       Better Auth config + viewer guards
src/server/db/*         Drizzle schema + pooled pg client
  │
PostgreSQL (Neon in production)
```

### Layout

| Path | Responsibility |
|---|---|
| `src/app/(marketing)` | Landing page and legal pages (public chrome) |
| `src/app/(auth)` | Register, login, forgot/reset password, verify email |
| `src/app/(app)` | Authenticated app: home, inbox, posts, notifications, me, settings (`requirePageProfile`) |
| `src/app/send`, `u`, `answers`, `s`, `p` | Public, viral surfaces |
| `src/app/admin` | Staff dashboard (`requirePageRole`) |
| `src/app/api` | JSON route handlers |
| `src/components/*` | UI, grouped by feature (inbox, answer, posts, share, pwa, admin…) |
| `src/lib/*` | Code shared by server and client: validation (zod), constants, story-card layout, moderation heuristics |

Services are the only place that touches the database. Route handlers and pages call services, and services never import from `next/*` request APIs. That is why integration tests can drive them directly against a real Postgres.

## Request handling

`route(handler)` in `src/server/api.ts`:

1. For `POST`/`PUT`/`PATCH`/`DELETE`, it requires a same-origin `Origin` header (or `Sec-Fetch-Site: same-origin`). This is the CSRF defence for cookie-authenticated JSON endpoints.
2. It runs the handler, which validates input with zod schemas from `src/lib/validation.ts`.
3. It maps `ApiError` to its status, zod errors to 422, and anything else to a generic 500. Error details are logged on the server and never returned to the client.

Every response uses `{ success, data, error }`.

## Authentication

Better Auth with email and password, configured in `src/server/auth/auth.ts`:

- Sessions last 30 days, with a 5-minute signed cookie cache. Cookies are `httpOnly`, `SameSite=Lax`, and `Secure` on HTTPS.
- Rate limiting is stored in the database (the `auth_rate_limits` table), so it works across serverless instances.
- Email verification is required **only when `RESEND_API_KEY` is set**. Without email, verification links are logged in development.
- Hooks block sign-up when registration is closed, and block session creation for banned accounts.
- `src/server/auth/viewer.ts` resolves `{ user, profile, role }` once per request (React `cache`). It provides page guards (redirect) and API guards (throw `ApiError`). Suspended users can read but not send, answer or post.

## Messaging pipeline (`src/server/services/messages.ts`)

1. Check platform settings (maintenance mode, guest switch, maximum length).
2. Resolve the recipient. It must be active, onboarded and accepting messages, and senders can't message themselves.
3. Verify the **compose token**, an HMAC-signed timestamp embedded in the send page. This defeats bots that POST directly or submit instantly.
4. Resolve consent: guests are always anonymous; Reveal-Eligible needs explicit confirmation.
5. Enforce rate limits in one round trip (`enforceAll`): burst, hourly and per-recipient limits per phone (the `lowkie_did` cookie) or, without one, per IP; a high per-IP backstop for everyone; and per user. Then check blocks, idempotency (a scoped nonce) and duplicate content.
6. Screen the text with heuristics, which can blur it.
7. Run one **transaction** that inserts the message, the private sender row, the consent row (registered senders only), the referral event and the notification.
8. Call `after()`, which runs AI moderation after the response has been sent. A *high* verdict holds the message and files an automatic report for **human** review. Automated checks never penalise accounts.

## Posts (prompts)

`prompts` rows carry a short `code`. `/p/<code>` redirects to `/send/<username>?p=<code>`, and the send page shows the post as its headline. Messages store `prompt_id` plus a `prompt_text` snapshot, so a reply keeps its context even if the post is deleted. `/api/og/prompt/<code>` renders the link-preview image that WhatsApp and other apps show when the link is shared.

## Story cards

`src/lib/story-card/layout.ts` is **pure** layout maths: word wrapping, fitting the largest font size that fits, and safe areas for the Instagram and Snapchat overlays (top and bottom 250px). It is unit-tested with a fake text measurer. `render.ts` draws onto a 1080×1920 canvas using the app's self-hosted fonts and the vector logo paths. The live preview and the export use the same renderer, so what users see is what they share.

## Realtime

`src/components/shell/realtime.tsx` defines a `RealtimeProvider` interface. V1 ships a **polling** provider: `/api/inbox/unread-count` every 25 seconds, only while the tab is visible and online. A WebSocket or push provider can replace it without changing any consumers.

## Notifications

`src/server/services/notifications.ts` routes every notification through a list of `NotificationChannel`s. V1 registers the in-app channel only. To add Web Push, implement `NotificationChannel.deliver` (store subscriptions and send with VAPID) and append it to `channels`. `notification_preferences.push_enabled` already exists. Ask for push permission only after a meaningful action, never on page load.

## AI (`src/server/ai`)

- `groq.ts`: a `fetch` client for Groq's OpenAI-compatible API in JSON mode, with a timeout, error mapping and cost estimation. Server-only; the key never leaves the server.
- `service.ts`: each feature goes through `run()`, which checks the feature flag, the daily USD budget and the model choice (admin setting, then env, then default), logs usage, and validates the output with zod. Suggestions are filtered through the same heuristics used for moderation.
- Fallbacks: questions and starters fall back to hand-written "Lowkie picks", always labelled as such. Reply suggestions fail honestly instead of inventing output.
- Only the needed text is sent to the model. Usernames, ids and emails are never sent (covered by an integration test).
- The default model is `openai/gpt-oss-20b`. Groq retired the Llama 3.x models in 2026; check the Groq models page before changing it.

## Rate limiting

`src/server/services/rate-limit.ts` keeps fixed-window counters in Postgres, using an atomic `INSERT … ON CONFLICT DO UPDATE … RETURNING`. That holds across all serverless instances without Redis. `enforceAll` counts several limits in one multi-row upsert. `RATE_LIMIT_MULTIPLIER` scales every limit (used in E2E). The retention cron removes expired buckets.

Sending is limited **per phone**, not per network address, because many people share one address in Ghana (school Wi-Fi, carrier NAT). The proxy gives anyone opening a send link (`/send`, `/p`, `/s`, `/u`, `/r`) a random, httpOnly `lowkie_did` cookie (22 chars, no personal data; hashed before use). With it: 4/min, 20/h and 8/h to one person, per phone. Without it (bots, cookie blockers): the same numbers per IP. Everyone also counts toward a per-IP backstop of 60/min, 600/h and 40/h to one person, which stops a flood that keeps minting new cookies.

## PWA

See [PWA.md](PWA.md).
