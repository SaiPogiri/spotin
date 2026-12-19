# Spotin Architecture

## Overview

Spotin is a static React + TypeScript single-page application bundled with Vite inside `web/` and deployed to **Cloudflare Workers (Static Assets)** at `https://spotin.spotinmyapps.workers.dev`. Dynamic catalog, news, event, promotion, authentication, and watchlist persistence connect directly to **Appwrite** (`spotin_db`, ID `6b2560ea0007d621f443`) using public client identifiers only.

When `VITE_APPWRITE_*` variables are absent or unreachable, or whenever any individual Appwrite table returns `0` rows, Spotin gracefully falls back per table to a balanced curated preview catalog (`web/src/data/curatedPreview.ts`) with local static artwork served from `web/public/images/` and a subtle inline `"Showing curated preview"` indicator.

## What Has Been Built

- **Design System & Theme Engine (`web/src/index.css`, `web/src/components/ThemeToggle.tsx`):**
  - **Cinematic Obsidian + Electric Cyan / Indigo** palette with CSS custom properties for Dark Mode (default: `#07090f` background, `#0f1420` surface, `#161d2e` elevated surface, `#22d3ee` cyan accent, `#818cf8` indigo secondary) and Light Mode (`#f4f7fb` background, `#ffffff` surface, `#eaf0f7` elevated surface, `#0284c7` sky accent, `#4f46e5` indigo secondary), powered by Tailwind CSS v4 `@custom-variant dark`.
  - WCAG-safe `--accent-fg` (`#07090f` on dark cyan, `#ffffff` on light sky) ensures crisp contrast on all buttons, active tabs, and avatars.
  - Theme preference (`spotin-theme`), Guest Mode watchlist (`spotin-guest-watchlist`), and Guest followed teams (`spotin-followed-teams`) are the only values persisted in `localStorage`. No passwords, session tokens, or private user profiles are ever written to `localStorage`.
  - `scroll-margin-top: 80px` applied to headings and sections so sticky navigation never clips scrolled anchor targets.
- **Brand Assets & PWA Icons (`web/public/spotin-logo.svg`, `web/public/pwa-*.png`, `web/public/apple-touch-icon.png`, `web/src/components/SpotinLogo.tsx`, `web/public/images/*`):**
  - Supports an optional animated `/spotin-logo.gif` with clean `onError` fallback to the crisp Obsidian `#0F1420` + **Cyan → Indigo (`#22D3EE` → `#818CF8`)** gradient pin SVG; respects `prefers-reduced-motion` automatically.
  - Progressive Web App manifest at `web/public/manifest.json` (`display: "standalone"`, `#07090F`, `viewport-fit=cover` in `web/index.html`) with separate `any` icons (`pwa-192x192.png`, `pwa-512x512.png`, `spotin-logo.svg`), a padded full-bleed `maskable` icon (`pwa-maskable-512x512.png`), and iOS `apple-touch-icon.png` (180×180).
  - Offline-capable Service Worker at `web/public/sw.js` (`spotin-shell-v2` / `spotin-runtime-v2`, registered only when `import.meta.env.PROD` in `web/src/main.tsx` with automatic dev-mode unregistration and Vite module bypass): precaches app shell and icons, uses network-first with cached fallback for SPA navigations and public sports scoreboards, stale-while-revalidate for static assets, cache-first for Google Fonts, and explicitly bypasses private auth/account/watchlist requests. `web/vite.config.ts` sets `resolve.dedupe: ["react", "react-dom"]` to guarantee a single React runtime.
  - Self-hosted static showcase imagery inside `web/public/images/`.
- **Sticky Navigation, Global Search & Shell (`web/src/components/TopNav.tsx`, `web/src/components/GlobalSearchModal.tsx`, `web/src/lib/pwa.ts`, `web/src/App.tsx`):**
  - Glassmorphism sticky header (`position: sticky; top: 0; z-index: 50; backdrop-filter: blur(14px)`) with cyan→indigo active underline, compact **Search** trigger (`Ctrl+K` / `/` shortcut), opaque surface backing, and bottom hairline border.
  - `GlobalSearchModal` searches across entertainment items, headlines, nearby events, local offers, and live sports fixtures (lazy-loaded on open) with scope tabs, quick searches, keyboard arrow navigation, and direct `DetailModal` integration.
  - `useOnlineStatus()` surfaces a clean offline notice banner when connectivity drops; `usePWAInstall()` captures `beforeinstallprompt` for one-tap installation inside `InstallAppModal` with iOS Safari guidance and `standalone` detection.
  - Responsive drawer menu and mobile bottom navigation bar (`z-40`, `Home`, `Watch`, `Nearby`, `Calendar`, `Profile`) with safe-area padding.
