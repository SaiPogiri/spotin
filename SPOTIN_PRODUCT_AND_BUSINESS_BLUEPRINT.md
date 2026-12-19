# Spotin — Complete Product Understanding, Business Potential & Strategy Blueprint

**Tagline:** *Discover. Rate. Gather.*  
**Ownership:** © 2026 Spotin. All rights reserved.  
**Live Web URL:** `https://spotin.spotinmyapps.workers.dev`  
**Platforms:** Web (React + TypeScript + Vite + PWA on Cloudflare Workers) & Native Android (Kotlin + Jetpack Compose + Material 3)  
**Document Status:** Grounded directly in the verified repository implementation as of December 2026 (zero inflated metrics, zero speculative claims presented as completed work).

---

## 1. Executive Summary

**Spotin** is an **India-first Entertainment, Anime, Live Sports & Local Events Discovery Platform** built on a strictly **free-tier, keyless-first, open-source-aligned architecture**. It combines two worlds that usually live in separate fragmented apps:

1. **What to Watch & Follow (Global + Regional India):** Movies (Telugu, Tamil, Hindi, Malayalam, Kannada, English & international), TV/streaming series, Japanese anime with airing schedules, live sports scoreboards (India-first cricket such as bilateral series like India vs Sri Lanka, football, Formula 1, esports hubs), and curated entertainment headlines.
2. **What to Do Nearby (Public + Private Gatherings):** Neighborhood events, college fests, anime meetups, sports turfs, local offers/perks, and **Private / Invite-Only group events** for apartments, gated societies, friend groups, families, and clubs—across both major metros and small towns/villages in India.

The platform is architected to be **production-secure, white-label ready, and low-burn**: every external integration (database, auth, AI assistant, maps, analytics) sits behind a single swappable adapter and environment-driven config manifest, allowing Spotin to scale from a ₹0/month MVP to a commercial consumer product or licensed white-label asset without rewriting UI code.

---

## 2. The Problem We Solved

Indian audiences—especially students, anime/pop-culture fans, regional movie lovers, cricket followers, and community organizers—face severe discovery fragmentation:

| Pain Point | How Users Cope Today | How Spotin Solves It |
| :--- | :--- | :--- |
| **Fragmented Entertainment Apps** | Switching between IMDb, MyAnimeList, Cricbuzz, OTT search, and news sites | One unified Dark Violet hub for Movies, Series, Anime, Live Sports, News, and Release Calendar |
| **Regional & Theatrical Search Blind Spots** | Smaller or newly released Indian films (e.g., *Alias Rukmini*) vanish on store-only search APIs | Multi-source live search (`iTunes IN + US`, `TVmaze`, `AniList`, `Jikan`) plus a filtered **Wikipedia** movie/series fallback with `pilicense=any` official theatrical posters |
| **Missing Tier-2 / Tier-3 / Small-Town Events** | Ticketing giants focus on metros and large paid concerts | Free-text **`Town / City / Area *` + optional `State`**, grouped India location presets (including AP & Telangana towns), and user-initiated **Nominatim GPS reverse-geocoding** showing exact detected locality |
| **No Simple Space for Private Group Plans** | Apartment movie nights, turf matches, and potlucks buried in noisy WhatsApp threads | Built-in **Public vs. Private / Invite-Only** event creation with invite codes, max guest caps, *"What to Bring"* notes, RSVP counts, and QR event passes for free gatherings |
| **Privacy-Hostile & Login-Walled UX** | Forced sign-up walls and background GPS tracking before users even browse | Prominent **Continue as Guest** mode (local persistence + subtle `"Guest"` badge) and **click-only GPS** (background GPS strictly off) |
| **High Infrastructure Cost & Anti-Bot Risks** | Paid media/map APIs and brittle scraping behind paywalls | Zero paid APIs, zero hardcoded secrets, zero anti-bot scraping (external ticketing sites supported strictly as verified outbound links), and official India map boundaries bundled same-origin |
| **Broken SPA Reloads & Stale Feeds** | Nested routes returning 404 on static hosts; slow manual sync pipelines | Cloudflare Worker config (`web/wrangler.jsonc`) with SPA `not_found_handling` + Worker `/index.html` (`200`) fallback, paired with a **Two-Speed Freshness Model** (3-hour sync + instant focus/pull refresh & direct writes) |

