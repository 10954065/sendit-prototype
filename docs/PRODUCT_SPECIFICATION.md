# Product specification: Lowkie V1

## Vision

A fun, safe place for honest anonymous messages. Your answers become shareable stories that bring your friends in. Ghana is the first market, with global reach from day one.

## Growth loop

1. A user signs up and claims `/send/<username>`.
2. They share the link, or **create a post** ("whats up guys", "confession time 🤫…") that gets its own `/p/<code>` link and a story image.
3. Friends open the link and reply **without an account**.
4. Replies land in the inbox, tagged with the post they answer.
5. The user answers one and exports a 1080×1920 story card. The card can carry a *"Send me an anonymous message"* call to action with their link.
6. They post the card, people tap the link, and the loop repeats. The success screen after sending also invites the sender to "Get your own link" (`/register?ref=`), which records referral attribution.

## Personas

- **Sharer** (ages 15 to 30, active on WhatsApp Status and Instagram Stories): wants attention, fun and self-expression.
- **Sender:** a friend, classmate or follower. Wants to say something honestly, and wants it to be quick.
- **Moderator / Admin:** keeps the community safe.

## Features in V1

| Area | Included |
|---|---|
| Accounts | Register, log in and out, email verification (when email is configured), password reset, change password, onboarding (username, display name, bio), avatar upload, account deletion, data export |
| Profile and links | Public profile `/u/<username>`, send page `/send/<username>`, revocable short link `/s/<code>`, send-page prompt, pause the inbox, show or hide public answers |
| Posts | Create posts with their own link `/p/<code>` and story image, a list of posts with reply and unread counts, close, reopen or delete a post, filter the inbox by post |
| Messaging | Guest sends; registered sends with **Anonymous Forever** (default) or **Reveal-Eligible** consent; idempotency, duplicate and bot protection; rate limits; blocks |
| Inbox | List, unread state, search, filters (unread, pinned, answered, archived, type, post), pin, archive, delete, report, block, live counts through polling. Messages disappear 48 hours after they arrive unless answered; tiles show a countdown, the inbox and message page warn when time is short |
| Answers | Answer editor, AI reply assistant (8 styles), 8 story themes, live preview, PNG export, native file share, WhatsApp, X, Facebook, Instagram/Snapchat/TikTok export guides, public or private visibility |
| Discover | Public answer feed, answer pages with OG images, reactions (4 kinds) |
| Share a reply as is | From any message (not ones flagged sensitive), share the reply to a story without answering it. Two modes: **With my link** (a frosted “📎 Lowkie ›” link pill under the sticker, styled like the Spotify link pill on Snapchat/Instagram, where the copied link sticker goes; the link points at the post the reply came from while it is open, else the send link) or **Reply only** (clean sticker, nothing under it; the link is copied for the story link sticker and included in WhatsApp/SMS text). Background: any style, or a photo taken with the camera or picked from the gallery, used full-bleed and untouched; drag the reply sticker up or down. Code: `src/components/inbox/reply-share-studio.tsx`, `src/lib/story-card/reply-card.ts` |
| Link pill instead of a URL | Story images never print a raw URL. Post, answer and reply cards carry the same “📎 Lowkie ›” pill right under the content (`paintLinkChip` in `src/lib/story-card/render.ts`); the real link is copied for the story link sticker. Link previews set `og:site_name` = Lowkie, so Snapchat’s own attachment pill also reads “Lowkie ›”, with the question as its title |
| Share like X to Snapchat | Snapchat uses its Creative Kit web link (`snapchat.com/scan?attachmentUrl=`): the camera opens with a Lowkie sticker card (from the page's `snapchat:sticker` tag) and the tappable link attached, like sharing a post from X. Posts, profiles, answers and shared replies each have a sticker (`/api/sticker/:kind/:key`) |
| Every app its own way | WhatsApp, Telegram, Messages, X and Facebook open with the link, which unfurls into a rich preview (`og:image`, title, site name Lowkie). Instagram and TikTok get the story image through the phone's share menu, with the link copied for the link sticker. Each share sheet shows the link's preview before you share (`src/components/share/link-preview.tsx`) |
| Shared reply pages | Two options: **Attach link** (the reply gets a page and Snapchat gets a big sticker in the chosen style with the link attached) or **Reply only** (just the image, no link anywhere). "Attach link" gives a reply its own page (`/r/:code`) so anyone tapping the story link can read it and answer the same post; the recipient can turn it off. Code: `src/server/services/reply-shares.ts`, `src/app/r/[code]/page.tsx` |
| Idea generator (no AI) | On-device engine: type any topic (or pick one of 11 vibes, or Surprise me) and get 5 fresh, postable ideas per tap: questions, hot takes, this-or-that, rate me, confessions. Recognises 20 topic areas (music, football, food, fashion, school, love, social media, Detty December…), blocks unsafe topics, never repeats in a session, works offline. Code: `src/lib/ideas/` |
| AI (Groq) | Reply assistant, moderation assistance, message categorisation. The old AI question endpoints remain but the app no longer calls them |
| Notifications | In-app notifications (new message, reply to a post, reactions, moderation, account), preferences, app badge |
| Safety | Heuristic and AI flagging, blurred sensitive messages, report queue, warn, suspend or ban, appeals, audit log, retention job |
| Admin | Overview, reports, users, appeals, analytics, platform settings, roles, audit log, break-glass sender lookup |
| PWA | Installable on Android and desktop, iOS Add to Home Screen guide, offline fallback, update prompt, shortcuts |

## Explicitly out of scope for V1

- **Any identity reveal** (paid or free), "hints", or anything that implies the sender can be unmasked. Consent is recorded *only* to keep that option open for the future (see DATABASE.md).
- Payments of any kind.
- Web Push notifications. The notification-channel abstraction is ready (ARCHITECTURE.md).
- Native app-store apps.

## Non-functional requirements

- Mobile-first, from 320px up to wide desktops, with safe areas and touch targets of at least 44px.
- Fast on ordinary mobile data: server rendering, small JS, self-hosted fonts, images resized on the device before upload.
- WCAG AA contrast, keyboard and screen-reader support, and respect for reduced-motion settings.
