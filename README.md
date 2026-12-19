# Spotin

**Spotin** is an Entertainment & Local Discovery web platform for browsing movies, TV series, upcoming airing schedules, anime, and entertainment news alongside verified neighborhood events and local partner perks.

- **Live Production URL:** https://spotin.spotinmyapps.workers.dev
- **Hosting:** Cloudflare Workers (Static Assets) via `.github/workflows/deploy-web.yml`
- **Backend:** Appwrite TablesDB (`spotin_db`, Database ID `6b2560ea0007d621f443`)

## Features

- **Vibrant Multi-Accent Home Layout (`web/src/pages/HomePage.tsx`):** Obsidian dark base (`#07090F` / `#0E131F` / `#151C2C`) with distinct category accents (**Cyan→Violet** brand gradient, **Coral** live sports, **Amber** movies, **Magenta** anime, **Indigo** TV series, **Emerald** local events & offers, **Violet** communities & private groups) plus shimmer loaders. Structured top-to-bottom as: **Compact Live Ticker Strip** (`"Updated X min ago"` pill) → **5s Auto-Sliding Featured Spotlight** → **Quick Category & Mood Bar** → **Movies Spotlight Row** → **Anime & Series Row** (with Episode Check-In cues) → **Events & Sports Near You** (dark map + 3 cards with inline **Interested / Going** RSVP & **Get Directions**) → sleek **Hosting an Event or Gathering?** banner → **Latest News Feed**.
- **Decluttered Header & Two-Line Menu (`=`):** Clean navigation bar with logo, 7 core tabs, **Search** icon (`Ctrl+K` / `/`), and a slide-down **Two-Line Menu** housing Profile/Auth, Dark/Light toggle, **Smart Reminders**, Watchlist & Saved Lists, Submit an Event, **Review Queue**, Android App download, and Terms & Privacy.
- **Unified Sports (`web/src/pages/Sports.tsx` & `android/.../SportsScreen.kt`):** Two clear tabs—**Live & Online** (real keyless **Cricket**, **Football**, and **Formula 1** scoreboards + official **Esports** schedules) and **Nearby Sports Events** (local tournaments, 5K runs, cycling rides, and screening nights with city pills, opt-in distance sorting, List/Map toggle, entry fee formatting, **Verified Host** badges, RSVP counts, **Get Directions**, **Share**, and **"+ Host a Sports Event"**).
- **Interactive Event Map & India-Boundary Compliance (`web/src/components/EventMap.tsx`):** Zero-API-key bundled **Leaflet + OpenStreetMap** (`tile.openstreetmap.org`) enhanced with **`@india-boundary-corrector/leaflet-layer`** (`extendLeaflet(L)` + `L.tileLayer.indiaBoundaryCorrected`) and a self-hosted `web/public/india_boundary_corrections.pmtiles` asset (bypassed by `sw.js` `v3` for byte-range safety). Auto-fits to the selected city/event pins while preserving accurate official India borders when zooming out. Uses a dark-mode CSS filter scoped strictly to `.leaflet-tile-pane` so **Coral** sports pins, **Emerald** event pins, and **Violet** offer pins retain crisp contrast, with one-tap **Google Maps Directions** (`geo:` intent on Android).
- **Public & Private / Invite-Only Group Events (`web/src/components/SubmitDiscoveryModal.tsx` & `android/.../SubmitEventSheet.kt`):** Anyone—apartments, gated societies, friend groups, families, clubs, college groups, or independent hosts—can organize **Public** events (submitted to the `/review` moderation queue) or **Private / Invite-Only** gatherings (hidden from public feeds, maps, and search). Includes **Organizer Type** pills, expanded categories (`Movie Night`, `Picnic / Outing`, `Potluck / Dinner`, `Game Night`, `Sports / Turf`, `Music / Jam`, `Workshop`, `Festival / Celebration`, `Meetup`, `Other`, plus offers/places for public listings), optional **Max Guests** with live spots remaining, a **"What to Bring"** note, short **Invite Code** lookup (**Have an Invite?**), and one-tap **Share Invite Link** (`/?invite=<code>`).
- **Newcomer Submissions, `/review` Queue & Anonymous Stats (`web/src/pages/ReviewQueuePage.tsx`):** Public submissions land cleanly as **Submitted for Review** inside `/review` with **Approve**, **Mark Officially Confirmed**, and **Decline** controls alongside anonymous snapshot totals (active listings, cities covered, reviews, comments, RSVPs, pending submissions).
- **RSVPs & Free Digital Event Pass (`web/src/components/DigitalEventPassModal.tsx`):** Tap **Interested** or **Going** on any public or private event; free events automatically generate a shareable digital pass with a deterministic locally-generated SVG QR code.
- **Universal Ratings, Reviews, Threaded Comments & Episode Check-In (`web/src/components/ReviewsAndComments.tsx`):** Rate and review movies, series, anime, local events, offers, and matches (1–5 stars, spoiler blur toggle, helpful upvote, edit/delete own, report) plus 1-level threaded comments and **"Mark Ep X Watched"** check-ins for series and anime.
- **Share Links, Invite Links & Collections:** One-tap `navigator.share()` / copy link for public items (`/?item=<id>`) and private gatherings (`/?invite=<code>`) with automatic deep-link opening, plus shareable themed lists & collections inside `WatchlistPage.tsx` (`Intent.ACTION_SEND` on Android).
- **Safer Links & Lean Storage:** `sanitizeExternalUrl()` upgrades `http://` to `https://`, strips tracking parameters (`utm_*`, `fbclid`, etc.), and rejects unsafe schemes or bad redirects; `scripts/sync-feeds.mjs` caps article/schedule summaries at **360 chars** while keeping automatic pruning active.
- **Database-Swappable Adapter (`web/src/lib/data/SpotinDataAdapter.ts`):** Routes catalog, watchlist, submission, and verification calls through one clean interface so switching backends (e.g., Supabase, PostgreSQL, Turso) later requires changing only one file.
- **Global Search (`Ctrl+K` / `/`):** Instant search modal across movies, series, anime, headlines, live sports fixtures, local sports events, and nearby events/offers with scope filters, quick searches, keyboard navigation, and direct Quick-View opening.
- **Ask Spotin Assistant (`web/src/components/SpotinAssistant.tsx` & `android/.../SpotinAssistantSheet.kt`):** Floating Cyan→Violet action button opening a compact chat drawer with starter chips (`"What's happening today?"`, `"Top rated movies"`, `"Airing anime"`, `"Free events near me"`, `"How to host an event?"`), clickable result cards (opening Quick-View, **Get Directions**, **Host Event**, or Nearby/Sports tabs), a natural ~1 second animated typing indicator before each reply, and a zero-cost local intent engine (`SpotinAssistantAdapter`) that queries loaded Spotin data by city, category, rating, date, or `"free"`. Supports an optional HTTPS-only remote endpoint via `VITE_AI_ASSISTANT_ENDPOINT` with zero UI changes.
- **Opt-In Smart Reminders:** Header toggle in the Two-Line Menu plus per-item **Remind Me** buttons (requests browser notification permission strictly on user click).
- **Offline-Ready PWA & Home Screen Icons:** Full Web App Manifest (`web/public/manifest.json`), generated PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, padded `pwa-maskable-512x512.png`, and iOS `apple-touch-icon.png`), offline service worker (`web/public/sw.js` `v2`, enabled only in production builds so local Vite HMR/deps are never cached), offline status banner, one-tap browser install button (`usePWAInstall()`), and mobile bottom navigation with safe-area padding.
- **Keyless-First Entertainment Stack & Hardened 2-Hour Sync:** Scheduled GitHub Actions job (`.github/workflows/sync-feeds.yml`, `cron: "17 */2 * * *"`, `concurrency` guarded) logs **IST** start/finish timestamps and per-category counts directly to `$GITHUB_STEP_SUMMARY`. **Zero TMDB dependency:**
  - **Movies (Multi-Source Feeds + Optional OMDb):** Variety, Deadline, The Hollywood Reporter, IndieWire, FirstShowing, Collider, and Screen Rant — optionally enriched with IMDb rating, year, runtime, and genre when `OMDB_API_KEY` is set.
  - **TVmaze (CC BY-SA):** Rolling today + 7-day schedules (never calls archival `/shows?page=0`).
  - **Anime (AniList + Jikan + Kitsu):** Airing schedules & seasonal SFW anime deduplicated by title across AniList GraphQL (`isAdult: false`), Jikan (MyAnimeList public API), and Kitsu.
  - **Series, Anime & News Feeds:** What's on Netflix, TVLine, TV Insider, Decider, MyAnimeList News, Crunchyroll News, Anime Corner, Anime UK News, CBR, Anime News Network, The A.V. Club, ComicBook, and IGN Movies.
  - **URL Safety & Storage Pruning:** Strips tracking parameters (`utm_*`, `fbclid`, etc.), rejects bad redirect hosts, deletes `news_feed` rows older than 14 days (capped at 150), and drops outdated shows earlier than 2 days ago; user-generated tables stay untouched.