---

## 3. Exact Inventory of What We Built

### 3.1 Web Application (`web/`)
- **Design System (`web/src/index.css`):** High-contrast **Dark Violet** theme (`#0B0714` background, `#140E24` cards, `#1C1433` elevated surfaces, `#8B5CF6` / `#7C3AED` / `#A78BFA` accents, `#F5F3FF` primary text, `#B8B0D4` secondary text) plus cohesive Light Mode toggle. Distinct semantic accents highlight Live Sports (Coral), Movies (Amber), Anime (Magenta), Series (Periwinkle), Events/Offers (Emerald), and Communities (Soft Violet). Reusable crisp button/chip tokens (`.spotin-btn-primary`, `.spotin-btn-secondary`, `.spotin-chip-active`, `.spotin-chip-inactive`, `.spotin-icon-btn`).
- **Home Discovery (`web/src/pages/HomePage.tsx`):**
  - Compact **Live Now** strip with pulsing indicator, elapsed `"Updated X min ago"` readout, clickable **India / Detected Location** pill, manual spinning **Refresh** button (refreshes catalog + live sports immediately), and **Live Scores** link.
  - 5-second auto-sliding **Featured Spotlight** (up to 10 mixed non-duplicate items with progress dots, pause-on-hover/focus, swipe, and `prefers-reduced-motion` support).
  - Quick Category & Mood Bar (`Nearby Events`, `Live Sports`, `Movies`, `Anime`, `TV Series`, `Groups`, `Need a Laugh`, `Late Night Binge`, `Free Tonight`).
  - Dedicated rows for Movies, Anime & Series (with Episode Check-In cues), **Events & Sports Near You** (dark map preview + inline **Interested / Going** RSVP & **Get Directions**), inclusive **Hosting an Event or Gathering?** banner, and Latest News Feed.
- **Entertainment & Dedicated Anime Hub (`web/src/pages/EntertainmentPage.tsx`, `web/src/lib/categories.ts`):**
  - 15 India-first categories and a 9-topic **Anime & Manga Hub** (`Conventions`, `Cosplay`, `Screenings`, `Manga Exhibitions`, `Merch Pop-ups`, `Fan Meetups`, `Watch Parties`, `Japanese Cultural`, `Anime Gaming`) with **Follow Interest** boost.
  - Loose case-insensitive language & industry synonym filtering (`te`/`telugu`/`tollywood`, `ta`/`tamil`/`kollywood`, `hi`/`hindi`/`bollywood`, `ml`/`malayalam`/`mollywood`, `kn`/`kannada`/`sandalwood`, `en`/`english`).
  - Auto live regional suggestions when a selected language returns fewer than 6 items (6-hour cache) plus **"Popular across India"** fallback section.
- **Global & Live Multi-Source Search (`web/src/components/GlobalSearchModal.tsx`, `web/src/lib/liveMediaSearch.ts`):**
  - Keyboard shortcuts (`Ctrl+K` / `/`), natural-language query parsing (e.g., `"free events in Visakhapatnam"`, `"anime conventions in Hyderabad"`), transliterated Indian spellings, and live parallel lookup across **AniList** (primary anime), **Jikan** (anime fallback), **TVmaze** (international series), **iTunes IN + US** (Indian & international movies), and filtered **Wikipedia** movie/series fallback with `pilicense=any` official fair-use posters (eliminating missing theatrical films like *Alias Rukmini*).
  - Single clean **×** clear button (global CSS suppresses native browser `::-webkit-search-cancel-button` duplicate icons) and resilient `onError` image fallback tiles.
- **Unified Sports (`web/src/pages/Sports.tsx`, `web/src/lib/sportsAdapter.ts`):**
  - Two tabs: **Live & Online** (ESPN keyless scoreboard with `?sport=cricket&region=in&lang=en`, scanning every event per league and prioritizing live India bilateral matches like **India vs Sri Lanka**, plus Football, Formula 1, and Esports schedule hubs) and **Nearby Sports Events**.