- **Quick-View Detail Modal (`web/src/components/DetailModal.tsx`):**
  - Accessible dialog (`z-[60]`, `role="dialog"`, `Enter`/`Space`/`Escape` keyboard support, backdrop close) triggered by clicking any card in **Trending Entertainment**, **Upcoming Releases**, **Latest News & Feed Updates**, or **Explore Nearby**.
  - Displays artwork or gradient fallback, category pill, rating, status (`Upcoming`, `Airing Today`, `Released`, `Scheduled`, `Live Feed`, or `VerificationBadge`), release date / airing schedule, address, concise summary, source name, last updated timestamp, **Save to Watchlist** action, lightweight **Confirm Active / Report Expired** buttons for local listings, and an HTTPS-validated **"View Full Details on {Source}"** primary link (`target="_blank" rel="noopener noreferrer"`).
- **Host / Submit Event Modal (`web/src/components/SubmitDiscoveryModal.tsx` & `android/.../SubmitEventSheet.kt`):**
  - Supports **Public Events** (submitted to the `/review` queue) and **Private / Invite-Only Events** (apartments, gated societies, friend groups, families, colleagues) stored strictly under `spotin-private-events-v1` via `SpotinDataAdapter` (excluded from public feeds, maps, and search).
  - Includes **Organizer Type** pills (`Friend Group`, `Apartment / Society`, `Club / Community`, `College Group`, `Independent Host`), expanded event categories (`Movie Night`, `Picnic / Outing`, `Potluck / Dinner`, `Game Night`, `Sports / Turf`, `Music / Jam`, `Workshop`, `Festival / Celebration`, `Meetup`, `Other`, plus public offer categories), optional **Max Guests** (displaying spots remaining), **"What to Bring"** note, **Invite Code** lookup, one-tap **Share Invite Link** (`/?invite=<code>`), and HTTPS-only link validation.
  - Preserves **Get Directions**, **Interested / Going** RSVP, **Digital Event Pass (QR)** on free gatherings, and a privacy reminder banner for public listings warning users to redact phone numbers, payment details, and personal addresses.
- **Direct Android Distribution (`web/src/components/InstallAppModal.tsx`, `web/src/lib/appConfig.ts`, `android/`):**
  - Accessible modal / mobile bottom sheet (`z-[60]`) defaulting to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` and overridable via `VITE_APK_DOWNLOAD_URL` (forwarded in `.github/workflows/deploy-web.yml` and documented in `.env.example`, strictly `https://`).
  - Displays version, release date, file size, minimum Android API level (`Android 7.0+ (API 24)`, matching `android/app/build.gradle.kts` `minSdk = 24`), SHA-256 checksum with copy button, one-tap Web App install (`usePWAInstall()`), and 4-step sideload instructions.
- **Trust & Verification UI (`web/src/components/VerificationBadge.tsx`):**
  - Supports `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired`.
- **Auth Context & Modal (`web/src/lib/auth.tsx`, `web/src/components/AuthModal.tsx`):**
  - Appwrite `Account` SDK wrapper supporting **Guest Mode** (default) and **Registered Mode** (Email + Password Sign Up, Sign In, Sign Out).
  - Validates email format and password minimum length (8 chars) with friendly error messages and zero exposed stack traces.
  - Navbar **Guest** button opens `AuthModal`; when signed in, renders an account dropdown with **Profile**, **Watchlist**, and **Sign Out**.
