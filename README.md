# Lowkie

**Say it lowkie. Answer it loud.** Lowkie is an anonymous social messaging app, delivered as an installable Progressive Web App (PWA). It launches in Ghana for a global audience.

People get a personal link, post prompts like *"confession time 🤫 tell me your deepest secret"*, and receive anonymous messages from friends who don't need an account. They answer the best ones and turn each answer into a 1080×1920 story card for WhatsApp, Instagram, Snapchat, TikTok and X. That card brings new people back to the app, which is the growth loop.

<p align="center"><img src="public/screenshots/mobile-home.png" width="260" alt="Lowkie home"> <img src="public/screenshots/mobile-inbox.png" width="260" alt="Lowkie inbox"></p>

## Features

- **Anonymous links and posts.** Each user has `/send/<username>`, a revocable short link `/s/<code>`, and one link per post at `/p/<code>`. Replies are tagged with the post they answer.
- **Guest and registered senders.** Registered senders choose **Anonymous Forever** (the default) or **Reveal-Eligible**, with explicit and versioned consent. **V1 has no reveal or payment feature.**
- **Inbox.** Search, filters, categories, pinning, archiving, deleting, blocking and reporting, with infinite scroll and live unread counts.
- **Answer studio.** An AI reply assistant, 8 story themes, live 1080×1920 previews, and an honest share sheet. It uses the native file share sheet where supported, links straight to WhatsApp, and walks users through export and upload for Instagram, Snapchat and TikTok.
- **Groq AI**, called server-side only: question and post ideas, reply suggestions and moderation assistance. It has budgets, rate limits, usage and cost logging, and labelled fallbacks.
- **Safety.** Heuristic and AI flagging, sensitive-content blur, reports, a moderation queue, suspensions and bans, appeals, audit logs, and a data-retention job.
- **Admin dashboard.** Overview, reports, users, appeals, analytics, platform settings, staff roles and the audit log.
- **PWA.** Manifest, service worker, offline fallback, update prompt, an Android install prompt, an iPhone "Add to Home Screen" guide, safe-area support and app badges.

## Tech stack

Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript (strict), Tailwind CSS 4, Better Auth, Drizzle ORM with PostgreSQL (Neon in production), Groq, Vitest and Playwright. Deployed on Vercel.

## Quick start

```bash
# 1. Postgres (any 15+). For local dev:
docker run -d --name lowkie-db -e POSTGRES_USER=app -e POSTGRES_PASSWORD=app -e POSTGRES_DB=app -p 5440:5432 postgres:17-alpine

# 2. Configure
cp .env.example .env.local   # then fill in BETTER_AUTH_SECRET (and GROQ_API_KEY for AI)
cp .env.local .env           # drizzle-kit and scripts read .env

# 3. Install, migrate, run
npm install
npm run db:migrate
npm run dev                  # http://localhost:3000

# 4. Make yourself an admin (after registering + onboarding in the app)
npm run admin:grant -- you@example.com admin
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server / production build (the service worker is stamped first) / production server |
| `npm run db:generate` / `db:migrate` | Create a migration from schema changes / apply migrations |
| `npm run admin:grant -- <email> [admin\|moderator]` | Grant a staff role |
| `npm run icons` | Regenerate the logo, PWA icons, favicon and OG image from the vector source |
| `npm test` | Unit and integration tests (integration tests need the local Postgres on port 5440) |
| `npm run test:e2e` | Playwright end-to-end tests (builds into `.next-e2e`, uses the `lowkie_e2e` database and a mock Groq server) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |

## Documentation

| Doc | Contents |
| --- | --- |
| [Product specification](docs/PRODUCT_SPECIFICATION.md) | Users, flows, features and V1 scope |
| [Brand](docs/BRAND.md) | Name evaluation, logo, colour and type system |
| [Architecture](docs/ARCHITECTURE.md) | Modules, request flow, realtime, notifications, AI |
| [Database](docs/DATABASE.md) | Schema, privacy model, consent ledger, triggers, retention |
| [API](docs/API.md) | Every route handler |
| [Security](docs/SECURITY.md) | Threat model, controls, sender identity access |
| [PWA](docs/PWA.md) | Install, caching, offline, iOS notes |
| [Environment](docs/ENVIRONMENT.md) | Every environment variable |
| [Deployment](docs/DEPLOYMENT.md) | Vercel and Neon production setup |
| [Testing](docs/TESTING.md) | Test strategy, suites and coverage |

## Status and things you must do

- Register `lowkie.app` (it was available at the time of writing) and secure the social handles. See [BRAND.md](docs/BRAND.md).
- Provide `DATABASE_URL` (Neon), `BETTER_AUTH_SECRET`, `HASH_SECRET`, `CRON_SECRET`, `GROQ_API_KEY`, and optionally `RESEND_API_KEY` and `EMAIL_FROM`. See [ENVIRONMENT.md](docs/ENVIRONMENT.md).
- Have a lawyer review the Privacy Policy and Terms for Ghana (Act 843) and for your other markets before launch.