- **Explore Nearby & India-Boundary-Compliant Map (`web/src/pages/ExploreNearbyPage.tsx`, `web/src/components/EventMap.tsx`, `web/src/components/LocationPickerModal.tsx`, `web/src/lib/geo.ts`):**
  - Bundled **Leaflet + OpenStreetMap** enhanced with **`@india-boundary-corrector/leaflet-layer`** and same-origin `web/public/india_boundary_corrections.pmtiles` for accurate official India borders.
  - **Location Picker Modal:** Default country **India**, user-initiated **"Use My Location"** → keyless **OpenStreetMap Nominatim** reverse-geocoding (7-day bounded cache, exact detected locality shown on Home/Nearby chips + highlighted row inside picker), grouped presets (**Major Metros**, **Andhra Pradesh**, **Telangana**, **Other Major Cities**), search filter, and free-text **"Enter any city, town, or village"** + optional State.
  - Filters by date window, entry type/mode (`Free Entry`, `Paid`, `Online`, `Offline`), and opt-in radius (`2 km`–`50 km`).
- **Event Creation, Private Gatherings & Digital Passes (`web/src/components/SubmitDiscoveryModal.tsx`, `web/src/components/DetailModal.tsx`, `web/src/components/DigitalEventPassModal.tsx`):**
  - Free-text **`Town / City / Area *`** + optional **`State`** + **`Venue / Ground / Landmark`**, Organizer Types, Online/Offline/Hybrid modes, max guest cap, *"What to Bring"* note, **Public** (moderation queue) vs. **Private / Invite-Only** (`/?invite=<code>` deep-link, Rotate/Revoke Invite, address hidden until valid invite), **Interested / Going** RSVP, **local SVG QR Digital Event Pass** for free events, duplicate scan blocking (`redeemEventPassCode()`), **Add to Google Calendar**, **Report Issue**, and **Confirm Active / Report Expired** trust actions.
- **Universal Ratings, Reviews & Watchlist (`web/src/components/ReviewsAndComments.tsx`, `web/src/pages/WatchlistPage.tsx`, `web/src/pages/CalendarPage.tsx`):**
  - 1–5 star ratings (rating-only or written), live average/count readout, optional review tags (*Must Watch*, *Regional Gem*, *Rewatch*, *Skip*), spoiler blur toggle, helpful upvote, edit/delete/report, 1-level threaded comments, **Watched / Watching / Interested** status toggles, **"Mark Ep X Watched"** check-ins, and shareable themed collections.
- **Guest Mode & Auth (`web/src/lib/auth.tsx`, `web/src/components/AuthModal.tsx`, `web/src/pages/ProfilePage.tsx`, `web/src/components/TopNav.tsx`):**
  - Prominent **"Continue as Guest"** button below Sign-In, persisted local guest session, subtle `"Guest"` badge in drawer/profile, and **"Sign In / Create Account"** CTA for cross-device cloud sync.
  - In-app handling of `/login`, `/signin`, `/auth`, `/signup`, `/?auth=signin`, and `/?view=legal` to eliminate 404s.
- **SpotinBot (`web/src/components/SpotinBotIcon.tsx`, `web/src/components/SpotinAssistant.tsx`, `web/src/lib/ai/SpotinAssistantAdapter.ts`):**
  - Compact **`46×46px` animated Dark Violet mascot orb** featuring a unique pin-visor bot silhouette, gentle floating bob, breathing violet aura ring, cute periodic eye blink, pulsing antenna beacon, hover micro-label (`"SpotinBot"`), and springy drawer pop-in (respecting `prefers-reduced-motion`).
  - Greets users with 6 quick action buttons (`Top Movies`, `Airing Anime`, `Nearby Events`, `Sports & Live`, `Free Tonight`, `Host an Event`), clickable result cards, ~1s typing indicator, and swappable backend routing (`POST /api/chat` via Cloudflare Workers AI `@cf/meta/llama-3.1-8b-instruct` with graceful automatic fallback to the built-in local matcher).
