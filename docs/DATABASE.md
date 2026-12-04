# Database

PostgreSQL 15+ (Neon in production) via Drizzle ORM. The schema lives in `src/server/db/schema/*`; migrations live in `drizzle/` and are applied with `npm run db:migrate`.

## Tables

| Table | Purpose |
|---|---|
| `users`, `sessions`, `accounts`, `verifications`, `auth_rate_limits` | Owned by Better Auth (passwords are hashed with scrypt in `accounts.password`) |
| `profiles` | Username (unique, lowercase), display name, bio, send-page prompt, avatar (re-encoded WebP stored as `bytea`), toggles, account status, referral |
| `anonymous_links` | Revocable short codes for `/s/<code>`; at most one active per user (partial unique index) |
| `prompts` | Posts with their own `/p/<code>` link, theme and open/closed state |
| `messages` | Inbox records. **No sender information.** Body, status (`visible`/`held`/`removed`), category, sensitive flag, read/pin/archive/delete timestamps, `prompt_id` + `prompt_text` snapshot, `share_code` + `shared_at` while the recipient shares it publicly at `/r/:code` (unique; null = private) |
| `message_private_senders` | **Private.** Sender type (guest/registered), sender user id, HMAC of the IP, idempotency nonce, content hash |
| `message_consent_records` | **Private, append-only.** Consent choice, version, explicit flag and timestamp for registered senders |
| `blocks` | Recipient blocks, by account (registered senders) or IP hash (guests, expires after 30 days) |
| `answers` | One answer per message: question snapshot, body, theme, CTA, visibility, status |
| `answer_reactions` | One reaction per user per answer |
| `answer_shares` | Share events: target and channel only, no device or network identifiers |
| `notifications`, `notification_preferences` | In-app notifications and preference toggles |
| `reports`, `moderation_actions`, `appeals` | Moderation workflow |
| `admin_roles` | `admin` or `moderator` |
| `audit_logs` | Every staff action, including sender-identity lookups with their justification |
| `platform_settings` | One JSON document of admin-editable settings (zod-validated) |
| `ai_usage_logs` | Feature, model, tokens, latency, estimated cost, status |
| `referral_events`, `profile_visits` | Growth analytics (visits use a daily-rotating HMAC) |
| `rate_limit_buckets` | App rate limiter |

Foreign keys cascade on user deletion. The exception is `message_private_senders.sender_user_id`, which is `SET NULL`: a deleted sender's messages stay in recipients' inboxes but are no longer linked to anyone. Indexes cover the inbox (`recipient_id, created_at DESC, id DESC`), unread counts (partial), search (`pg_trgm` GIN on `messages.body`), the public feed, reports and analytics.

## Privacy model

Recipient-facing queries read **only** `messages` (and the recipient's own `answers`). The projection in `src/server/services/inbox.ts` (`inboxColumns`) contains no sender fields, so a leak through the inbox is structurally impossible. Integration tests assert that no sender keys appear.

`message_private_senders` is read only by:
- the send path (idempotency and duplicate checks),
- `blockSender`, which uses the sender key without ever returning it,
- `lookupMessageSender`, which is admin-only, requires a justification and is audit-logged. It returns the account identity and consent only, never the IP hash.

## Consent ledger and database triggers

`drizzle/0001_privacy_triggers.sql` enforces these rules in the database itself, independent of application code:

1. **Consent records are immutable.** Any `UPDATE` raises an error, so *Anonymous Forever can never become Reveal-Eligible.*
2. A consent row can only be inserted for a message whose private sender is the **same registered user**. Guest messages can therefore never become revealable.
3. A CHECK constraint requires `explicit = true` for `reveal_eligible`.
4. Private sender rows can't be re-attributed (the sender, type and IP hash can only be nulled).

### If a reveal feature is ever built

- Only for messages with a `reveal_eligible` record whose version is still current, and only the sender's **public display name and username**. Never email, phone, IP, device or location.
- Add a `consent_withdrawals` table (append-only) and let senders withdraw before launch. The reveal check must require "eligible and not withdrawn".
- Bump `CONSENT_VERSION` if the wording changes. Old versions must not be treated as consent to new terms.

## Retention (`runRetention`, daily cron)

| Data | Kept for |
|---|---|
| IP hash on sender records | 90 days (then set to NULL) |
| Unanswered messages | 48 hours after arrival (`messages.expires_at`; hidden from the moment it passes, deleted by the next run). Replying sets `expires_at` to NULL; deleting the reply restarts the 48 hours. Held/removed messages and ones with an open report are kept for moderation. |
| Soft-deleted messages | 30 days |
| AI usage logs | 180 days |
| Read notifications | 180 days |
| Profile visits | 400 days |
| Expired sessions, verifications, rate-limit buckets | Removed |

## Migrations

```bash
# edit src/server/db/schema/*.ts, then:
npm run db:generate -- --name describe_change
npm run db:migrate
```

Never edit a migration that has already been applied. For custom SQL, use `npx drizzle-kit generate --custom --name x`.

## Post photos (migration 0006)

- `prompts.photo_updated_at`: set when a post has a photo; doubles as the cache-busting version in its URL.
- `prompt_photos` (`prompt_id` PK, FK to `prompts` with cascade delete): WebP bytes, mime, width, height. Kept out of `prompts` so post lists never load image bytes. Deleting a post or the account removes the photo.
