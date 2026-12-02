# Testing

| Suite | Command | Runs against |
|---|---|---|
| Typecheck | `npm run typecheck` | TypeScript strict |
| Lint | `npm run lint` | ESLint (Next.js core web vitals + TypeScript) |
| Unit | `npm run test:unit` | Pure logic (no DB) |
| Integration | `npm run test:integration` | **Real Postgres.** Each run recreates the `lowkie_integration` database and applies all migrations, including the triggers. |
| End-to-end | `npm run test:e2e` | Playwright + Chromium against a **production build** (`.next-e2e`), a fresh `lowkie_e2e` database and a mock Groq HTTP server (`tests/e2e/mock-groq.mjs`). The app makes the same HTTP calls it makes in production. |
| Everything | `npm run test:all` | |

Prerequisite: Postgres on `localhost:5440` with user and password `app`/`app` (see the README docker command). Override the admin URL with `TEST_DATABASE_ADMIN_URL`.

## Results at the time of writing

- **Unit + integration: 142 tests, all passing.** Coverage of `src/lib` and `src/server`: **88% statements, 92% lines, 89% functions, 77% branches.**
  Excluded from coverage, with the reason recorded in `vitest.config.mts`: browser-only modules (canvas renderer, share and clipboard helpers, React hooks) and framework wiring that needs a live Next.js request (Better Auth config, session guards). The E2E suite covers those.
- **E2E: 40 tests, all passing** (Chromium).

## What's covered

**Unit:** username, message, consent and password validation; story-card and post-card layout (wrapping, font fitting, safe areas, all themes); moderation heuristics; compose tokens and hashing; the consent resolver; the open-redirect guard; cursor pagination; rate-limit maths; email escaping and delivery; upload sniffing; the Groq client (JSON mode, error mapping, timeouts, missing key); AI suggestion sanitising; the API wrapper (CSRF, error envelope, IP handling).

**Integration (real DB):** guest and registered sending; consent records and **database triggers** (immutable, no guest consent, no re-attribution); idempotency; duplicates; bot timing; rate limits; maintenance and guest switches; inbox authorization, filters, search, pagination and post filter; blocking (including shared-network safety and expiry); answers and the public feed; reactions; shares; reports; moderation decisions; role limits; AI verdict effects; sender lookup audit; account export and deletion cascades; retention; posts (tagging, closing, deleting, ownership); profiles, links and avatars; notifications and preferences; appeals; analytics; AI with Groq mocked over HTTP (usage logging, budget, fallbacks, no personal data in prompts).

**E2E (Playwright):**
- `journey.spec.ts`: the 30-step journey from the brief: register → onboard → link → guest send in a separate context → inbox without identity → registered Anonymous Forever and Reveal-Eligible with consent rows verified in the DB → no reveal or payment UI → answer → theme → **1080×1920 PNG verified by reading its header** → download → native file share (stubbed `navigator.share`) → WhatsApp link → share profile and OG image → AI questions and replies → report and staff resolution → block → admin protection → mobile navigation.
- `posts.spec.ts`: post "confession time 🤫…" → story image → `/p/<code>` link and preview image → a friend replies with no account → the reply appears tagged in the inbox and under My posts.
- `security.spec.ts`: IDOR, unauthenticated access, CSRF, forged tokens and honeypot, XSS rendering, headers and CSP, uploads, the cron secret, an offline send that never fakes success.
- `pwa.spec.ts`: manifest and icon sizes, iOS metadata, service worker control and offline fallback, no private data cached, **zero installability errors reported by Chrome**, install card behaviour, the iPhone guide.
- `responsive.spec.ts`: **320, 340, 360, 375, 390, 393, 414, 430, 768, 1024 and 1440 px** across 16 pages. No horizontal overflow, nothing outside the viewport, the bottom nav pinned to the bottom with ≥44px targets, content never hidden behind the nav, sheets within the screen, the keyboard not hiding the send button, landscape.

## Not automated (do these by hand before launch)

- A real-device install on Android (Chrome, Samsung Internet) and iPhone (Safari), checking the icon, name and standalone launch.
- Real social posting: opening the saved image in Instagram, Snapchat and TikTok.
- Real Groq responses (the E2E suite uses an HTTP mock). Run a smoke test with a real `GROQ_API_KEY` in staging.
- Real email delivery through Resend.
- Firefox and WebKit runs (add Playwright projects if needed).