- **Moderation, Legal & Offline PWA (`web/src/pages/ReviewQueuePage.tsx`, `web/src/pages/Legal.tsx`, `web/public/sw.js`, `web/public/manifest.json`):**
  - 4-tab `/review` dashboard (**Pending Approvals**, **Reported Listings**, **Manage Events**, **Sync Health & Logs**).
  - Updated **Terms & Conditions**, **Privacy Policy**, and **Sources & Acknowledgements** (`© 2026 Spotin. All rights reserved.`) replacing generic `"Credits"` labels.
  - Production-only Service Worker (`sw.js` `v3`, bypassing `.pmtiles` & byte-range requests), installable PWA manifest & icons, offline notice banner, and dynamic Open Graph / Twitter / Schema.org `Event` JSON-LD SEO.

### 3.2 Native Android App (`android/`)
- Pure **Kotlin + Jetpack Compose + Material 3** (`com.spotin.app`, `minSdk = 24`, `targetSdk = 35`, no WebView wrapper).
- **5 Bottom Tabs + Calendar + Legal:** `HomeScreen`, `EntertainmentScreen`, `SportsScreen`, `NearbyScreen`, `ProfileScreen`, `CalendarScreen`, `LegalScreen`.
- **Upgraded APK Brand Assets:** Cohesive **Dark Violet** adaptive launcher icon (`ic_launcher_background.xml`, `ic_launcher_foreground.xml`), **Android 13+ Material You themed monochrome icon** (`ic_launcher_monochrome.xml`), and matching `SpotinLogoMark`.
- **Unique Animated SpotinBot (`SpotinBotBadge.kt`, `SpotinAssistantSheet.kt`):** Compact **`46.dp` Canvas-drawn orb** with float bob, aura pulse, blinking twin visor eyes, and pulsing antenna dot mirroring Web.
- **Full Feature Parity with Web:** Guest Mode, India-first live cricket prioritization (`region=in&lang=en`), Nominatim GPS reverse-geocoding + `LocationPickerSheet`, `SubmitEventSheet` (`Town / City / Area *` + optional `State`), loose regional language synonym filtering + `"Popular across India"` fallback, `iTunes IN + US` + filtered `Wikipedia` movie/series search with `pilicense=any` posters, native **Pull-to-Refresh (`PullToRefreshBox`)** on Home/Sports/Nearby, **`ON_RESUME` auto-refresh** (5-min cooldown), `geo:` Maps directions, `Intent.ACTION_SEND` share links, Google Calendar intent, universal ratings/reviews/comments, and Chrome Custom Tabs.
- **CI/CD:** `.github/workflows/build-android.yml` publishes `spotin.apk` + SHA-256 checksum to GitHub Releases (debug preview by default; auto-switches to signed release APK when keystore secrets are configured).

### 3.3 Cloudflare Worker, SPA Routing & Security (`web/src/worker.ts`, `web/wrangler.jsonc`, `.github/workflows/deploy-web.yml`)
- Deploys explicitly via `npx --yes wrangler@latest deploy --config web/wrangler.jsonc` (fixed the root cause where a static-only `--assets=web/dist` command bypassed both SPA routing and the `AI` binding).
- `web/wrangler.jsonc` declares `"main": "./src/worker.ts"`, `"ai": { "binding": "AI" }`, and `"assets": { "directory": "./dist", "binding": "ASSETS", "not_found_handling": "single-page-application", "run_worker_first": ["/api/*"] }`.
- Worker serves `/index.html` with HTTP `200` for non-`/api/*` 404 responses (so reloading `/entertainment`, `/sports`, `/explore`, `/nearby`, `/calendar`, `/watchlist`, `/profile`, `/legal`, etc. works cleanly), adds CSP & security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), enforces payload caps & per-IP rate limiting on `POST /api/chat`, and never requires `web/public/_redirects`.

