# Spotin

**Discover. Rate. Gather.** — **Spotin** is an Entertainment & Local Discovery platform for browsing movies, TV series, upcoming airing schedules, anime, and entertainment news alongside verified neighborhood events and local partner perks.

- **Live Production URL:** https://spotin.spotinmyapps.workers.dev
- **Hosting:** Cloudflare Workers (Static Assets) via `.github/workflows/deploy-web.yml`
- **Backend:** Appwrite TablesDB (`spotin_db`, Database ID `6b2560ea0007d621f443`)

## Features

- **Dark Violet Multi-Accent Layout (`web/src/pages/HomePage.tsx`):** High-contrast Dark Violet base (`#0B0714` background, `#140E24` cards/surfaces, `#1C1433` elevated modals, `rgba(167,139,250,0.18)` borders) anchored by vivid Violet (`#8B5CF6` / `#7C3AED` / `#A78BFA`) primary actions and crisp white-on-violet / glass-tinted secondary buttons and filter chips (`.spotin-btn-primary`, `.spotin-btn-secondary`, `.spotin-chip-active`, `.spotin-chip-inactive`, `.spotin-icon-btn`), paired with distinct category accents (**Coral** live sports, **Amber** movies, **Magenta** anime, **Periwinkle** TV series, **Emerald** local events & offers, **Soft Violet** communities) plus shimmer loaders. Structured top-to-bottom as: **Compact Live Now Strip** (`"Updated X min ago"`, compact **India** city picker pill, and **Live Scores** link) → **5s Auto-Sliding Featured Spotlight** (mixed non-duplicate slides with `1 / N` counter) → **Quick Category & Mood Bar** → **Movies Spotlight Row** → **Anime & Series Row** (with Episode Check-In cues) → **Events & Sports Near You** (dark map + cards with inline **Interested / Going** RSVP & **Get Directions**) → sleek **Hosting an Event or Gathering?** banner → **Latest News Feed**.
- **Decluttered Header & Two-Line Menu (`=`):** Clean navigation bar with logo, 7 core tabs, **Search** icon (`Ctrl+K` / `/`), and a slide-down **Two-Line Menu** housing Profile/Auth, **My Events** (**Hosted by Me** + **RSVP'd** tabs with quick Edit, Delete, and Share Invite actions), Dark/Light toggle, **Smart Reminders**, Watchlist & Saved Lists, **Personalise Feed**, Submit an Event, Android App download, and **Terms, Privacy & Sources**.
- **Unified Sports (`web/src/pages/Sports.tsx` & `android/.../SportsScreen.kt`):** Two clear tabs—**Live & Online** (real keyless **Cricket**, **Football**, and **Formula 1** scoreboards + official **Esports** schedules) and **Nearby Sports Events** (local tournaments, 5K runs, cycling rides, and screening nights with city pills, opt-in distance sorting, List/Map toggle, entry fee formatting, **Verified Host** badges, RSVP counts, **Get Directions**, **Share**, and **"+ Host a Sports Event"**).
- **Interactive Event Map & India-Boundary Compliance (`web/src/components/EventMap.tsx`):** Zero-API-key bundled **Leaflet + OpenStreetMap** (`tile.openstreetmap.org`) enhanced with **`@india-boundary-corrector/leaflet-layer`** (`extendLeaflet(L)` + `L.tileLayer.indiaBoundaryCorrected`) and a self-hosted `web/public/india_boundary_corrections.pmtiles` asset (bypassed by `sw.js` `v3` for byte-range safety). Auto-fits to the selected city/event pins while preserving accurate official India borders when zooming out. Uses a dark-mode CSS filter scoped strictly to `.leaflet-tile-pane` so **Coral** sports pins, **Emerald** event pins, and **Violet** offer pins retain crisp contrast, with one-tap **Google Maps Directions** (`geo:` intent on Android).
- **Public & Private / Invite-Only Group Events (`web/src/components/SubmitDiscoveryModal.tsx`, `web/src/pages/MyEventsPage.tsx`, `android/.../SubmitEventSheet.kt`):** Anyone—apartments, gated societies, friend groups, families, clubs, college groups, or independent hosts—can publish **Public** events immediately (visible live to everyone right away, with creator-only edit/delete permissions and explicit inline errors logged under `[SpotinCreateEvent]` if a DB write fails) or **Private / Invite-Only** gatherings (hidden from public feeds, maps, and search). Includes **Organizer Type** pills, expanded categories (`Movie Night`, `Picnic / Outing`, `Potluck / Dinner`, `Game Night`, `Sports / Turf`, `Music / Jam`, `Workshop`, `Festival / Celebration`, `Meetup`, `Other`, plus offers/places for public listings), optional **Max Guests** with live spots remaining, a **"What to Bring"** note, short **Invite Code** lookup (**Have an Invite?**), and one-tap **Share Invite Link** (`/?invite=<code>`).
- **15 India-First Categories & Dedicated Anime & Manga Hub (`web/src/lib/categories.ts`, `web/src/pages/EntertainmentPage.tsx`):** Covers `Anime & Manga`, `Gaming & Esports`, `Music & Concerts`, `Movies & Screenings`, `Food Festivals`, `Tech & Hackathons`, `College Festivals`, `Stand-up Comedy`, `Theatre & Arts`, `Community Meetups`, `Exhibitions`, `Sports Activities`, `Photography & Workshops`, `Family & Kids`, and `Lifestyle & Auto Meets`. Includes a 9-topic **Anime & Manga Hub** (`Conventions`, `Cosplay`, `Screenings`, `Manga Exhibitions`, `Merch Pop-ups`, `Fan Meetups`, `Watch Parties`, `Japanese Cultural`, `Anime Gaming`) with a **Follow Interest** toggle that boosts matching local events on Home.
- **Discovery Filters, Trust Statuses & Issue Reporting (`web/src/pages/ExploreNearbyPage.tsx`, `web/src/components/VerificationBadge.tsx`, `web/src/components/ReportIssueModal.tsx`):** Filter by city, date (`Today`, `Tomorrow`, `This Weekend`, `Next 7 Days`, `This Month`), entry/mode (`Free Entry`, `Paid`, `Online`, `Offline`), and opt-in radius (`2 km`–`50 km`). Tracks 6 trust statuses (`Officially Listed`, `Source Verified`, `Community Submitted`, `Verification Pending`, `Date Changed`, `Cancelled`), displays `Last checked` dates, and lets anyone flag issues via **Report Issue**.
- **Google Calendar, Interest Picker & SEO (`web/src/lib/url.ts`, `web/src/components/InterestPickerModal.tsx`, `web/src/lib/seo.ts`):** One-tap **Add to Google Calendar** on events, releases, and saved Watchlist items (`Formatting.openGoogleCalendar` on Android); lightweight skippable 11-topic **Interest Picker** editable in Profile; shareable `?item=<id>` and `/event/<id>` URLs with dynamic Open Graph, Twitter Card, and Schema.org `Event` JSON-LD metadata.
- **Internal Moderation & Reporting Route (`/review`, `web/src/pages/ReviewQueuePage.tsx`):** Hidden from public menus and footer because public events publish immediately without an admin gate, while keeping the component/route intact in code for inspecting reported listings and sync health.
- **RSVPs & Free Digital Event Pass (`web/src/components/DigitalEventPassModal.tsx`):** Tap **Interested** or **Going** on any public or private event; free events automatically generate a shareable digital pass with a deterministic locally-generated SVG QR code.
- **Universal Ratings, Reviews, Tags & Watch Statuses (`web/src/components/ReviewsAndComments.tsx`, `web/src/components/DetailModal.tsx`):** Rate and review movies, series, anime, local events, offers, and matches—including live-searched titles—with 1–5 star ratings (rating-only submission supported), live average/count readout, optional tags (*Must Watch*, *Regional Gem*, *Rewatch*, *Skip*), spoiler blur toggle, helpful upvote, edit/delete own, report, 1-level threaded comments, Save/Bookmark, **Watched / Watching / Interested** status toggles, and **"Mark Ep X Watched"** check-ins.
- **Share Links, Invite Links & Collections:** One-tap `navigator.share()` / copy link for public items (`/?item=<id>`, `/event/<id>`) and private gatherings (`/?invite=<code>`) with automatic deep-link opening, plus shareable themed lists & collections inside `WatchlistPage.tsx` (`Intent.ACTION_SEND` on Android).
- **Safer Links & Lean Storage:** `sanitizeExternalUrl()` upgrades `http://` to `https://`, strips tracking parameters (`utm_*`, `fbclid`, etc.), and rejects unsafe schemes or bad redirects; `scripts/sync-feeds.mjs` adds SHA-256 duplicate filtering, date-change detection, compact source-warning logs, 360-char summary caps, and automatic pruning.
- **White-Label Config & Swappable Provider Architecture:** Centralized branding, feature flags, and provider switches live in `web/src/config/appConfig.ts` and `android/.../config/AppConfig.kt`. Swap backends in one file without editing UI components via `DataProvider` (`SpotinDataAdapter.ts` / `SpotinRepository.kt`), `AuthProvider` (`AuthProvider.ts` / `AuthProvider.kt`), `AiProvider` (`SpotinAssistantAdapter.ts`), and `AnalyticsProvider` (no-op stub by default).
- **Production Worker, SPA Routing & Security (`web/src/worker.ts`, `web/wrangler.jsonc`):** Declares the free Cloudflare Workers AI binding (`AI`, `@cf/meta/llama-3.1-8b-instruct`) alongside `ASSETS` (`not_found_handling: "single-page-application"`, `run_worker_first: ["/api/*"]`), serves `/index.html` with status `200` on any non-`/api/*` 404 so reloading nested routes (`/entertainment`, `/sports`, `/explore`, `/nearby`, `/calendar`, `/watchlist`, `/profile`, `/legal`, etc.) works cleanly, applies security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) to all responses, enforces per-IP in-memory rate limiting + payload caps on `POST /api/chat`, and returns `{ fallback: true }` so **Ask Spotin** smoothly falls back to its built-in matcher.
- **Intelligent Global & Live Regional Search (`Ctrl+K` / `/`, `web/src/lib/liveMediaSearch.ts`, `android/.../SpotinRepository.kt`):** Natural-language query parsing across English, Telugu, Tamil, Hindi, Malayalam, Kannada, Japanese, Korean, Spanish, French, and German (including transliterated spellings) merging local catalog results with keyless public APIs queried **all in parallel** (**AniList** primary + **Jikan** fallback for anime, **TVmaze** for international series, **iTunes Search IN + US** for movies, and a filtered **Wikipedia** movie/series fallback with `pilicense=any` official poster thumbnails for theatrical/regional releases such as *Alias Rukmini*). Results **stream in progressively** as each source responds (`150ms` Web / `180ms` Android debounce, `AbortController` cancellation, `2.8s` Web / `3s–4s` Android timeouts, **30-min persistent Web cache** & **15-min thread-safe Android cache**, relevance ranking, and shimmer loading progress). Search inputs suppress native browser duplicate clear icons (`::-webkit-search-cancel-button`), and posters gracefully fall back to Dark Violet artwork tiles if an external image fails to load.
- **SpotinBot Assistant (`web/src/components/SpotinAssistant.tsx`, `web/src/components/SpotinBotIcon.tsx`, `android/.../SpotinBotBadge.kt`, `android/.../SpotinAssistantSheet.kt`):** Compact animated **`46×46px` / `46.dp`** **SpotinBot** mascot orb (Dark Violet pin-visor head, blinking twin eyes, pulsing antenna beacon, float & aura ring, hover desktop label, thinking-state amber eyes) respecting `prefers-reduced-motion`. Opens a compact chat drawer with greeting triggers (`"hi"`, `"hello"`, `"start"`, etc.), 6 quick buttons (`🎬 Top Movies`, `🍥 Airing Anime`, `📍 Nearby Events`, `🏏 Sports & Live`, `🆓 Free Tonight`, `➕ Host an Event`), clickable result cards, a natural ~1 second animated typing indicator, and automatic fallback from `/api/chat` to the local intent matcher.
- **Opt-In Smart Reminders:** Header toggle in the Two-Line Menu plus per-item **Remind Me** buttons (requests browser notification permission strictly on user click).
- **Offline-Ready PWA & Home Screen Icons:** Full Web App Manifest (`web/public/manifest.json`), generated PNG icons (`pwa-192x192.png`, `pwa-512x512.png`, padded `pwa-maskable-512x512.png`, and iOS `apple-touch-icon.png`), offline service worker (`web/public/sw.js` `v2`, enabled only in production builds so local Vite HMR/deps are never cached), offline status banner, one-tap browser install button (`usePWAInstall()`), and mobile bottom navigation with safe-area padding.
- **Two-Speed Freshness Model (3-Hour Sync + Real-Time Client):**
  - **Background Sync (`Sync Feeds`):** Runs every **3 hours** at off-peak minute **`:17`** (`.github/workflows/sync-feeds.yml`, `cron: "17 */3 * * *"` → **`02:47, 05:47, 08:47, 11:47, 14:47, 17:47, 20:47, 23:47 IST`**, `timeout-minutes: 10`, `workflow_dispatch` enabled on `main`, `concurrency` guarded) to refresh Movies, Series, Anime, Regional News, and live-client Sports summary metadata with **IST** start/finish timestamps in `$GITHUB_STEP_SUMMARY`. Optional `OMDB_API_KEY` and `YOUTUBE_API_KEY` stay strictly in GitHub Actions Secrets. **Zero TMDB dependency:**
    - **Movies (Multi-Source Feeds + Optional OMDb):** Variety, Deadline, The Hollywood Reporter, IndieWire, FirstShowing, Collider, and Screen Rant — plus regional cinema feeds (Telugu, Tamil, Hindi, Malayalam, Kannada) and optional IMDb rating/runtime enrichment when `OMDB_API_KEY` is set.
    - **TVmaze (CC BY-SA):** Rolling today + 7-day schedules (never calls archival `/shows?page=0`).
    - **Anime (AniList + Jikan + Kitsu):** Airing schedules & seasonal SFW anime deduplicated by title across AniList (`isAdult: false`), Jikan (MyAnimeList public API), and Kitsu.
    - **Series, Anime & Regional News Feeds:** What's on Netflix, TVLine, TV Insider, Decider, MyAnimeList News, Crunchyroll News, Anime Corner, Anime UK News, CBR, Anime News Network, The A.V. Club, ComicBook, IGN Movies, and Google News India regional cinema feeds (including Malayalam & Kannada).
    - **URL Safety & Storage Pruning:** Strips tracking parameters (`utm_*`, `fbclid`, etc.), rejects bad redirect hosts, deletes `news_feed` rows older than 14 days (capped at 150), and drops outdated shows earlier than 2 days ago; user-generated tables stay untouched.
  - **Real-Time Client & DB (Zero Wait):** Quietly refreshes on app open/tab focus (`visibilitychange`/`focus` on Web, `Lifecycle.Event.ON_RESUME` on Android) with a **5-minute cooldown**; supports instant manual refresh via the **Refresh** button (Web) and native **pull-to-refresh** (`PullToRefreshBox`, Android); and applies user-created events, ratings, written reviews, bookmarks, and RSVPs immediately while persisting through `SpotinDataAdapter` / `SpotinRepository.kt`.
