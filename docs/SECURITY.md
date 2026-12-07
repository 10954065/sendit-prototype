# Security

## Threat model

Lowkie's two main risks:

1. **De-anonymisation.** A recipient, an attacker or a curious insider learning who sent a message.
2. **Abuse.** Harassment, threats, spam and bot floods sent under the cover of anonymity.

## Controls

| Area | Control |
|---|---|
| Sender identity isolation | Sender data lives only in `message_private_senders` and `message_consent_records`. Recipient queries never touch them (DATABASE.md → Privacy model). API responses for sending reveal nothing. |
| Consent | Explicit, versioned, append-only. Enforced by database triggers: Anonymous Forever can't change, and guests can't be made revealable. No reveal or payment feature exists. |
| Staff access to identity | `POST /api/admin/sender-lookup`: admin only, a written justification of at least 20 characters, a permanent `audit_logs` entry. Returns the account and consent only; IP hashes and devices are never shown. |
| Authentication | Better Auth: scrypt password hashing, `httpOnly` + `SameSite=Lax` + `Secure` cookies, database-backed rate limits on sign-in, sign-up and reset, sessions revoked on password reset and on ban, no account enumeration on reset. |
| Authorization | Server-side guards on every page and route (`src/server/auth/viewer.ts`). Every inbox, answer and post query is scoped to the caller, and non-owners get **404** (no enumeration). Staff roles are checked per action (moderator vs admin). Hiding a button is never the only control. |
| CSRF | Same-origin `Origin` check on all mutating JSON routes (`route()`), and `SameSite=Lax` cookies. Better Auth applies its own origin checks. |
| XSS | React escaping everywhere, no `dangerouslySetInnerHTML`. Nonce-based CSP with `strict-dynamic` (`src/proxy.ts`). `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`. |
| Headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS (production), `COOP`. API responses get `default-src 'none'` and `no-store`. |
| Input validation | zod on every input. Control and bidirectional-text characters are stripped. Length caps are enforced in both the schema and the database. |
| SQL injection | Drizzle's parameterised queries and `sql` templates only; LIKE wildcards are escaped. |
| Bots and spam | Signed compose token (rejects direct POSTs and instant submits), honeypot field, per-phone limits (anonymous `lowkie_did` cookie) with strict per-IP limits when it's missing and a high per-IP backstop always, per-recipient and per-user rate limits, scoped idempotency nonce, duplicate-content guard. |
| Blocking | By account for registered senders. By IP hash for guests, which expires after 30 days because carrier CGNAT and campus Wi-Fi share IPs. |
| Uploads | Size cap with Content-Length required, magic-byte sniffing, decoding with a pixel limit, **re-encoding to WebP with sharp** (strips EXIF/GPS and polyglot payloads), served with `nosniff`. |
| Redirects | `safeNext()` parses with the URL standard and keeps redirects on the same origin, blocking `//`, backslash and control-character tricks. Short links only redirect to internal paths built from database values. |
| Secrets | Server-only env module (`import "server-only"`). No secret uses a `NEXT_PUBLIC_` prefix. `GROQ_API_KEY` is used only in `src/server/ai/groq.ts`. |
| Moderation | Heuristics and AI only *flag, blur or hold for review*. Account penalties are made by people and can be appealed. Every staff action is audited. Moderators can't ban or reverse bans. |
| Client IP | Taken from the platform-set `x-real-ip` (Vercel), falling back to `x-forwarded-for` only in development. If you self-host behind another proxy, make it overwrite `x-real-ip`. |
| Privacy | IPs are stored only as an HMAC (`HASH_SECRET`), nulled after 90 days. Visit counts use a daily-rotating hash. Share analytics record no identifiers. Data export and deletion are self-service. |

## Verified by tests

- `tests/integration/messaging.test.ts`: no sender fields in inbox items; the consent triggers; inbox IDOR returns 404; blocks; rate limits; idempotency.
- `tests/integration/security-fixes.test.ts`: moderators can't reverse bans; nonce reuse; concurrent report resolution.
- `tests/e2e/security.spec.ts`: cross-user API access returns 404; unauthenticated access returns 401; CSRF returns 403; forged tokens and honeypots are rejected; XSS payloads render as text; security headers and CSP; upload type checks; cron secret; offline sends are never reported as sent.
- `tests/unit/safe-next.test.ts`: open-redirect vectors.

## Reporting a vulnerability

There is no security mailbox yet. Report issues privately to the maintainers through the repository. Please don't test against other users' accounts.

## Known limitations and next steps

- Anonymity is protection from other users, not from lawful process. The Privacy Policy says so.
- Consider a managed bot challenge (for example Vercel BotID or Cloudflare Turnstile) on `/send` if abuse grows.
- Add Web Push only with contextual permission prompts.
- Set up error monitoring and alerting (for example Sentry) and log drains, and review the audit logs regularly.

## Second review (fixed)

| Finding | Fix |
|---|---|
| Admin pages relied only on the layout for the role check (partial RSC requests can skip layouts) | Every admin page calls `requirePageRole()` itself |
| A removed or held message stayed visible inside public answers that quote it | Removing or holding a message also removes those answers |
| Unlimited visit writes from reloading a send page | Per-network rate limit, and one visit per visitor, page and day |
| Public endpoints could trigger unlimited AI moderation calls | Global per-minute AI moderation budget, with heuristics as the fallback |
| A "blocked" response let a recipient probe whether a guest shares their network | Messages from blocked senders are silently dropped: the sender sees the normal success screen, and nothing is stored |
| Posts couldn't be reported, and public profile text wasn't screened | Posts are reportable (removing one closes it), and abusive post text, bios and prompts are refused |
| Avatars of suspended or banned users were still served, with one-year caching | Only active accounts' avatars are served, with daily caching |
| Data export included internal referral and moderation-note fields | Removed from the export |
| Sign-up confirmed whether an email was registered | Generic message. Set `RESEND_API_KEY` in production (a warning is logged if it's missing) |
| Structured data includes user text | `safeJsonLd()` escapes `<`, `>` and `&`, which is unit-tested |

## Post photos

- Uploads are checked by magic bytes (not the declared type), size-capped before buffering, rate limited (30 per hour) and re-encoded by sharp, which drops EXIF/GPS and anything embedded in the file.
- Photos are public only while the post is open and the owner is active. Closing, removing after a report, or banning hides them within the short cache window (10 minutes at most).
- Moderators see a reported post's photo on the report page through a staff-only, uncached route.
- Images are not screened by the text moderation pipeline. Reports are the safety net: every post with a photo has a "Report this post" button on its link page.

## Shared reply links (/r/:code)

- Only the recipient can make a reply public, and only by choosing "With my link" when sharing it. Messages flagged as possibly harmful, or held or removed by moderation, can't be shared, and a shared one disappears as soon as it is removed, deleted, or its owner is suspended.
- The page, preview image and Snapchat sticker show only the reply text, the question it answered and the recipient's public profile. Nothing about the sender is ever read for them.
- Codes are 8 random characters, so they can't be guessed. Pages are `noindex`, and the recipient can turn a link off at any time (it then returns 404).
- Anyone who can see a shared reply can report it, and the recipient who published it is the accountable owner in the report queue.