### 3.4 Two-Speed Freshness Pipeline (`scripts/sync-feeds.mjs`, `.github/workflows/sync-feeds.yml`)
1. **Background Sync (`Sync Feeds`):** Runs every **3 hours** at off-peak minute **`:17`** (`cron: "17 */3 * * *"`, `timeout-minutes: 10`, `workflow_dispatch` on `main`, `concurrency` guarded) refreshing Movies (multi-source + regional Telugu/Tamil/Hindi/Malayalam/Kannada feeds + optional `OMDB_API_KEY` enrichment), TVmaze (rolling today + 7 days), AniList + Jikan + Kitsu anime (SFW deduplicated), and regional entertainment news. Logs **IST** start/finish timestamps and counts to `$GITHUB_STEP_SUMMARY`. Performs SHA-256 deduplication, date-change checks, HTML/URL sanitization, tracking-param stripping, and free-tier storage pruning. Optional `OMDB_API_KEY` and `YOUTUBE_API_KEY` live strictly in GitHub Actions Secrets.
2. **Real-Time Client & DB (Zero Wait):** Auto-refreshes quietly on app open/tab focus/resume (5-min cooldown); offers instant manual **Refresh** (Web) and **pull-to-refresh** (Android); applies events, ratings, written reviews, bookmarks, and RSVPs immediately; and queries live sports and regional media on demand.

### 3.5 White-Label & Swappable Architecture
Centralized manifests (`web/src/config/appConfig.ts`, `android/.../config/AppConfig.kt`) and single-file adapter boundaries (`SpotinDataAdapter.ts` / `SpotinRepository.kt`, `AuthProvider.ts` / `AuthProvider.kt`, `SpotinAssistantAdapter.ts` / `SpotinAssistantAdapter.kt`, `AnalyticsProvider.ts` / `AnalyticsProvider.kt`) allow rebranding or swapping database, auth, AI, maps, and analytics solely via environment variables and one file per layer (documented in `HANDOVER.md`).

---

## 4. Honest Current-State Audit (Live vs. Planned)

Transparency matters for product planning and buyer/investor credibility:

- **Live & Working Now:** Web SPA + PWA on Cloudflare Workers (`--config web/wrangler.jsonc`), `AI` Worker binding, Dark Violet Web & Android parity, Guest Mode, compact animated SpotinBot, multi-source live search (including Wikipedia theatrical films & posters), India-first live cricket scores, Nominatim GPS reverse-geocoding & small-town picker, free-text event creation, QR pass generation, 3-hour sync pipeline with IST summary, and automated Android APK release workflow.
- **Currently Device-Local (Ready for Backend Promotion):** Ratings, written reviews, comments, RSVPs, private invite-only events, moderation overrides, and Guest Mode bookmarks persist locally on-device (`localStorage` / in-memory ViewModel state) until promoted into authenticated shared backend tables. Signed-in Appwrite cloud sync is wired for core catalog & user watchlists.
- **Optional / Pending External Setup:**
  - `APPWRITE_API_KEY` & `VITE_APPWRITE_*` for live cloud DB writes; optional `OMDB_API_KEY` & `YOUTUBE_API_KEY` for extra movie/trailer enrichment.
  - Android release keystore secrets (`KEYSTORE_BASE64`, etc.) for Play Store–ready signed upgrades.
  - Production analytics (`ENABLE_ANALYTICS=false` no-op stub by default).
  - Server-side multi-admin RBAC for `/review` and server-side ticket/UPI payment gateway (not added yet to stay 100% free-tier).

---

## 5. Market Opportunity & Target Audiences (India-First)

1. **Regional & Global Entertainment Explorers:** Audiences tracking Telugu (Tollywood), Tamil (Kollywood), Hindi (Bollywood), Malayalam (Mollywood), Kannada (Sandalwood), Hollywood, K-dramas, and anime in one place.
2. **Gen-Z & Anime / Gaming Fandoms:** Underserved niche for anime conventions, cosplay meetups, manga exhibitions, watch parties, and gaming tournaments outside mega ticketing sites.
3. **Tier-2 / Tier-3 Cities & Small Towns:** Fast-growing college and youth populations (e.g., Visakhapatnam, Vijayawada, Guntur, Warangal, Tirupati, Kochi, Coimbatore, Mysuru, Jaipur, Indore, etc.) whose local events are largely invisible online.
4. **Community & Private Group Organizers:** Apartments, gated societies, friend groups, turf sports players, college clubs, and independent hosts needing frictionless invite codes, RSVP tracking, and free QR passes.
5. **Live Cricket & Sports Fans:** Casual fans wanting quick live scores (IND bilateral series, IPL, football, F1) paired with local screening nights and turf games.

