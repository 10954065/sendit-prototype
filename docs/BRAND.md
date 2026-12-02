# Brand: Lowkie

## Choosing the name

We scored ten candidates from 1 to 5 on memorability, pronunciation, global appeal, fit for an anonymous product, and brandability. Domain availability was checked on 2 December 2026 through a registrar availability API. **Social handles could not be verified automatically and must be checked by hand** on Instagram, TikTok, X, Snapchat and Facebook before launch.

| # | Name | Memorable | Pronounce | Global | Fit | Brandable | Domain checked | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | **Lowkie** | 5 | 5 | 5 | 5 | 5 | `lowkie.app` ✅ available | Plays on "lowkey" (quietly, discreetly), slang used worldwide and by Ghanaian youth |
| 2 | Spillit | 5 | 5 | 4 | 5 | 4 | `spillit.chat` ✅, `.app`/`.co` ❌ | "Spill the tea"; clashes with the existing social app "Spill" |
| 3 | Psstbox | 4 | 3 | 4 | 5 | 3 | `psstbox.app` ✅ | Hard to say aloud, and spelling is ambiguous |
| 4 | Tellr | 3 | 4 | 4 | 4 | 3 | `tellr.chat` ✅ | Dropped vowel; generic |
| 5 | Nkomo | 4 | 3 | 2 | 4 | 4 | `nkomo.chat`/`.io` ✅, `.app` ❌ | Echoes Akan *nkɔmmɔ* ("conversation"); hard to say outside Ghana |
| 6 | Whispa | 5 | 5 | 4 | 5 | 2 | `whispa.chat` ✅ | Too close to Cadbury's Wispa (trademark risk) |
| 7 | Unsaid | 5 | 5 | 5 | 5 | 4 | all checked TLDs ❌ | Strong, but every domain we tried was taken |
| 8 | Psst | 5 | 4 | 5 | 5 | 3 | all checked TLDs ❌ | Very crowded name |
| 9 | Hushbox | 4 | 5 | 4 | 4 | 3 | `hushbox.app` ❌ | Taken |
| 10 | Murmur | 4 | 4 | 4 | 3 | 3 | `murmur.chat` ❌ | Taken; low energy |

**Decision: Lowkie.** It scored 5 on every criterion, and the `.app` domain (which comes with HTTPS by default) was free. *Re-check availability and do a trademark search before buying, since availability changes daily.*

## Logo

The logo is a coral rounded square holding a cream speech bubble. Inside the bubble is a **winking face**, the "lowkey" wink, and a small lime sparkle sits on top. The wordmark is "lowkie" in Bricolage Grotesque ExtraBold, converted to vector paths so it never depends on installed fonts.

- Source of truth: `scripts/generate-icons.mjs` and `src/components/brand/mark-paths.ts`
- Files: `public/brand/mark.svg`, `logo-light.svg` (ink wordmark), `logo-dark.svg` (cream wordmark)
- Icons: `public/icons/icon-{16…512}.png`, `maskable-{192,512}.png` (full-bleed, safe zone respected), `apple-touch-icon.png` (opaque), `public/favicon.ico` (16/32/48), `public/favicon.svg`
- Regenerate all of them with `npm run icons`

## Colour

| Token | Hex | Use |
|---|---|---|
| Coral | `#FF5B37` | Primary actions, brand. Buttons use **ink text on coral** (≈6:1 contrast) |
| Ink | `#16121F` | Text, dark surfaces |
| Cream | `#FFF6EA` | Light background |
| Lime | `#C8F560` | Highlights, success, active nav |
| Violet | `#7B3CFF` | AI and secondary accents |
| Night | `#120F1A` | Dark-mode background |
| Coral strong | `#C8381A` light / `#FF7A5C` dark | Coral text that passes AA |

Light and dark themes are CSS variables in `src/app/globals.css`. The app follows the system setting by default, and users can override it in Settings.

## Type

- **Display:** Bricolage Grotesque, 600 to 800. Headings, the wordmark and story cards.
- **Body:** Figtree, 400 to 800.

Both are self-hosted through `next/font`, so there are no third-party font requests.

## Voice

Playful, warm and short. Safety copy is plain and calm. We never promise "100% untraceable": we explain the limits of anonymity honestly (see the Privacy Policy).

## Visual language

Thick ink outlines (2px), chunky rounded shapes, a hard offset "sticker" shadow on primary buttons, and grain texture on hero sections. Empty states use original illustrations in the same style (`src/components/brand/illustrations.tsx`).

## Third-party logos in share buttons

The share sheet and the link card show the WhatsApp, Instagram, Snapchat, TikTok, X and Facebook logos on each platform's own brand colour (`src/components/share/social-icons.tsx`).

- The glyph paths come from [Simple Icons](https://simpleicons.org) v16.39.0 (CC0 1.0), copied into `src/components/share/social-paths.ts`, so the whole icon package isn't shipped.
- The logos are trademarks of their owners. They are used only to label "share to" actions, unmodified and at their brand colours, as each platform's brand guidelines allow for share buttons. Don't recolour, stretch or combine them with the Lowkie mark.
- WhatsApp, X and Facebook open the platform with the text and link ready to post. Instagram, Snapchat and TikTok don't let websites post for you, so their tiles save the image and copy the link, then show the user exactly where to paste it.