- **Unified Watchlist Sync (`web/src/lib/watchlist.ts`):**
  - Shared `useWatchlist()` hook powering `DetailModal`, `HomePage`, `EntertainmentPage`, `CalendarPage`, and `WatchlistPage`.
  - **Guest Mode:** reads/writes device-only `localStorage` (`spotin-guest-watchlist`) with an explicit inline notice.
  - **Signed-in Mode:** reads/writes Appwrite `watchlists` table in `spotin_db` using owner-only permissions (`Permission.read/update/delete(Role.user(userId))`), falling back cleanly to local state if unavailable.
  - Offers a one-click **"Sync local items to account"** merge flow on sign-in.
- **Discovery Pages (`web/src/pages/*`):**
  - `HomePage.tsx`: **Live & Happening Now** strip (live/scheduled sports, airing anime/TV, active local offers/events with pulsing cyan dot) above the full-width hero carousel, category filter pills, momentum-scrolling carousels, newest-first news grid, and Bento grid for local events & perks formatted with `formatLocalCurrency`.
  - `EntertainmentPage.tsx`: Searchable catalog merging `entertainment_items` with `newsFeed` `category === "movie"` entries (plus curated fallback so Movies is never empty), format filter pills, genre selector, hidden rating when `null`, and clickable Quick-View cards.
  - `ExploreNearbyPage.tsx` + `web/src/lib/geo.ts` + `web/src/lib/currency.ts`: Manual city pills, area search, explicit opt-in **"Use My Location"** button, Haversine distance filtering, category pills, local currency formatting (`₹`, `$`, `€`, `£`, `"Free"`), and **"+ Submit Discovery"** trigger.
  - `CalendarPage.tsx`: Chronological timeline grouped by **Today**, **This Week**, and **Upcoming** (strictly `>= today`), filter pills (`All`, `Anime`, `Series`, `Movies`, `Saved Only`), local time-zone airing times (`Intl.DateTimeFormat`), Save toggle, and clickable `DetailModal` cards.
  - `Sports.tsx` + `web/src/lib/sportsAdapter.ts`: Live keyless HTTPS scoreboards for **Cricket**, **Football** (EPL, La Liga, Champions League), and **Formula 1**, with manual refresh, updated timestamp, `Live` / `Final` / `Scheduled` / `Upcoming` badges, local kickoff times, **Follow Team** toggles, and official schedule hub links for **Esports** (zero mock scores).
  - `Communities.tsx`: Topic-based groups, **Community Guidelines** banner, **Spoiler Tag & Blur Toggle**, expandable comments, upvote reactions, mute control, **Report** modal, and authenticated post composer with graceful local fallback.
  - `WatchlistPage.tsx`: Friendly guest-mode notice, one-click cloud merge button, status toggles (`Plan to Watch`, `Watching`, `Completed`), progress counter, favorite toggle, and `Remove`.
  - `ProfilePage.tsx`: Consumer-friendly email/password sign-in, privacy summary, and link to `LegalPage`.
  - `Legal.tsx`: Terms of Use & Privacy Policy page covering source attribution, no unauthorized streams, community guidelines & reporting, privacy-first location, account deletion rights, and local offers disclaimer.

## Security & DevSecOps Practices

1. **Zero Secrets in Client Bundle:** Only public `VITE_APPWRITE_*` identifiers and optional `VITE_APK_DOWNLOAD_URL` are referenced. No API keys, private tokens, or server credentials are stored in `web/` or committed `.env` files.
2. **XSS Protection:** All dynamic values render safely through React JSX. `dangerouslySetInnerHTML`, `innerHTML`, and inline boot scripts are prohibited. External RSS/TVmaze summaries are stripped of HTML tags iteratively in `scripts/sync-feeds.mjs`.
3. **External Link Hardening:** Every external anchor uses `target="_blank" rel="noopener noreferrer"`.
4. **Strict URL & Input Validation (`web/src/lib/url.ts`):**
   - `isSafeHttpsUrl()` accepts `https:` URLs exclusively (rejects `http:`, `javascript:`, `data:`, and malformed URLs).
   - `isSafeImageSrc()` allows `https:` URLs and sanitized `/images/*` root-relative static assets only.
   - Search queries, watchlist statuses, and numeric progress inputs are sanitized before use.