- **Guest Mode, Real GPS Reverse-Geocoding & India Towns (Web & Android):** Prominent **"Continue as Guest"** button right below Sign-In, persisted local guest session, subtle `"Guest"` indicator, and easy **"Sign In / Create Account"** CTA. Default country **India**; clicking **"Use My Location"** (never auto-triggered) runs keyless **OpenStreetMap Nominatim** reverse-geocoding with a 7-day cache and displays the exact detected town/city on Home/Nearby chips and inside the Location Picker alongside grouped presets (**Major Metros**, **Andhra Pradesh**, **Telangana**, **Other Major Cities**), a free-text **city, town, or village** entry, and **`Town / City / Area *` + optional `State`** in event creation.
- **India-First Live Cricket & Regional Content Fallback:** Keyless live sports prioritization (`?sport=cricket&region=in&lang=en`, scanning every league event) surfaces live India bilateral series (such as **India vs Sri Lanka**) at the top of Live Now & Sports on Web and Android. Regional entertainment filtering supports case-insensitive language & Indian industry synonyms (`te`/`telugu`/`tollywood`, `ta`/`tamil`/`kollywood`, `hi`/`hindi`/`bollywood`, `ml`/`malayalam`/`mollywood`, `kn`/`kannada`/`sandalwood`), automatically queries keyless live sources when fewer than 6 matches exist, and renders a **"Popular across India"** fallback section.
- **Local Currency Formatting (`web/src/lib/currency.ts`):** Formats entry fees, offers, and minimum bills by city (`₹`, `$`, `€`, `£`, `"Free"` for `0`).
- **Legal & Privacy Page (`web/src/pages/Legal.tsx`):** Accessible from the footer, Two-Line Menu, Profile, and Sign-In modal covering source attribution, no unauthorized streams, community guidelines, privacy-first location, account data & deletion rights, and local offers disclaimer.
- **Direct Android APK & Native App (`android/`):** Upgraded **Dark Violet adaptive launcher icon** with Android 13+ Material You monochrome layer and matching `SpotinLogoMark`. Defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` (forwarded via `VITE_APK_DOWNLOAD_URL` in `.github/workflows/deploy-web.yml` and `.env.example`) for **Android 7.0+ (API 24)**. Includes native `HomeScreen` (5s auto-sliding spotlight, pull-to-refresh, location picker chip, mood picker, inclusive host banner), `SportsScreen` (**Live & Online** + **Nearby Events**, pull-to-refresh), `NearbyScreen` (`LocationPickerSheet`, pull-to-refresh, **Host Event** with `Town / City / Area *` + `State`, **Invite Code** lookup), `SpotinDetailBottomSheet`, `geo:` Maps navigation, `Intent.ACTION_SEND` sharing, RSVP, reminders, episode check-in, and in-sheet reviews/comments.
- **Communities & Watchlist:** Topic-based groups with spoiler blur toggles, reactions, mute/report controls, Guest Mode local watchlist, and private owner-only account sync (`Permission.read/update/delete(Role.user(userId))`).

## Tech Stack

- **Web Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Service Worker (`web/public/sw.js`)
- **Native Android App:** Kotlin 2.0, Jetpack Compose, Material 3, Navigation Compose, Coil, OkHttp, Chrome Custom Tabs (`android/`)
- **Backend SDK:** Appwrite Web SDK (`TablesDB`, `Account`)
- **Feed Sync Script:** Node.js 22, `node-appwrite`, `fast-xml-parser` (`scripts/sync-feeds.mjs`)
- **Typography:** Outfit (display), Plus Jakarta Sans (body), JetBrains Mono (tabular metadata & checksums)
- **CI/CD:** GitHub Actions deploying `web/dist` to Cloudflare Workers (`deploy-web.yml`), 3-hour scheduled sync (`sync-feeds.yml`), and automated APK releases (`build-android.yml`)

## Environment Variables

Configure public identifiers in your frontend build environment (never commit secrets or `.env` files):

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `VITE_APP_NAME` / `VITE_APP_TAGLINE` / `VITE_COMPANY_LEGAL_NAME` | Frontend | Optional | White-label brand manifest overrides (defaults: `Spotin`, `Discover. Rate. Gather.`) |
| `VITE_DATA_PROVIDER` / `VITE_AUTH_PROVIDER` / `VITE_AI_PROVIDER` / `VITE_MAP_PROVIDER` | Frontend | Optional | Provider switches (`appwrite`, `workers-ai`, `leaflet-osm` defaults; see `web/.env.example`) |
| `VITE_ENABLE_AI_CHAT` / `VITE_ENABLE_PRIVATE_EVENTS` / `VITE_ENABLE_PROMOTED_BADGES` / `VITE_ENABLE_ANALYTICS` | Frontend | Optional | Feature flags (analytics defaults to `false` no-op stub) |
| `VITE_APPWRITE_ENDPOINT` | Frontend & Android CI | Optional | Public Appwrite API endpoint (falls back to curated preview if unset) |
| `VITE_APPWRITE_PROJECT_ID` | Frontend & Android CI | Optional | Public Appwrite project ID |
| `VITE_APPWRITE_DATABASE_ID` | Frontend & Android CI | Optional | Appwrite database ID (defaults to `spotin_db`) |
| `VITE_APK_DOWNLOAD_URL` | Frontend & `deploy-web.yml` | Optional | Direct `https://` URL to `spotin.apk` (defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`) |
| `VITE_AI_ENDPOINT` | Frontend | Optional | Optional override for `/api/chat` (`workers-ai` or `openai-compatible` endpoints) |
| `APPWRITE_API_KEY` | GitHub Action Secret | For live sync | Server API key used strictly inside `.github/workflows/sync-feeds.yml` |
| `OMDB_API_KEY` | GitHub Action Secret | Optional | Enables IMDb rating, year, runtime, and genre enrichment for trending movie titles in `sync-feeds.mjs` (skipped gracefully if unset) |
| `YOUTUBE_API_KEY` | GitHub Action Secret | Optional | Reserved optional key for future YouTube Data API trailer/schedule enrichment (skipped gracefully if unset) |
| `KEYSTORE_BASE64` / `KEYSTORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD` | GitHub Action Secrets | Optional | Signed release keystore secrets for `.github/workflows/build-android.yml` (falls back to debug preview APK if omitted) |

