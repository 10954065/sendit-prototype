# API

All endpoints live under `/api` and return:

```json
{ "success": true, "data": { }, "error": null }
{ "success": false, "data": null, "error": { "code": "validation_error", "message": "…", "details": [ ] } }
```

- Mutating requests (`POST`/`PUT`/`PATCH`/`DELETE`) must be same-origin. Cross-site requests get `403 bad_origin`.
- Authentication uses the Better Auth session cookie.
- `429` responses include a `Retry-After` header.
- All `/api/*` responses are `Cache-Control: no-store`.

Auth column key: **public** = no login needed · **user** = signed in and onboarded · **user*** = also allowed while suspended · **staff** = admin or moderator · **admin** = admin only.

## Auth (Better Auth), `/api/auth/*`

| Method & path | Notes |
|---|---|
| `POST /api/auth/sign-up/email` | `{ name, email, password, callbackURL }` |
| `POST /api/auth/sign-in/email` | `{ email, password }`. Rate limited to 6/min/IP in production |
| `POST /api/auth/sign-out` | |
| `POST /api/auth/request-password-reset` | `{ email, redirectTo }`. Same response whether or not the account exists |
| `POST /api/auth/reset-password` | `{ newPassword, token }` |
| `POST /api/auth/change-password` | `{ currentPassword, newPassword, revokeOtherSessions }` |
| `POST /api/auth/send-verification-email`, `GET /api/auth/verify-email` | Email verification |
| `GET /api/auth/get-session` | |

## Profiles, links, posts

| Method & path | Auth | Body / query | Result |
|---|---|---|---|
| `GET /api/username/check?u=` | public (60/min) | | `{ username, available, reason }` |
| `POST /api/onboarding` | session | `{ username, displayName, bio?, ref? }` | `{ username }` |
| `PATCH /api/profile` | user | any of `{ displayName, username, bio, prompt, acceptingMessages, showPublicAnswers }` | public profile |
| `POST /api/profile/avatar` | user (10/h) | multipart `avatar` (≤300 KB, PNG/JPEG/WebP; Content-Length required) | `{ avatarUrl }` |
| `DELETE /api/profile/avatar` | user | | |
| `GET /api/avatar/:userId` | public | | WebP image (immutable cache) |
| `POST /api/links` | user | | `{ code }`: new short link; the old one stops working |
| `GET /api/prompts` | user* | | `{ items: [{ id, code, text, theme, active, photoUrl, replies, unread }] }` |
| `POST /api/prompts` | user (30/h) | `{ text ≤120, theme }` | `{ id, code, text, theme }` |
| `PATCH /api/prompts/:id` | user* | `{ active }` | close or reopen |
| `DELETE /api/prompts/:id` | user* | | replies stay in the inbox |
| `POST /api/prompts/:id/photo` | owner (30/h) | multipart `photo` (≤1.5 MB after on-device resize; PNG/JPEG/WebP by magic bytes; Content-Length required) | `{ photoUrl }`. Re-encoded to WebP ≤1350px, metadata stripped |
| `DELETE /api/prompts/:id/photo` | owner | | removes the photo |
| `GET /api/post-photo/:code` | public | | WebP, only for open posts by active accounts; cached 5 to 10 min so removals take effect quickly |
| `GET /api/admin/post-photo/:promptId` | moderator | | the reported photo, even after removal (`no-store`) |
| `GET /api/og/prompt/:code` | public | | 1200×630 PNG link preview |
| `GET /api/og/reply/:code` | public | | 1200×630 PNG link preview of a shared reply |
| `GET /api/sticker/:kind/:key` | public | `kind` = `reply`, `post`, `profile` or `answer` | 1080×1080 PNG Snapchat sticker in the story style (`?t=` theme for replies and profiles, the saved theme for posts and answers), read from each page's `snapchat:sticker` tag; 404 for anything not public |

## Messaging

