# Spotin

**Spotin** is an Entertainment & Local Discovery web platform built for browsing curated films, series, documentaries, and animation alongside verified neighborhood events and local partner perks.

- **Live Production URL:** https://spotin.spotinmyapps.workers.dev
- **Hosting:** Cloudflare Workers (Static Assets) via `.github/workflows/deploy-web.yml`
- **Backend:** Appwrite TablesDB (`spotin_db`, Database ID `6b2560ea0007d621f443`)

## Features

- **Modern Dark/Light Media Interface:** Sleek glassmorphism sticky navigation, full-width featured spotlight hero, category filter pills (`All`, `Movies`, `Series`, `Anime`, `Schedules`), horizontal carousels for Trending Entertainment and Upcoming Releases, Latest News & Feed Updates, and a Bento grid for nearby events, offers, and goodies.
- **Quick-View Detail Modal:** Click any entertainment, news, event, or perk card to inspect its summary, rating, airing schedule or venue details, save to watchlist, and open the attributed source link safely.
- **Keyless Scheduled Feed Sync:** Automated GitHub Actions job (`scripts/sync-feeds.mjs`) pulls TV series and airing schedules from **TVmaze (CC BY-SA)**, trending/upcoming anime from **AniList**, and movie/entertainment news from public RSS feeds (**Variety**, **Collider**, **Anime News Network**, **Crunchyroll News**) with zero third-party API keys required.
- **Persistent Theme Toggle:** Defaults to sleek Dark Mode (`#0b0d12`) with Light Mode (`#f6f7f9`) persisted exclusively in `localStorage` under `spotin-theme`.
- **Verification Status Badges:** Standardized trust labels for local listings — `officially_confirmed`, `community_confirmed`, `community_reported`, `needs_recheck`, and `expired`.
- **Direct Android APK Install Modal:** In-app modal defaulting to `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` (overridable via `VITE_APK_DOWNLOAD_URL`), displaying release metadata (version, release date, file size, minimum Android version), SHA-256 checksum with one-click copy, and sideloading instructions.
- **Privacy-First Local Discovery:** Defaults to manual city search and pill filters. Browser geolocation is never requested automatically on page load.
- **Read-Only Guest Mode + Appwrite Sync:** Browse the full public catalog without an account. Guest Mode watchlist selections stay in session memory only; signing in enables private Appwrite TablesDB sync with owner-only row permissions.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend SDK:** Appwrite Web SDK (`TablesDB`, `Account`)
- **Typography:** Outfit (display), Plus Jakarta Sans (body), JetBrains Mono (tabular metadata & checksums)
- **CI/CD:** GitHub Actions deploying `web/dist` to Cloudflare Workers

## Environment Variables

Configure public identifiers in your build environment (never commit secrets or `.env` files):

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_APPWRITE_ENDPOINT` | Optional | Public Appwrite API endpoint (falls back to curated preview if unset) |
| `VITE_APPWRITE_PROJECT_ID` | Optional | Public Appwrite project ID |
| `VITE_APPWRITE_DATABASE_ID` | Optional | Appwrite database ID (defaults to `spotin_db`) |
| `VITE_APK_DOWNLOAD_URL` | Optional | Direct `https://` URL to a signed Android `.apk` package (object storage or Worker proxy) |

## Local Development

```bash
npm install
npm run dev
```

To verify types and production build inside `web/`:

```bash
cd web
npx tsc --noEmit
npm run build
```

## Cloudflare Workers Note

Do **not** create `web/public/_redirects`. Cloudflare Workers Static Assets rejects `_redirects` files with error code `100324`.

## Legal Boundary

Spotin indexes official metadata, reference links, verified public events, and partner offers only. Spotin does **not** host, link, or promote unauthorized streaming, scraping, or piracy sources.