---

## 6. Competitive Differentiation & Defensible Moat

| Dimension | BookMyShow / District | IMDb / Letterboxd | WhatsApp / Instagram | **Spotin** |
| :--- | :---: | :---: | :---: | :---: |
| Regional + Global Movies, Series & Anime | Partial | Entertainment only | Noisy / unsearchable | **Unified** |
| Live Sports + Local Sports Events | Metro tickets only | No | Scattered | **Unified** |
| Small-Town / Free-Text India Local Events | Weak | None | Hard to discover | **Built-in** |
| Private Invite-Only Events + Free QR Pass | No | No | Manual lists | **Built-in** |
| Guest-First, Zero Background GPS | Account / heavy tracking | Account-heavy | Account required | **Privacy-first** |
| Operating Burn Rate | Very high | High | N/A | **Near-₹0 free-tier core** |
| White-Label / Swappable Stack | Closed | Closed | Closed | **Config-driven** |

Spotin's long-term moat is **hyperlocal community density + repeat habit**: entertainment keeps users opening the app daily/weekly, while local events, private group invites, and ratings turn passive browsers into active local networks.

---

## 7. Monetization & Business Model Roadmap

Built to stay sustainable without intrusive dark patterns or paid-API bloat:

- **Phase 0 — Free-Tier Growth (Current):** ₹0 core operating cost (Cloudflare Workers free tier, GitHub Actions free tier, keyless public APIs, OSM/Nominatim, bundled boundary tiles). Focus on retention, search quality, and organizer seeding.
- **Phase 1 — Verified Hosts, Featured Badges & Official Affiliate Links:** Activate `ENABLE_PROMOTED_BADGES` for clearly labeled **Promoted / Featured** local listings; charge flat low monthly fees to verified venues/cafes/event organizers; earn affiliate referrals on official outbound ticketing links (no scraping).
- **Phase 2 — Optional Paid Ticketing & Pro Organizer Suite:** Add UPI/payment gateway integration with a transparent small platform fee on paid tickets only (free events remain 100% free), plus QR door check-in analytics, recurring event templates, and audience RSVP exports.
- **Phase 3 — White-Label Licensing & Brand Sponsorships:** Package Spotin's config-driven Web + Android stack (`appConfig.ts`, `HANDOVER.md`) for college fests, gated-society chains, regional media brands, or city tourism boards, alongside hyperlocal event/campus sponsorships.

*(No fabricated revenue forecasts are included here; unit economics should be validated once active city cohorts and organizer retention data exist.)*

---

## 8. Go-To-Market (GTM) Playbook

1. **Seed 2–3 Anchor Cities First:** Start deep in **Visakhapatnam**, **Hyderabad**, and **Bengaluru** (before widening nationally) by listing real weekend meetups, screenings, open mics, 5K runs, and anime fan events.
2. **Campus & Fandom Ambassador Loop:** Partner with anime clubs, coding/hackathon clubs, photography societies, and college fest committees who already need free RSVP pages and shareable `/event/<id>` links.
3. **Private-Event Viral Loop:** Encourage apartment associations, turf cricket captains, and friend groups to host free private movie nights/potlucks via Spotin—every `/?invite=<code>` link naturally introduces new users with zero ad spend.
4. **Search & Cricket Acquisition:** Live India cricket scores (IND vs SL, IPL) and regional movie pages (e.g., *Alias Rukmini*) create organic search and repeat check-in habits.
5. **Android Community Distribution:** Ship updated signed APK releases via GitHub Releases and target Google Play Store once initial retention and signing secrets are finalized.

