# Deployment (Vercel + Neon)

## 1. Database: Neon

1. Add Neon from the Vercel Marketplace (`vercel integration add neon`). It connects to the project and sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` automatically. The live database is in **AWS us-east-1**, so `vercel.json` pins functions to `iad1` right next to it: every page makes several queries, and keeping them in one region matters more than the user's distance to the server.
2. The app uses the **pooled** `DATABASE_URL` at runtime; migrations use the direct `DATABASE_URL_UNPOOLED`.
3. Apply migrations from your machine or CI:
   ```bash
   DATABASE_URL="<DATABASE_URL_UNPOOLED value>" npm run db:migrate
   ```
   The migrations enable the `pg_trgm` extension (available on Neon) and install the privacy triggers.

## 2. App: Vercel

1. Import the GitHub repository into Vercel (framework: Next.js; build command `npm run build`, which also stamps the service worker).
2. Set the environment variables (Production and Preview) listed in [ENVIRONMENT.md](ENVIRONMENT.md). Set `NEXT_PUBLIC_APP_URL` to the production domain; Preview deployments need their own value if you want working links there.
3. Deploy. `vercel.json` pins functions to `iad1` (same region as the database) and registers the daily retention cron (`/api/cron/cleanup`, 03:00 UTC).
4. Add the domain `lowkie.link` (registered at Namecheap; apex is primary, `www` redirects to it). Point DNS at Vercel and keep the Resend DKIM/SPF records. Set `NEXT_PUBLIC_APP_URL=https://lowkie.link` and redirect `lowkie.vercel.app` to it.

## 3. After the first deploy

```bash
# register in the app, finish onboarding, then:
DATABASE_URL=… npm run admin:grant -- you@yourdomain.com admin
```

- Visit `/admin/settings`: check the AI budget, whether registration is open, and whether guest messages are enabled.
- Run Lighthouse on `/` and `/home`. The PWA section should show "Installable".
- Install on a real Android phone and a real iPhone, and confirm the icon, name and standalone launch.
- Set up Resend (domain verification) and set `RESEND_API_KEY` and `EMAIL_FROM`.

## Operations

- **Health:** `GET /api/health`
- **Logs:** structured JSON (`src/server/log.ts`) in Vercel logs. Add a log drain or Sentry for alerts.
- **Maintenance mode:** in `/admin/settings`. Pauses sending and shows a message.
- **AI cost:** `/admin/analytics` shows estimated spend; the daily budget is enforced on the server.
- **Backups:** use Neon point-in-time restore (check how long your plan keeps history).
- **Scaling:** pg pool `max` defaults to 5 per instance; Neon's pooler handles fan-out. Rate limits and auth limits are stored in Postgres, so no Redis is needed.

## Checklist before going live

- [ ] All required environment variables set; `RATE_LIMIT_MULTIPLIER` unset
- [ ] Migrations applied
- [ ] Admin account granted; the moderator team onboarded
- [ ] Resend configured (password reset)
- [ ] Privacy Policy and Terms reviewed by counsel (Ghana Act 843 and other markets); data controller registered with the Data Protection Commission of Ghana if required
- [ ] support@, privacy@, security@ and legal@ mailboxes exist
- [ ] Domain and social handles secured
- [ ] `npm run test:all` passes against the release commit
