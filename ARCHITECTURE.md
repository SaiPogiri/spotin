# Spotin Architecture

## Overview

Spotin is a static React + TypeScript single-page application bundled with Vite inside `web/` and deployed to **Cloudflare Workers (Static Assets)** at `https://spotin.spotinmyapps.workers.dev`. Dynamic catalog, event, promotion, authentication, and watchlist persistence connect directly to **Appwrite** (`spotin_db`, ID `6b2560ea0007d621f443`) using public client identifiers only.

When `VITE_APPWRITE_*` variables are absent or unreachable, Spotin gracefully falls back to a curated public preview catalog (`web/src/data/curatedPreview.ts`) with local static artwork served from `web/public/images/`.

## What Has Been Built

- **Design System & Theme Engine (`web/src/index.css`, `web/src/components/ThemeToggle.tsx`):**
  - CSS custom properties for Dark Mode (default) and Light Mode with Tailwind CSS v4 `@custom-variant dark`.
  - Theme selection is the only value persisted in `localStorage` (`spotin-theme`).
- **Brand Assets (`web/public/spotin-logo.svg`, `web/public/images/*`):**
  - Custom 64×64 SVG favicon and wordmark icon.
  - Self-hosted static showcase imagery inside `web/public/images/` to eliminate broken external image hosts.
- **Navigation & Shell (`web/src/components/TopNav.tsx`, `web/src/App.tsx`):**
  - Glassmorphism sticky header with logo, primary links, **Install App** action, **Theme Toggle**, and **Profile / Guest** badge.
  - Responsive drawer menu and mobile bottom navigation bar.
- **Direct Android Distribution (`web/src/components/InstallAppModal.tsx`, `web/src/lib/appConfig.ts`):**
  - Defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` and allows overriding via `VITE_APK_DOWNLOAD_URL`, strictly validated for `https://`.
  - Surfaces version, release date, file size, minimum Android API level, SHA-256 checksum with copy button, and sideload instructions.
- **Trust & Verification UI (`web/src/components/VerificationBadge.tsx`):**
  - Supports `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired` (with fallback mapping for legacy statuses).
- **Quick-View Detail Modal (`web/src/components/DetailModal.tsx`):**
  - Accessible modal (`role="dialog"`, `Escape`/backdrop close) triggered by clicking any entertainment, news, event, or promotion card.
  - Displays cover artwork or gradient fallback, category pill, rating, verification badge, schedule/venue details, **Save to Watchlist** action, and an HTTPS-validated **"View Full Details on {Source}"** external link.