---

## 9. Key Product Metrics (North Star & KPIs)

Once opt-in privacy-respecting analytics (`AnalyticsProvider`) are enabled, track:
- **North Star:** **Weekly Active Discoverers & Gatherers** (users who either save/rate a title OR RSVP/host/share an event in a week).
- **Discovery Health:** Search-to-detail click rate, zero-result search rate, % of searches hitting live fallback successfully.
- **Regional Engagement:** Language filter usage split (`te`, `ta`, `hi`, `ml`, `kn`, `en`).
- **Event Loop:** Events created per week (public vs. private), RSVP → Digital Pass issuance rate, invite-link conversion rate.
- **Retention & Quality:** Day-7 / Day-30 return rate, % of verified/fresh listings, reported-listing resolution time.

---

## 10. Roadmap (90 Days → 12 Months)

- **Days 1–30 (Hardening & Cloud Sync):** Promote ratings, reviews, RSVPs, comments, and private events from local storage into authenticated backend tables with proper server-side RBAC; configure signed Android release keystore; verify live `Sync Feeds` 3-hour runs and Cloudflare Worker `AI` binding in production.
- **Days 31–60 (City Seeding & Trust):** Seed 100+ verified events across Vizag, Hyderabad, and Bengaluru; launch lightweight organizer verification workflow; enable privacy-respecting analytics (`AnalyticsProvider`) for funnel tracking.
- **Days 61–90 (Distribution & Growth):** Google Play Store submission (AAB build), push notifications/email digest for followed cities & anime hubs, shareable card images for Instagram/WhatsApp stories.
- **Months 4–12 (Monetization & Scale):** Roll out clearly labeled Promoted Badges & cafe/venue perks, optional UPI ticketing for paid events, Pro Organizer Dashboard, and white-label deployments for partner campuses/communities.

---

## 11. Key Risks & Mitigations

| Risk | Mitigation Already Built / Planned |
| :--- | :--- |
| **Upstream free API rate limits or downtime** | Multi-source fallbacks (`AniList` → `Jikan`, `iTunes IN` → `US` → `Wikipedia`), client/local caching, graceful curated previews, compact source-warning logs |
| **Spam, fake, or outdated local events** | 4-tab `/review` moderation queue, `Report Issue` button, 6 trust statuses (`date_changed`, `cancelled`, etc.), auto-expiring countdowns, planned server-side RBAC |
| **Copyright / piracy / scraping exposure** | Zero hosted streams, zero anti-bot scraping, `sanitizeExternalUrl()` (HTTPS-only, tracking stripped), clear Terms/Privacy/Sources & Acknowledgements ownership |
| **Cold-start empty city feeds** | Pre-seeded India featured events, `"Popular across India"` fallback, private group utility (works with 5 friends immediately), free-text town support |
| **Cost spikes on AI chat** | Per-IP rate limiting + 8 KB payload cap in `web/src/worker.ts` + automatic `{ fallback: true }` drop-back to local zero-cost matcher |

---

## 12. Asset & Handover Value

Whether operated directly as a consumer brand or offered as a turnkey white-label platform, Spotin's core asset value comes from:
1. **Cross-platform parity** (modern React 19 PWA + native Kotlin/Jetpack Compose Android app).
2. **Low operating cost** (keyless-first pipeline, Cloudflare Workers free-tier edge runtime, 3-hour automated sync).
3. **Clean ownership & swap-readiness** (`appConfig.ts`, `AppConfig.kt`, single-adapter DB/Auth/AI/Analytics boundaries, `HANDOVER.md`).
4. **India-specific technical readiness** (bundled official India boundary map corrections, regional cinema/language synonym engine, India-prioritized live cricket, small-town Nominatim reverse-geocoding).
5. **Distinctive brand identity** (cohesive Dark Violet design system, adaptive Android launcher + monochrome Material You icon, and animated **SpotinBot** mascot).

---

*Related Documentation:* [`README.md`](./README.md) · [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`HANDOVER.md`](./HANDOVER.md) · [`android/README.md`](./android/README.md)
