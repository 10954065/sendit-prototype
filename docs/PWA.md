# Progressive Web App

## What's implemented

| Piece | Where |
|---|---|
| Manifest (`/manifest.webmanifest`) | `src/app/manifest.ts`: name, short_name, description, `id`, `start_url=/home?source=pwa`, `scope=/`, `display: standalone`, theme `#FF5B37`, background `#FFF6EA`, portrait, categories, icons 48 to 512, maskable 192/512, screenshots (narrow and wide), shortcuts (Inbox, Share my link, Discover) |
| Icons | `public/icons/*` generated from the vector logo by `npm run icons`, plus `favicon.ico` (16/32/48), `favicon.svg` and `apple-touch-icon.png` (180, opaque) |
| iOS metadata | `apple-mobile-web-app-capable`, `apple-mobile-web-app-title=Lowkie`, `apple-mobile-web-app-status-bar-style=black-translucent`, `apple-touch-icon`, `viewport-fit=cover` |
| Service worker | `scripts/sw.template.js`, stamped with the build version into `public/sw.js` by `scripts/build-sw.mjs` (runs on `prebuild`/`predev`) |
| Registration and updates | `src/components/pwa/pwa-provider.tsx` (production only). When a new version is waiting, a toast offers **Update**; the page reloads **only** after the user taps it. |
| Install experience | `src/components/pwa/install-card.tsx`: a contextual card on Home, never a modal. Uses the native `beforeinstallprompt` on Android and desktop Chromium; shows a step-by-step Safari "Add to Home Screen" guide on iPhone, with a note to switch to Safari when opened in another iOS browser. **Not now** snoozes it for 14 days (stored in `localStorage`). Settings → App always offers install help. |
| Offline | `public/offline.html` is a branded, self-contained page shown for failed navigations. The send form detects being offline, says clearly that the message was **not** sent, keeps the draft and offers Retry. An offline banner appears app-wide. |
| Native feel | Bottom navigation with safe-area padding, `100dvh` layouts, `interactive-widget=resizes-content` (keyboard), a sticky send button, bottom sheets on native `<dialog>`, 44px or larger touch targets, haptics where supported (Android), app badge with the unread count (Chromium) |

## Caching policy (`sw.js`)

| Request | Strategy |
|---|---|
| `/_next/static/*` (content-hashed) | Cache first |
| `/icons/*`, `/brand/*`, `favicon.svg`, manifest | Stale-while-revalidate |
| Page navigations | **Network only**, falling back to `offline.html`. HTML is **never cached**, so private inbox pages never persist on the device. |
| `/api/*` | Never handled by the service worker (no caching of private data, auth or AI) |

Old `lowkie-*` caches are deleted on activation. The precache holds only the offline page and brand assets.

## Verified by tests (`tests/e2e/pwa.spec.ts`)

- The manifest is valid and complete, and every icon and screenshot URL returns a PNG with **exactly** its declared size.
- iOS meta tags and the theme colour are present.
- **Chrome DevTools Protocol `Page.getInstallabilityErrors` returns zero errors**, and the manifest parses without errors.
- The service worker registers and takes control of the page; offline navigation shows the offline page.
- No `/api/*` response and no private page ends up in Cache Storage.
- The install card triggers the browser prompt, and "Not now" snoozes it.
- On iPhone, the guide appears instead of a fake install button.

## Platform notes and honest limitations

- **iOS/iPadOS:** install only through Safari → Share → Add to Home Screen. iOS has no `beforeinstallprompt`. Web Push on iOS requires iOS 16.4+ *and* an installed app; it isn't part of V1. Vibration is unsupported. Badging needs push permission on iOS.
- **Android:** Chrome, Edge and Samsung Internet support install prompts. The installed icon uses the maskable icon.
- **Desktop:** Chrome and Edge support install; Firefox desktop doesn't support installing PWAs.
- Splash screens: Android builds them from the manifest name, icon and background colour. iOS shows the background colour; per-device `apple-touch-startup-image` assets were not generated, which is optional.

## Regenerating assets

```bash
npm run icons     # logo, icons, favicon, OG image, wordmark paths
# manifest screenshots (needs a running instance and a demo account):
BASE_URL=http://localhost:3000 SHOT_EMAIL=… SHOT_PASSWORD=… SHOT_USERNAME=… SHOT_SEED=1 node scripts/capture-screenshots.mjs
```

## Share watermark, link previews and SEO

- **Watermark.** Every exported answer card and post card has a small Lowkie logo (mark and wordmark) in a bottom strip inside the area social apps do not cover. No link or extra text. It stays even when the user turns off the "Send me an anonymous message" call to action, so anyone who sees the image knows where it came from.
- **Link previews.** Profiles, send links, `/s/` short links, `/p/` post links and public answers all produce 1200×630 preview images showing the domain. The images are CDN-cacheable.
- **SEO.**
  - Canonical URLs on every public page.
  - JSON-LD: Organization, WebSite and WebApplication on the landing page, ProfilePage on profiles, QAPage on public answers.
  - A dynamic `sitemap.xml` (fixed pages, public profiles with public answers, public answers).
  - A `robots.txt` that blocks private areas but lets preview crawlers reach images.
  - `noindex, follow` on thin send pages.
  - Optional `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION`. After launch, submit `https://lowkie.link/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Mobile gestures

All gestures use touch events (they keep flowing while the page scrolls), lock to one axis after 10px so normal scrolling is never blocked, and ignore form fields and sideways scrollers. Shared hook: `src/lib/use-swipe.ts`.

- **Inbox:** swipe the envelope grid left or right to move between All, Unread, Pinned, Answered and Archived. The grid follows your finger.
- **Bottom sheets:** drag the grab bar down to close. Sheets slide up when they open.
- **Back:** swipe in from the left edge on any inner page (iPhone home-screen apps lose Safari's own back gesture).
- **Admin:** swipe between sections; on a report, swipe right to go back. Section tabs are one scrollable row on phones.

## Inbox envelopes

The inbox list never shows message text. Each message is a sealed envelope tile (colour, category seal, time, post tag). Opening it shows the message with a small "letter opening" animation. Read messages show an opened envelope.
