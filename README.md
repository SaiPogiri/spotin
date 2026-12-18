# Spotin

**Spotin** is an Entertainment & Local Discovery web platform for browsing movies, TV series, upcoming airing schedules, anime, and entertainment news alongside verified neighborhood events and local partner perks.

- **Live Production URL:** https://spotin.spotinmyapps.workers.dev
- **Hosting:** Cloudflare Workers (Static Assets) via `.github/workflows/deploy-web.yml`
- **Backend:** Appwrite TablesDB (`spotin_db`, Database ID `6b2560ea0007d621f443`)

## Features

- **Consumer-Ready Copy & Brand Identity:** Clean everyday wording across every screen (zero developer jargon visible to users), animated GIF logo slot (`/spotin-logo.gif`) with graceful SVG fallback (`/spotin-logo.svg`) respecting `prefers-reduced-motion`, and an **Obsidian + Electric Cyan / Indigo** palette (`#07090f` / `#0f1420` / `#22d3ee` / `#818cf8` dark; `#f4f7fb` / `#ffffff` / `#0284c7` / `#4f46e5` light).
- **Global Search (`Ctrl+K` / `/`):** Instant search modal (`web/src/components/GlobalSearchModal.tsx`) across movies, series, anime, headlines, live sports fixtures, and nearby events/offers with scope filters (`All`, `Entertainment`, `Nearby`, `Headlines`, `Sports`), quick searches, keyboard navigation, and direct Quick-View opening.
- **Live & Happening Now Strip:** Horizontal strip above the Hero Carousel highlighting live/upcoming sports fixtures from real public scoreboards, airing anime/TV episodes, and active local events/offers—every item opens the Quick-View `DetailModal`.
- **Clickable Quick-View Detail Modal:** Every card across Home, Entertainment, Sports, Calendar, Search, and Explore Nearby opens an accessible dialog / mobile bottom sheet (`Enter`/`Space`/`Escape` keyboard support) with artwork fallback, category label, rating (hidden when unavailable), status, release date or airing schedule, summary, source credit, **Save to Watchlist** action, and **"Open on {Source}"** external link (`target="_blank" rel="noopener noreferrer"`).
- **Dedicated Movies Aggregation & 2-Hour Keyless Sync:** Scheduled GitHub Actions job (`.github/workflows/sync-feeds.yml`, `cron: "17 */2 * * *"`) syncs with zero third-party API keys and automatically prunes expired rows:
  - **Dedicated Movie Feeds (promoted into `entertainment_items` as `type: "movie"` AND merged inside `EntertainmentPage`):** Variety (`/v/film/feed/`), Deadline (`/category/film/feed/`), The Hollywood Reporter (`/c/movies/feed/`), IndieWire (`/c/film/feed/`), FirstShowing, Collider, and Screen Rant (`/feed/movies/`).
  - **TVmaze (CC BY-SA):** Rolling today + 7-day `/schedule/web` and `/schedule?country=US` episodes (archival `/shows?page=0` removed).
  - **AniList GraphQL:** Current/upcoming airing schedules and trending seasonal anime (`isAdult: false`).
  - **Series, Anime & News RSS:** What's on Netflix, TVLine, TV Insider, Decider, MyAnimeList News, Crunchyroll News, Anime Corner, Anime UK News, CBR, Anime News Network *(skipped gracefully if blocked by edge rules)*, The A.V. Club, ComicBook, and IGN Movies.
  - **Storage Pruning:** Deletes `news_feed` rows older than 14 days (capped at newest 150) and removes outdated shows/schedules earlier than 2 days ago while leaving user-generated tables (`watchlists`, `profiles`, `communities`, `local_events`, `promotions`) untouched.
- **Live Sports (No Fake Scores):** `web/src/lib/sportsAdapter.ts` fetches live keyless HTTPS scoreboards for **Cricket**, **Football** (Premier League, La Liga, Champions League), and **Formula 1**, with refresh controls, `Live` / `Final` / `Scheduled` / `Upcoming` badges, and official schedule links for **Esports** (VALORANT Esports, HLTV CS2, LoL Esports).
- **Local Currency Formatting (`web/src/lib/currency.ts`):** Formats ticket prices, offers, and minimum bills using `Intl.NumberFormat` by city (`₹` for India, `$` for US, `€` for Europe, `£` for UK, `"Free"` for `0`).
- **Offline-Ready PWA & Home Screen Icons:** Full Web App Manifest (`web/public/manifest.json`), generated PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, padded `pwa-maskable-512x512.png`, and iOS `apple-touch-icon.png`), offline service worker (`web/public/sw.js` with network-first navigation/sports fallback and private route exclusion), offline status banner, one-tap browser install button (`usePWAInstall()`), and mobile bottom navigation (`Home`, `Watch`, `Nearby`, `Calendar`, `Profile`) with safe-area padding.
- **Legal & Privacy Page (`web/src/pages/Legal.tsx`):** Accessible from the footer, Profile, and Sign-In modal covering source attribution, no unauthorized streams, community guidelines & reporting, privacy-first session location, account data & deletion rights, and local offers disclaimer.
- **Verification Status Badges:** Standardized trust labels for local listings — `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired`.
- **Direct Android APK & Native App (`android/`):** Defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` (forwarded via `VITE_APK_DOWNLOAD_URL` in `.github/workflows/deploy-web.yml` and `.env.example`) for **Android 7.0+ (API 24)** with a friendly 4-step install guide. See [`android/README.md`](./android/README.md) for the native Kotlin + Jetpack Compose app and `.github/workflows/build-android.yml` automated release builder.
- **Privacy-First Local Discovery:** Quick-select city pills (`Visakhapatnam`, `Hyderabad`, `Bengaluru`, `All Cities`), manual area search, explicit opt-in **"Use My Location"** button (tab-scoped `sessionStorage` only—never auto-prompted on load or saved to Appwrite), Haversine distance filtering (`1 km`–`50 km`), category filters, **"+ Submit Discovery"** modal with privacy reminder banner, and **Confirm Active / Report Expired** actions in Quick-View.
- **Auth, Cross-Device Watchlist & Release Calendar:** Guest Mode keeps a device-only watchlist. Signing in enables private account sync (`Permission.read/update/delete(Role.user(userId))`) with a one-click merge button, simple status toggles (`Plan to Watch`, `Watching`, `Completed`, `Remove`), and a chronological **Today / This Week / Upcoming** Release Calendar in your local time zone.
- **Communities:** Topic-based groups with spoiler blur toggles, reactions, mute controls, report modal, and community guidelines.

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
| `APPWRITE_API_KEY` | GitHub Action Secret | For live sync | Server API key used strictly inside `.github/workflows/sync-feeds.yml` |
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