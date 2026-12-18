# Spotin

**Spotin** is an Entertainment & Local Discovery web platform for browsing movies, TV series, upcoming airing schedules, anime, and entertainment news alongside verified neighborhood events and local partner perks.

- **Live Production URL:** https://spotin.spotinmyapps.workers.dev
- **Hosting:** Cloudflare Workers (Static Assets) via `.github/workflows/deploy-web.yml`
- **Backend:** Appwrite TablesDB (`spotin_db`, Database ID `6b2560ea0007d621f443`)

## Features

- **Modern Dark/Light Media Interface:** Glassmorphism sticky navbar (`z-50`, `backdrop-filter: blur(12px)`), full-width hero spotlight, category filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`), horizontal carousels for Trending Entertainment and strictly upcoming Releases (`>= today`, soonest-first), newest-first Latest News & Feed Updates, and a Bento grid for nearby events, offers, and goodies.
- **Clickable Quick-View Detail Modal:** Every card across Home, Entertainment, and Explore Nearby opens an accessible dialog (`Enter`/`Space`/`Escape` keyboard support) displaying artwork or gradient fallback, category pill, rating, status, release date or airing schedule, summary, source attribution, last updated timestamp, **Save to Watchlist** action, and **"View Full Details on {Source}"** external link (`target="_blank" rel="noopener noreferrer"`).
- **2-Hour Keyless Feed Sync & Auto-Pruning:** Scheduled GitHub Actions job (`.github/workflows/sync-feeds.yml`, `cron: "17 */2 * * *"`) syncs with zero third-party API keys and automatically prunes expired rows to keep Appwrite free-tier storage lean:
  - **TVmaze (CC BY-SA):** Rolling today + 7-day `/schedule/web` and `/schedule?country=US` episodes (archival `/shows?page=0` removed).
  - **AniList GraphQL:** Current/upcoming airing schedules and trending seasonal anime (`isAdult: false`).
  - **Verified Public RSS Aggregator (26 sources):**
    - *Movies:* Variety, The Hollywood Reporter, IndieWire, FirstShowing, Collider, /Film, TheWrap, The Playlist, ComingSoon, Dark Horizons, Roger Ebert, Screen Rant
    - *Series & Streaming:* Deadline, What's on Netflix, TVLine, TV Insider, Decider
    - *Anime:* MyAnimeList News, Crunchyroll News, Anime Corner, Anime UK News, CBR, Anime News Network *(skipped gracefully if blocked by edge rules)*
    - *News:* The A.V. Club, ComicBook, IGN Movies
  - **Storage Pruning:** Deletes `news_feed` rows older than 14 days (capped at newest 150) and removes outdated shows/schedules earlier than 2 days ago while leaving user-generated tables (`watchlists`, `profiles`, `communities`, `local_events`, `promotions`) untouched.
- **Per-Table Preview Fallbacks:** If Appwrite is unconfigured or any table returns `0` rows, Spotin displays balanced curated preview cards with a subtle inline `"Showing curated preview"` indicator—never empty blank sections.
- **Obsidian + Electric Cyan / Indigo Theme:** Defaults to Dark Mode (`#07090f` canvas, `#22d3ee` cyan accent, `#818cf8` indigo secondary) with Light Mode (`#f4f7fb` canvas, `#0284c7` sky accent, `#4f46e5` indigo secondary) persisted in `localStorage` under `spotin-theme`, complete with a Cyan→Indigo gradient pin logo (`web/public/spotin-logo.svg`) and WCAG-safe button contrast.
- **Verification Status Badges:** Standardized trust labels for local listings — `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired`.
- **Direct Android APK Install Modal & Companion Prep:** Defaults to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` (overridable via `VITE_APK_DOWNLOAD_URL`), showing release metadata, SHA-256 checksum with one-click copy, and sideloading instructions. See [`android/README.md`](./android/README.md) for the planned Kotlin + Jetpack Compose + Media3 outline and signing-key backup checklist.
- **Privacy-First Local Discovery (Phase C):** Quick-select city pills (`Visakhapatnam`, `Hyderabad`, `Bengaluru`, `All Cities`), manual area search, explicit opt-in **"Use My Location"** button (tab-scoped `sessionStorage` only—never auto-prompted on load or saved to Appwrite), Haversine distance filtering (`1 km`–`50 km`), category filters (`Events`, `Restaurant Offers`, `Goodies`, `Places`, `Community`), **"+ Submit Discovery"** modal with privacy reminder banner, and **Confirm Active / Report Expired** actions in Quick-View.
- **Auth, Cross-Device Watchlist & Release Calendar (Phase D):** Guest Mode keeps a device-only watchlist (`spotin-guest-watchlist`). Signing in via the navbar **Guest** modal enables private Appwrite TablesDB sync (`Permission.read/update/delete(Role.user(userId))`) with a one-click **"Sync local items to account"** merge button, simple status toggles (`Plan to Watch`, `Watching`, `Completed`, `Remove`), and a chronological **Today / This Week / Upcoming** Release Calendar in your local time zone.
- **Communities & Sports (Phase E):**
  - **Communities:** Topic-based groups (`Anime Hub`, `Movies & Cinema`, `Series & Streaming`, `Local Hangouts & Offers`, `Sports Talk`) with spoiler blur toggles (*Reveal Spoiler*), upvote reactions, mute controls, **Report** modal (`spam`, `harassment`, `piracy link`, `inaccurate offer`), clear community guidelines, and authenticated posting to Appwrite (`posts` table with graceful local preview fallback).
  - **Sports:** Navbar tab with `All`, `Cricket`, `Football`, `F1 / Motorsport`, and `Esports` filters, live/scheduled/upcoming labels, local start times (`Intl.DateTimeFormat`), official source links, **Follow Team** toggles, and a placeholder adapter ready for a permitted sports API.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend SDK:** Appwrite Web SDK (`TablesDB`, `Account`)
- **Feed Sync Script:** Node.js 22, `node-appwrite`, `fast-xml-parser` (`scripts/sync-feeds.mjs`)
- **Typography:** Outfit (display), Plus Jakarta Sans (body), JetBrains Mono (tabular metadata & checksums)
- **CI/CD:** GitHub Actions deploying `web/dist` to Cloudflare Workers + 2-hour scheduled sync workflow

## Environment Variables

Configure public identifiers in your frontend build environment (never commit secrets or `.env` files):

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `VITE_APPWRITE_ENDPOINT` | Frontend | Optional | Public Appwrite API endpoint (falls back to curated preview if unset) |
| `VITE_APPWRITE_PROJECT_ID` | Frontend | Optional | Public Appwrite project ID |
| `VITE_APPWRITE_DATABASE_ID` | Frontend | Optional | Appwrite database ID (defaults to `spotin_db`) |
| `VITE_APK_DOWNLOAD_URL` | Frontend | Optional | Direct `https://` URL to a signed Android `.apk` package |
| `APPWRITE_API_KEY` | GitHub Action Secret | For live sync | Server API key used strictly inside `.github/workflows/sync-feeds.yml` |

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