5. **Privacy by Default (Zero GPS Persistence):** Browser geolocation is never invoked automatically on page load. Clicking **"Use My Location"** requests coordinates solely in client memory and tab-scoped `sessionStorage` (`spotin-session-location`), with a one-click **"Clear Location"** reset. Precise GPS history is never written to `localStorage` or Appwrite. `SubmitDiscoveryModal` explicitly reminds users to hide phone numbers, payment details, and personal addresses before linking proof.
6. **Least-Privilege Guest Mode:** Guest Mode is strictly read-only for public catalog data. Guest watchlist state resides in memory for the current session only; authenticated Appwrite watchlist rows enforce owner-only row permissions (`Permission.read/update/delete(Role.user(userId))`).
7. **Recommended HTTP Response Headers (Configure via Cloudflare Transform Rules / Worker):**
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: geolocation=(self), camera=(), microphone=()`
   - `X-Frame-Options: DENY`
   - `Content-Security-Policy`: restrict scripts, frames, and connections to `'self'` and configured Appwrite/font HTTPS origins.
8. **CI/CD Gatekeeping:** `.github/workflows/deploy-web.yml` forwards `VITE_APPWRITE_*` and `VITE_APK_DOWNLOAD_URL`, runs `npm ci`, `npx tsc --noEmit`, `npm run build`, and deploys `web/dist` via Wrangler. Do **not** create `web/public/_redirects` (Cloudflare Workers static assets rejects it with code `100324`).

## Automated 2-Hour Sync & Expiry Pruning (`scripts/sync-feeds.mjs`)

- **Schedule (`.github/workflows/sync-feeds.yml`):**
  - Runs every **2 hours**: `cron: "17 */2 * * *"` plus manual `workflow_dispatch`.
  - Least-privilege `permissions: contents: read`.
  - Reads `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, and `VITE_APPWRITE_DATABASE_ID` from repository variables and `APPWRITE_API_KEY` from repository secrets. Zero third-party media API keys required.