- **Local Currency Formatting (`web/src/lib/currency.ts`):** Formats entry fees, offers, and minimum bills by city (`₹`, `$`, `€`, `£`, `"Free"` for `0`).
- **Legal & Privacy Page (`web/src/pages/Legal.tsx`):** Accessible from the footer, Two-Line Menu, Profile, and Sign-In modal covering source attribution, no unauthorized streams, community guidelines, privacy-first location, account data & deletion rights, and local offers disclaimer.
- **Direct Android APK & Native App (`android/`):** Defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` (forwarded via `VITE_APK_DOWNLOAD_URL` in `.github/workflows/deploy-web.yml` and `.env.example`) for **Android 7.0+ (API 24)**. Includes native `HomeScreen` (5s auto-sliding spotlight, mood picker, inclusive host banner), `SportsScreen` (**Live & Online** + **Nearby Events**), `NearbyScreen` with **Host Event** (`SubmitEventSheet`) & **Invite Code** lookup, `SpotinDetailBottomSheet` (Invite-Only badge, organizer type, spots left, **What to Bring**, **Share Invite Link**), `geo:` Maps navigation, `Intent.ACTION_SEND` sharing, RSVP, reminders, episode check-in, and in-sheet reviews/comments.
- **Communities & Watchlist:** Topic-based groups with spoiler blur toggles, reactions, mute/report controls, Guest Mode local watchlist, and private owner-only account sync (`Permission.read/update/delete(Role.user(userId))`).

## Tech Stack

- **Web Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Service Worker (`web/public/sw.js`)
- **Native Android App:** Kotlin 2.0, Jetpack Compose, Material 3, Navigation Compose, Coil, OkHttp, Chrome Custom Tabs (`android/`)
- **Backend SDK:** Appwrite Web SDK (`TablesDB`, `Account`)
- **Feed Sync Script:** Node.js 22, `node-appwrite`, `fast-xml-parser` (`scripts/sync-feeds.mjs`)
- **Typography:** Outfit (display), Plus Jakarta Sans (body), JetBrains Mono (tabular metadata & checksums)
- **CI/CD:** GitHub Actions deploying `web/dist` to Cloudflare Workers (`deploy-web.yml`), 2-hour scheduled sync (`sync-feeds.yml`), and automated APK releases (`build-android.yml`)

## Environment Variables

Configure public identifiers in your frontend build environment (never commit secrets or `.env` files):

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `VITE_APPWRITE_ENDPOINT` | Frontend & Android CI | Optional | Public Appwrite API endpoint (falls back to curated preview if unset) |
| `VITE_APPWRITE_PROJECT_ID` | Frontend & Android CI | Optional | Public Appwrite project ID |
| `VITE_APPWRITE_DATABASE_ID` | Frontend & Android CI | Optional | Appwrite database ID (defaults to `spotin_db`) |
| `VITE_APK_DOWNLOAD_URL` | Frontend & `deploy-web.yml` | Optional | Direct `https://` URL to `spotin.apk` (defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`) |
| `VITE_AI_ASSISTANT_ENDPOINT` | Frontend | Optional | Optional `https://` endpoint for swapping the default local **Ask Spotin** assistant with an external service |
| `APPWRITE_API_KEY` | GitHub Action Secret | For live sync | Server API key used strictly inside `.github/workflows/sync-feeds.yml` |
| `OMDB_API_KEY` | GitHub Action Secret | Optional | Enables IMDb rating, year, runtime, and genre enrichment for trending movie titles in `sync-feeds.mjs` (skipped gracefully if unset) |
| `KEYSTORE_BASE64` / `KEYSTORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD` | GitHub Action Secrets | Optional | Signed release keystore secrets for `.github/workflows/build-android.yml` (falls back to debug preview APK if omitted) |

## Local Development & Verification

```bash
npm install
npm run dev
```

Verify sync script syntax, TypeScript types, and production build:

```bash
node --check scripts/sync-feeds.mjs
cd web
npx tsc --noEmit
npm run build
```

Dry-run the keyless feed sync locally without writing to Appwrite:

```bash
node scripts/sync-feeds.mjs
```

## Documentation

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full architecture, security practices, 2-hour sync pipeline, pruning rules, and Phase A–E status.

## Cloudflare Workers Note

Do **not** create `web/public/_redirects`. Cloudflare Workers Static Assets rejects `_redirects` files with error code `100324`.

## Attribution & Legal Boundary

Spotin credits **TVmaze (CC BY-SA)**, **AniList**, and the verified public RSS publishers listed above. Spotin indexes official metadata, reference links, verified public events, and partner offers only and does **not** host, link, or promote unauthorized streaming, scraping, or piracy sources.