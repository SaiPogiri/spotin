# Spotin Architecture

## Overview

Spotin is a static React + TypeScript single-page application bundled with Vite inside `web/` and deployed to **Cloudflare Workers (Static Assets)** at `https://spotin.spotinmyapps.workers.dev`. Dynamic catalog, news, event, promotion, authentication, and watchlist persistence connect directly to **Appwrite** (`spotin_db`, ID `6b2560ea0007d621f443`) using public client identifiers only.

When `VITE_APPWRITE_*` variables are absent or unreachable, or whenever any individual Appwrite table returns `0` rows, Spotin gracefully falls back per table to a balanced curated preview catalog (`web/src/data/curatedPreview.ts`) with local static artwork served from `web/public/images/` and a subtle inline `"Showing curated preview"` indicator.

## What Has Been Built

- **Design System & Theme Engine (`web/src/index.css`, `web/src/components/ThemeToggle.tsx`):**
  - CSS custom properties for Dark Mode (default) and Light Mode with Tailwind CSS v4 `@custom-variant dark`.
  - Theme selection is the only value persisted in `localStorage` (`spotin-theme`).
  - `scroll-margin-top: 80px` applied to headings and sections so sticky navigation never clips scrolled anchor targets.
- **Brand Assets (`web/public/spotin-logo.svg`, `web/public/images/*`):**
  - Custom 64×64 SVG favicon and animated two-tone `SpotIn` wordmark.
  - Self-hosted static showcase imagery inside `web/public/images/`.
- **Sticky Navigation & Shell (`web/src/components/TopNav.tsx`, `web/src/App.tsx`):**
  - Glassmorphism sticky header (`position: sticky; top: 0; z-index: 50; backdrop-filter: blur(12px)`) with crisp opaque surface backing and bottom hairline border.
  - Responsive drawer menu and mobile bottom navigation bar (`z-40`).
- **Quick-View Detail Modal (`web/src/components/DetailModal.tsx`):**
  - Accessible dialog (`z-[60]`, `role="dialog"`, `Enter`/`Space`/`Escape` keyboard support, backdrop close) triggered by clicking any card in **Trending Entertainment**, **Upcoming Releases**, **Latest News & Feed Updates**, or **Explore Nearby**.
  - Displays artwork or gradient fallback, category pill, rating, status (`Upcoming`, `Airing Today`, `Released`, `Scheduled`, `Live Feed`, or `VerificationBadge`), release date / airing schedule, concise summary, source name, last updated timestamp, **Save to Watchlist** action, and an HTTPS-validated **"View Full Details on {Source}"** primary link (`target="_blank" rel="noopener noreferrer"`).
- **Direct Android Distribution (`web/src/components/InstallAppModal.tsx`, `web/src/lib/appConfig.ts`):**
  - Accessible modal (`z-[60]`) defaulting to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` and overridable via `VITE_APK_DOWNLOAD_URL` (strictly `https://`).
  - Displays version, release date, file size, minimum Android API level, SHA-256 checksum with copy button, and sideload instructions.
- **Trust & Verification UI (`web/src/components/VerificationBadge.tsx`):**
  - Supports `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired`.
- **Discovery Pages (`web/src/pages/*`):**
  - `HomePage.tsx`: Full-width hero spotlight, category filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`), horizontal Trending carousel, strictly upcoming (`>= today`, soonest-first) Releases carousel, newest-first Latest News & Feed Updates grid, and Bento grid for local events & perks.
  - `EntertainmentPage.tsx`: Searchable catalog with format filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`, `Documentaries`), genre selector, skeleton loaders, clickable Quick-View cards, and HTTPS-only official reference links.
  - `ExploreNearbyPage.tsx`: Manual city search, pill filters, opt-in-only geolocation button, and clickable verified events & offers.
  - `CalendarPage.tsx`: Unified chronological schedule for releases, local events, and perk expiration deadlines.
  - `CommunitiesPage.tsx`: City-filterable local circles.
  - `WatchlistPage.tsx`: Session-only in Guest Mode; owner-scoped Appwrite TablesDB rows when authenticated.
  - `ProfilePage.tsx`: Appwrite email/password sign-in and registration plus security boundary summary.

## Security & DevSecOps Practices

1. **Zero Secrets in Client Bundle:** Only public `VITE_APPWRITE_*` identifiers and optional `VITE_APK_DOWNLOAD_URL` are referenced. No API keys, private tokens, or server credentials are stored in `web/` or committed `.env` files.
2. **XSS Protection:** All dynamic values render safely through React JSX. `dangerouslySetInnerHTML`, `innerHTML`, and inline boot scripts are prohibited. External RSS/TVmaze summaries are stripped of HTML tags iteratively in `scripts/sync-feeds.mjs`.
3. **External Link Hardening:** Every external anchor uses `target="_blank" rel="noopener noreferrer"`.
4. **Strict URL & Input Validation (`web/src/lib/url.ts`):**
   - `isSafeHttpsUrl()` accepts `https:` URLs exclusively (rejects `http:`, `javascript:`, `data:`, and malformed URLs).
   - `isSafeImageSrc()` allows `https:` URLs and sanitized `/images/*` root-relative static assets only.
   - Search queries, watchlist statuses, and numeric progress inputs are sanitized before use.
5. **Privacy by Default:** Browser geolocation is never invoked automatically on page load. Coordinates obtained after explicit user click are kept in memory only.
6. **Least-Privilege Guest Mode:** Guest Mode is strictly read-only for public catalog data. Guest watchlist state resides in memory for the current session only; authenticated Appwrite watchlist rows enforce owner-only row permissions (`Permission.read/update/delete(Role.user(userId))`).
7. **Recommended HTTP Response Headers (Configure via Cloudflare Transform Rules / Worker):**
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: geolocation=(self), camera=(), microphone=()`
   - `X-Frame-Options: DENY`
   - `Content-Security-Policy`: restrict scripts, frames, and connections to `'self'` and configured Appwrite/font HTTPS origins.
8. **CI/CD Gatekeeping:** `.github/workflows/deploy-web.yml` runs `npm ci`, `npx tsc --noEmit`, `npm run build`, and deploys `web/dist` via Wrangler. Do **not** create `web/public/_redirects` (Cloudflare Workers static assets rejects it with code `100324`).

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
     - **Movies (12 feeds):** Variety, The Hollywood Reporter, IndieWire, FirstShowing, Collider, /Film, TheWrap, The Playlist, ComingSoon, Dark Horizons, Roger Ebert, Screen Rant.
     - **Series & Streaming (5 feeds):** Deadline, What's on Netflix, TVLine, TV Insider, Decider.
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
- **Phase C — Automatic Storage Pruning & Freshness Policy (Complete):** Paginated `pruneExpiredRows()` enforcing 14-day / 150-row `news_feed` retention and 2-day rolling expiry on outdated shows/schedules (`>= today` filtering in UI).
- **Phase D — Quick-View Discovery UX & Attribution (Complete):** Accessible `DetailModal.tsx` on all cards, category filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`), sticky navbar polish, and full TVmaze (CC BY-SA) / AniList / RSS attribution.
- **Phase E — Community Moderation & Companion Ecosystem (Planned):** Authenticated community event/perk submission workflows, signed Android companion app updates with SHA-256 checksums, and opt-in release reminders synced via owner-scoped Appwrite permissions.