See [`web/.env.example`](./web/.env.example) for the complete template with zero secrets.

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

### Keeping Live Updates Running Reliably

- **Why scheduled runs sometimes appear late on GitHub:** GitHub Actions runs top-of-the-hour crons (`:00`) under heavy global load, causing delays or skipped triggers. Moving `sync-feeds.yml` to off-peak minute **`17 */3 * * *`** plus `timeout-minutes: 10` reduces queue delays and stops hung feeds from blocking later runs.
- **Required GitHub repo setup:**
  1. Ensure `.github/workflows/sync-feeds.yml` is committed to the **default branch (`main`)** (GitHub ignores `schedule` on other branches).
  2. Set **Repository Variables** `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `VITE_APPWRITE_DATABASE_ID` and **Secret** `APPWRITE_API_KEY` (note: `appwrite-sync.yml` schema pushes use `APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID`).
  3. Under **Actions → Sync Live Feeds to Appwrite**, verify the workflow is **Enabled**. On free GitHub repos, scheduled workflows auto-pause after **60 days** without repo activity—re-enable or push a commit if paused.
- **Optional exact-to-the-minute external trigger (free):** If you ever need guaranteed on-the-second runs beyond GitHub's best-effort cron, call GitHub's `workflow_dispatch` endpoint every 3 hours from a free **Cloudflare Cron Trigger** or **cron-job.org** using a fine-grained PAT (`actions: write` only).
- **Already instant without waiting for sync:** Live Sports scores, parallel global/regional search, user-created events, ratings, written reviews, bookmarks, and RSVPs all update **immediately** directly on Web and Android.

## Documentation

- [`SPOTIN_PRODUCT_AND_BUSINESS_BLUEPRINT.md`](./SPOTIN_PRODUCT_AND_BUSINESS_BLUEPRINT.md) — complete product understanding, honest technical audit, India market potential, monetization, GTM strategy, roadmap, and handover asset report.
- [`QA_CHECKLIST.md`](./QA_CHECKLIST.md) — end-to-end QA status table, exact root causes + fixes, **Set Appwrite Table Permissions**, and manual **QA Smoke Test (Appwrite E2E)** workflow instructions.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — full architecture, security hardening, Worker AI binding, and two-speed 3-hour freshness pipeline.
- [`HANDOVER.md`](./HANDOVER.md) — white-label swap checklist, env vars/secrets, and ownership transfer guide.
- [`android/README.md`](./android/README.md) — native Kotlin + Jetpack Compose build and signing guide.

## Cloudflare Workers Note

`.github/workflows/deploy-web.yml` deploys explicitly via `npx wrangler deploy --config web/wrangler.jsonc` so both the **SPA fallback** (`"not_found_handling": "single-page-application"` plus the Worker `/index.html` status-`200` fallback for non-`/api/*` 404s) and the **`AI` binding** are published together. Do **not** create `web/public/_redirects` (Cloudflare Workers Static Assets rejects `_redirects` files with error code `100324`).

## Sources & Acknowledgements

© 2026 Spotin. All rights reserved. Open data and map sources acknowledged include **OpenStreetMap contributors**, **OpenFreeMap**, **TVmaze (CC BY-SA)**, **AniList**, **Jikan**, **Kitsu**, and the verified public news publishers linked directly from each article. Spotin indexes official metadata, reference links, verified public events, and partner offers only and does **not** host, link, or promote unauthorized streaming, scraping, or piracy sources.