- **Keyless Data Sources (Live-Verified HTTPS):**
  1. **TVmaze API (`https://api.tvmaze.com`, CC BY-SA):**
     - Fetches **today + next 7 days** (`YYYY-MM-DD`) from `/schedule/web?date={YYYY-MM-DD}` and `/schedule?country=US&date={YYYY-MM-DD}` only.
     - Filters strictly to `airdate >= today`, deduplicates by show/episode ID, and paces requests at `550ms` (well under TVmaze's 20 requests / 10 seconds limit).
     - Archival `/shows?page=0` endpoint is intentionally removed so legacy shows never pollute the catalog.
  2. **AniList GraphQL (`https://graphql.anilist.co`):**
     - Fetches upcoming airing schedules (`airingAt_greater: now`) and trending seasonal anime with `isAdult: false` strictly enforced.
  3. **Multi-Source Public RSS Aggregator (`fast-xml-parser`, `processEntities: false`):**
     - Drops items older than 14 days, sorts newest first, extracts safe `https://` artwork when present, tags each row with `category` (`movie`, `series`, `anime`, `news`), and caps at the freshest 100 articles per run.
     - **Dedicated Movies (7 feeds, also promoted into `entertainment_items` as `type: "movie"` up to 16 fresh items):** Variety (`/v/film/feed/`), Deadline (`/category/film/feed/`), The Hollywood Reporter (`/c/movies/feed/`), IndieWire (`/c/film/feed/`), FirstShowing, Collider, Screen Rant (`/feed/movies/`).
     - **Series & Streaming (4 feeds):** What's on Netflix, TVLine, TV Insider, Decider.
     - **Anime (6 feeds):** MyAnimeList News, Crunchyroll News, Anime Corner, Anime UK News, CBR, and Anime News Network *(skipped gracefully if edge bot rules return 403)*.
     - **Entertainment News (3 feeds):** The A.V. Club, ComicBook, IGN Movies.
- **Idempotency:** Deterministic SHA-256 `rowId` hashes (32 hex chars) prevent duplicate rows on repeated runs.
- **Automatic Free-Tier Storage Pruning (`pruneExpiredRows()`):**
  - Paginates via `tablesDB.listRows` (`Query.limit(100)` + `Query.cursorAfter`) and deletes expired rows:
    - `news_feed`: removes rows with `published_at` older than **14 days** and caps remaining rows at the newest **150**.
    - `entertainment_items` & optional `release_calendar`: removes rows whose `airdate` / `release_date` is earlier than **2 days ago**.
    - User-generated & local tables (`watchlists`, `profiles`, `communities`, `local_events`, `promotions`) are left **untouched**.
  - Logs concise summary: `Synced X rows | Pruned Y expired rows`.
- **Attribution Policy:**
  - Every card and modal displays `source_name` and a safe external link (`target="_blank" rel="noopener noreferrer"`).
  - Footer credits **TVmaze (CC BY-SA)**, **AniList**, and the verified public RSS sources.

## Phase A–E Status

- **Phase A — Foundation & Modern UI Redesign (Complete):** Appwrite schema (`spotin_db`), Cloudflare Workers deployment, Dark/Light CSS token system, glassmorphism sticky header (`z-50`), animated `SpotIn` wordmark, `VerificationBadge`, `InstallAppModal` (`spotin.apk`), privacy-first geolocation, and per-table curated preview fallbacks.
- **Phase B — Keyless Live Sync Automation (Complete):** 2-hour scheduled GitHub Actions workflow (`cron: "17 */2 * * *"`) pulling rolling 7-day TVmaze schedules, AniList upcoming airing schedules, and 26 verified public RSS feeds with zero external API keys.
- **Phase C — Location-Enabled Explore Nearby & Automatic Storage Pruning (Complete):** Privacy-first opt-in geolocation (`sessionStorage` only, zero GPS stored in Appwrite), client-side Haversine distance filtering (`1 km`–`50 km`), city pills (`Visakhapatnam`, `Hyderabad`, `Bengaluru`, `All Cities`), category pills (`Events`, `Restaurant Offers`, `Goodies`, `Places`, `Community`), `SubmitDiscoveryModal` with privacy reminder banner, lightweight **Confirm Active / Report Expired** verification actions in `DetailModal`, plus paginated `pruneExpiredRows()` keeping Appwrite free-tier storage lean.
- **Phase D — Auth, Cross-Device Watchlist Sync & Release Calendar (Complete):** Appwrite `AuthProvider` + `AuthModal` (Guest vs. Registered Mode), signed-in navbar dropdown, unified `useWatchlist()` hook (`spotin-guest-watchlist` local fallback + owner-only Appwrite `watchlists` sync + one-click local-to-cloud merge), status toggles (`Plan to Watch`, `Watching`, `Completed`, `Remove`), grouped **Today / This Week / Upcoming** `CalendarPage` (`Intl.DateTimeFormat`, `All`/`Anime`/`Series`/`Movies`/`Saved Only`), and full attribution.
- **Phase E — Visual Identity Overhaul, Communities, Sports & Android Prep (Complete):** Full migration from terracotta to **Cinematic Obsidian + Electric Cyan / Indigo** across CSS tokens, modals, hero carousel dots, and `spotin-logo.svg`; topic-based `Communities.tsx` with spoiler blur toggles, likes, mute, report modal, community guidelines, and Appwrite `posts` composer with local fallback; `Sports.tsx` tab + `sportsAdapter.ts` with `Follow Team` sync; themed `InstallAppModal.tsx`; and `android/README.md` Kotlin + Jetpack Compose + Media3 release blueprint (no Android TV in initial scope).
- **Consumer Polish Pass (Complete):** Removed visible developer jargon across UI strings; added `/spotin-logo.gif` animated logo slot with SVG fallback & reduced-motion support; added Home **Live & Happening Now** strip; switched `scripts/sync-feeds.mjs` to dedicated movie RSS feeds and promoted fresh movies into `entertainment_items` (plus client-side merge in `EntertainmentPage.tsx`); added `web/src/lib/currency.ts` (`Intl.NumberFormat`); added PWA `web/public/manifest.json` + native-feel mobile bottom nav (`Home`, `Watch`, `Nearby`, `Calendar`, `Profile`); added `web/src/pages/Legal.tsx` linked from footer, Profile, and `AuthModal`; and finalized `android/README.md` with `.github/workflows/build-android.yml` guidance.
- **Native Android App, Live Sports, Global Search & Offline PWA (Complete):** Scaffolded the native Kotlin + Jetpack Compose app inside `android/` (`com.spotin.app`, `minSdk = 24`) with automated GitHub Releases APK publishing (`.github/workflows/build-android.yml`); replaced mock sports fixtures with live keyless ESPN scoreboards and official Esports schedule links; aligned `minAndroidVersion` to `Android 7.0+ (API 24)` and forwarded `VITE_APK_DOWNLOAD_URL` in `.github/workflows/deploy-web.yml` and `.env.example`; generated 192px, 512px, padded maskable 512px, and 180px iOS PNG app icons; added offline Service Worker caching (`web/public/sw.js`), `usePWAInstall()`, and `useOnlineStatus()` banner; and added `GlobalSearchModal` (`Ctrl+K` / `/`) searching across entertainment, headlines, live sports, and nearby events/offers.
- **Full Feature, UI & Social Discovery Upgrade (Complete):** Added database-swappable `web/src/lib/data/SpotinDataAdapter.ts` (`ISpotinDataAdapter` + non-sensitive local social helpers); upgraded `web/src/lib/url.ts` with `sanitizeExternalUrl()`, `buildGoogleMapsDirectionsUrl()`, and `shareSpotinItem()` (with `/?item=<id>` deep-link handling in `App.tsx`); added dark Leaflet + OpenStreetMap `EventMap.tsx` (lazy-loaded via HTTPS so `web/package-lock.json` stays unchanged for CI `npm ci`), `DigitalEventPassModal.tsx` (deterministic SVG QR pass for free events), `ReviewsAndComments.tsx` (1–5 star ratings, spoiler toggle, helpful upvote, edit/delete/report, 1-level threaded comments, `"Mark Ep X Watched"` check-in), and `ReviewQueuePage.tsx` (`/review` queue + anonymous platform snapshot stats); redesigned `TopNav.tsx` with a decluttered top bar and Two-Line Menu (`=`) housing **Smart Reminders**; upgraded `HomePage.tsx` to the 7-section layout with 5s auto-sliding spotlight carousel (progress bar dot, pause on hover/touch/focus, `prefers-reduced-motion`, touch swipe), Mood/Vibe Picker, mini-map preview, and `"Hosting an Event or Gathering?"` banner; unified `Sports.tsx` (**Live & Online** + **Nearby Sports Events** backed by `localSportsEvents.ts`); added public shareable lists inside `WatchlistPage.tsx`; tightened `scripts/sync-feeds.mjs` summary truncation to **360 chars**; and upgraded native Android with `SportsScreen.kt`, 5s auto-sliding `HorizontalPager` spotlight, Mood picker, `geo:` Maps navigation, `Intent.ACTION_SEND` sharing, RSVP, reminders, episode check-in, and in-sheet reviews/comments.
- **OpenStreetMap Dark Tiles, SW Dev Fix & Private/Public Group Events (Complete):** Removed all `basemaps.cartocdn.com` references in favor of zero-API-key OpenStreetMap raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with dark-mode CSS filter scoped strictly to `.leaflet-tile-pane` (preserving true cyan/indigo pin colors); bumped `web/public/sw.js` to `v2` bypassing Vite dev assets and gated registration behind `import.meta.env.PROD` with `resolve.dedupe: ["react", "react-dom"]` in `web/vite.config.ts` to eliminate duplicate React hook errors; upgraded `SubmitDiscoveryModal.tsx`, `DetailModal.tsx`, `ExploreNearbyPage.tsx`, `SpotinDataAdapter.ts`, and `App.tsx` (Web) plus `SubmitEventSheet.kt`, `SpotinComponents.kt`, `NearbyScreen.kt`, `SpotinRepository.kt`, and `SpotinApp.kt` (Android) for **Public** and **Private / Invite-Only** group events (organizer types, expanded gathering categories, max guests/spots left, `"What to Bring"`, `/?invite=<code>` deep-link, Invite Code lookup, one-tap share invite links, strictly separated from public feeds/maps/search); and generalized Home host banners on Web and Android to `"Hosting an Event or Gathering?"` so copy welcomes every kind of audience.