| Method & path | Auth | Body / query | Result |
|---|---|---|---|
| `POST /api/messages` | public | `{ username, body ≤500, clientNonce, composeToken, website(honeypot, empty), consent?: "anonymous_forever"\|"reveal_eligible", revealConsentConfirmed?, prompt?: code, ref? }` | `201 { delivered: true }`, or `200` for an idempotent retry. Never returns ids or identities |
| `GET /api/inbox` | user* | `filter=all\|unread\|pinned\|archived\|answered`, `category`, `q`, `prompt` (post id), `cursor` | `{ items, nextCursor }`; each item has `expiresAt` (null = kept). Expired messages are never returned. |
| `GET /api/inbox/unread-count` | user* | | `{ messages, notifications }` |
| `GET /api/inbox/:id` | user* | | the message (404 if it isn't yours) |
| `PATCH /api/inbox/:id` | user* | `{ action: read\|unread\|pin\|unpin\|archive\|unarchive }` | |
| `DELETE /api/inbox/:id` | user* | | soft delete (purged after 30 days) |
| `POST /api/inbox/:id/block` | user* | | blocks the sender without revealing them |
| `POST /api/inbox/:id/share` | user* | | `{ code, url }`: gives the reply a public page at `/r/:code` (same code every time; 409 for flagged or held messages; 60 per hour) |
| `DELETE /api/inbox/:id/share` | user* | | turns the public reply page off (it then returns 404) |
| `DELETE /api/settings/blocks` | user* | | removes all of your blocks |

Common `POST /api/messages` errors: `404 not_found`, `403 not_accepting`/`blocked`/`guests_disabled`/`suspended`, `400 invalid_token`/`expired_token`/`rejected`, `429 too_fast`/`rate_limited`, `409 duplicate`/`duplicate_request`, `410 post_closed`, `422 consent_not_confirmed`/`consent_requires_account`/`self_send`, `503 maintenance`.

## Answers, sharing and reactions

| Method & path | Auth | Body / query |
|---|---|---|
| `GET /api/answers` | public | `username?`, `cursor?` (public feed) |
| `POST /api/answers` | user | `{ messageId, body ≤600, theme, showCta, visibility: private\|public, aiAssisted? }` (creates or updates) |
| `PATCH /api/answers/:id` | user | partial of the above |
| `DELETE /api/answers/:id` | user* | |
| `PUT /api/answers/:id/reactions` | user | `{ kind: love\|laugh\|fire\|wow }` |
| `DELETE /api/answers/:id/reactions` | user | |
| `POST /api/shares` | public (120/h/IP) | `{ target: answer\|profile\|link\|prompt, channel, answerId? }` |

## AI (Groq, server-side)

| Method & path | Auth | Body | Result |
|---|---|---|---|
| `POST /api/ai/questions` | user (30/h, plus a global cap) | `{ category }` | `{ items, source: "ai"\|"curated", notice? }`. Not used by the app: ideas are generated on the device by `src/lib/ideas/` |
| `POST /api/ai/starters` | user | | same |
| `POST /api/ai/reply` | user | `{ messageId, style, draft? }` | `{ suggestions }`; errors `503 ai_not_configured`, `502`, `429` |

## Safety and account

| Method & path | Auth | Body |
|---|---|---|
| `POST /api/reports` | public (signed in: 20/h; guests: 10/h/IP) | `{ targetType: message\|answer\|profile, targetId, reason, details? }` |
| `POST /api/appeals` | user* | `{ moderationActionId?, message ≥10 }` |
| `GET /api/notifications`, `POST /api/notifications` | user* | list / mark all read |
| `PATCH /api/settings/notifications` | user* | `{ newMessage?, answerReactions?, productUpdates? }` |
| `POST /api/settings/theme` | public | `{ theme: system\|light\|dark }` |
| `GET /api/account/export` | session (5/h) | JSON download |
| `DELETE /api/account` | session (5/h) | `{ password, confirm: "DELETE" }` |

## Staff

| Method & path | Role |
|---|---|
| `GET /api/admin/users?q=` | staff |
| `PATCH /api/admin/users/:id` `{ decision: warn\|suspend\|ban\|reinstate, reason }` | staff (ban, and changing a banned account, are admin-only) |
| `PATCH /api/admin/reports/:id` `{ content: dismiss\|hide\|remove\|restore, user: none\|warn\|suspend\|ban, note }` | staff |
| `PATCH /api/admin/appeals/:id` `{ decision: upheld\|overturned, note }` | admin |
| `GET`/`PUT /api/admin/settings` | admin |
| `PUT /api/admin/roles` `{ username, role: admin\|moderator\|none }` | admin |
| `POST /api/admin/sender-lookup` `{ messageId, justification ≥20 chars }` | admin, audit-logged |

## Other

| Path | Notes |
|---|---|
| `GET /api/health` | Database ping |
| `GET /api/cron/cleanup` | `Authorization: Bearer $CRON_SECRET`. Runs the retention job (Vercel Cron, daily 03:00 UTC) |
| `GET /s/:code`, `GET /p/:code` | Redirect to the send page (with the post) |