- **Discovery Pages (`web/src/pages/*`):**
  - `HomePage.tsx`: Full-width hero spotlight, category filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`), horizontal Trending & Upcoming carousels, Latest News & Feed Updates, and Bento grid for local events & perks.
  - `EntertainmentPage.tsx`: Searchable catalog with pill format filters (`All`, `Movies`, `Series`, `Anime`, `Schedules`, `Documentaries`), genre selector, skeleton loaders, clickable Quick-View cards, and HTTPS-only official reference links.
  - `ExploreNearbyPage.tsx`: Manual city search, pill filters, opt-in-only geolocation button, and clickable verified events & offers.
  - `CalendarPage.tsx`: Unified chronological schedule for releases, local events, and perk expiration deadlines.
  - `CommunitiesPage.tsx`: City-filterable local circles.
  - `WatchlistPage.tsx`: Session-only in Guest Mode; owner-scoped Appwrite TablesDB rows when authenticated.
  - `ProfilePage.tsx`: Appwrite email/password sign-in and registration plus security boundary summary.

## Security & DevSecOps Practices

1. **Zero Secrets in Client Bundle:** Only public `VITE_APPWRITE_*` identifiers and optional `VITE_APK_DOWNLOAD_URL` are referenced. No API keys, private tokens, or server credentials are stored in `web/` or committed `.env` files.
2. **XSS Protection:** All dynamic values render safely through React JSX. `dangerouslySetInnerHTML`, `innerHTML`, and inline boot scripts are prohibited.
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
8. **CI/CD Gatekeeping:** `.github/workflows/deploy-web.yml` runs `npm ci`, `npx tsc --noEmit`, `npm run build`, and deploys `web/dist` via Wrangler on changes to `web/**`.

## Phase B: Scheduled Feed Sync & Attribution Architecture

- **Sync Runner (`scripts/sync-feeds.mjs` + `scripts/package.json`):**
  - Uses Node.js 22, `node-appwrite` (`TablesDB`), and `fast-xml-parser` (`processEntities: false`).
  - Generates deterministic SHA-256 `rowId` hashes (32 hex chars) per `(source, external_id)` so repeated runs are fully idempotent with zero duplicate rows.
  - Fetches from keyless, zero-signup sources:
    1. **TVmaze API** (`https://api.tvmaze.com`, CC BY-SA) — today's/upcoming schedules (`/schedule`, `/schedule/web`) and popular shows (`/shows?page=0`), paced to respect ≤ 20 requests per 10 seconds with HTML tags safely stripped.
    2. **AniList GraphQL** (`https://graphql.anilist.co`) — trending and upcoming airing anime with `isAdult: false`.
    3. **Public Movie & Anime RSS Feeds** — Variety, Collider, Anime News Network, and Crunchyroll News, parsed safely via `fast-xml-parser`.
  - Handles HTTP `429` responses with `Retry-After` backoff and never logs secrets.
  - Strictly validates all `source_url`, `official_url`, `poster_url`, and `image_url` values for `https://` only.
  - Upserts rows into Appwrite `entertainment_items` and `news_feed` tables (`spotin_db`, ID `6b2560ea0007d621f443`).
- **Scheduled Workflow (`.github/workflows/sync-feeds.yml`):**
  - Runs on `cron: "0 */6 * * *"` (every 6 hours) and `workflow_dispatch`.
  - Least-privilege `permissions: contents: read`.
  - Reads `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_DATABASE_ID` from repository variables and `APPWRITE_API_KEY` from repository secrets (no third-party media API keys required).
- **Attribution Policy:**
  - Every `news_feed` card displays `source_name`, relative `published_at`, and a safe external **"Read Source"** link (`target="_blank" rel="noopener noreferrer"`).
  - Footer explicitly attributes **TVmaze (CC BY-SA)**, **AniList**, and public RSS sources (**Variety**, **Collider**, **Anime News Network**, **Crunchyroll News**).

## Phase 0–6 Roadmap

- **Phase 0 — Foundation (Complete):** Appwrite schema (`spotin_db`), Cloudflare Workers static deployment, CI/CD workflow, Guest Mode preview fallback.
- **Phase 1 — Modern UI & Brand Redesign (Complete):** Dark/Light CSS token system, glassmorphism shell, animated `SpotIn` logo & two-tone wordmark, hero spotlight, horizontal carousels, Bento grid, local showcase imagery.
- **Phase 2 — Trust & Android Delivery (Complete):** `VerificationBadge` states, `InstallAppModal` direct APK distribution experience (`spotin.apk`), HTTPS-only URL hardening, privacy-first location UX.
- **Phase 3 / Phase B — Live Data Ingestion & Automation (Complete):** Keyless scheduled GitHub Actions feed sync (`scripts/sync-feeds.mjs` + `.github/workflows/sync-feeds.yml`) upserting TVmaze, AniList, and public movie/anime RSS updates into `news_feed` and `entertainment_items` with attribution.
- **Phase 4 — Community Reporting & Moderation:** Authenticated submission forms for local events/perks with automated `community_reported` → `community_confirmed` → `officially_confirmed` review workflows.
- **Phase 5 — Signed Android Companion App:** Native Android release updates published with SHA-256 verification checksum metadata.
- **Phase 6 — Personalization & Notifications:** Opt-in release reminders, city-level event digests, and cross-device watchlist sync backed by Appwrite owner-scoped permissions.
