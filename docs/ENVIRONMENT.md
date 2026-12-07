# Environment variables

Copy `.env.example` to `.env.local` (Next.js) **and** `.env` (drizzle-kit and scripts). Never commit either file.

| Variable | Required | Scope | Description |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | ✅ | public | Public origin without a trailing slash, e.g. `https://lowkie.link`. Used for links, OG images, auth callbacks and the CSRF origin check. Baked in at build time. |
| `DATABASE_URL` | ✅ | server | Postgres connection string. On Vercel use Neon's **pooled** URL (the host contains `-pooler`) with `sslmode=require`. |
| `BETTER_AUTH_SECRET` | ✅ | server | At least 32 random characters. Signs sessions and tokens. `openssl rand -base64 32` |
| `HASH_SECRET` | recommended | server | HMAC key for IP and visitor hashes. Defaults to `BETTER_AUTH_SECRET`. Rotating it resets guest blocks and rate-limit identities. |
| `GROQ_API_KEY` | for AI | server | Groq API key. **Never** prefix with `NEXT_PUBLIC_`. Without it, AI falls back to curated picks and reply suggestions are unavailable. |
| `GROQ_MODEL` | optional | server | Default `openai/gpt-oss-20b`. The admin setting overrides it. |
| `GROQ_MODERATION_MODEL` | optional | server | Default `openai/gpt-oss-20b` |
| `GROQ_BASE_URL` | optional | server | Default `https://api.groq.com/openai/v1` (tests point this at a mock) |
| `RESEND_API_KEY` | optional | server | Enables verification and password-reset emails. When set, **email verification is required** to sign in. |
| `EMAIL_FROM` | with Resend | server | e.g. `Lowkie <no-reply@lowkie.link>` (the domain must be verified in Resend). Lowkie has no inbox: emails carry no reply-to and the app shows no contact address. |
| `CRON_SECRET` | ✅ prod | server | Vercel Cron sends `Authorization: Bearer $CRON_SECRET` to `/api/cron/cleanup` |
| `DATABASE_POOL_MAX` | optional | server | pg pool size per instance (default 5) |
| `RATE_LIMIT_MULTIPLIER` | optional | server | Scales every rate limit (tests use 50). Leave it unset in production. |
| `GOOGLE_SITE_VERIFICATION` | optional | server | Google Search Console verification token (adds the meta tag) |
| `BING_SITE_VERIFICATION` | optional | server | Bing Webmaster Tools token |
| `NEXT_DIST_DIR` | optional | build | Build output directory (E2E uses `.next-e2e`) |

## What you need to provide for production

1. `DATABASE_URL`: add Neon from the Vercel Marketplace (sets it automatically). Keep the functions region in `vercel.json` the same as the database region (live: Neon us-east-1 with `iad1`).
2. `BETTER_AUTH_SECRET`, `HASH_SECRET`, `CRON_SECRET`: generate random values.
3. `GROQ_API_KEY`: from console.groq.com.
4. Optional: `RESEND_API_KEY` and `EMAIL_FROM`, so password reset works by email. **Strongly recommended for launch.**
