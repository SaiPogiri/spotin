# Spotin — Engineering & Architecture Evidence Dossier

> **Scope & Integrity Notice**
> - Every component, version, workflow, table, permission, and security header below was verified directly from the **Spotin** repository source files in this workspace.
> - **Not present in this workspace:** The `sai-portfolio` repository and the `Vochr` repository. No Vochr architecture details, GitHub Actions execution results, uptime figures, or test coverage metrics have been fabricated.
> - Workflow entries below are **implementation evidence** (configuration verified in `.github/workflows/*.yml`), **not** live passing-status badges.

**Repository URL (referenced in `build-android.yml`):** `https://github.com/SaiPogiri/spotin`  
**Live Production URL (referenced in `build.gradle.kts`, `qa-smoke-test.mjs`, `AndroidManifest.xml`):** `https://spotin.spotinmyapps.workers.dev`  
**Android Direct Release APK URL:** `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`

---

## 1. System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WEB["Spotin Web / PWA\nReact 19 + Vite 8 + Tailwind v4\nLeaflet + India Boundary PMTiles\nService Worker (sw.js v3)"]
        AND["Native Android App\nKotlin + Jetpack Compose + M3\nOkHttp + Coil + Navigation Compose\n(com.spotin.app, minSdk 24 / targetSdk 35)"]
    end

    subgraph Edge["Edge & API Layer — Cloudflare Workers (web/wrangler.jsonc)"]
        CW["Cloudflare Worker (web/src/worker.ts)\nStatic ASSETS + Security Headers (CSP, XFO, nosniff)\nPer-IP In-Memory Rate Limiter (20 req/min)"]
        API_CHAT["POST /api/chat\nCloudflare Workers AI Binding (env.AI)\n@cf/meta/llama-3.1-8b-instruct\nMax body 8KB, query 260 chars"]
        API_EVT["GET /api/events\nOn-demand Live Event Aggregator\nCache-Control: public, max-age=900\n10-day window, 2h grace"]
        CW --> API_CHAT
        CW --> API_EVT
    end

    subgraph Fallback["Client-Side AI Fallback"]
        LOCAL_AI["LocalSpotinAssistantAdapter\n(Web & Android)\nOffline/Error/Rate-Limit Matcher"]
    end

    subgraph Backend["Auth & Database — Appwrite Cloud (Singapore)"]
        AUTH["Appwrite Account / Sessions\n(sgp.cloud.appwrite.io/v1)"]
        DB["Appwrite TablesDB: spotin_db\nID: 6b2560ea0007d621f443\nPublic Catalog (read:any, rowSecurity:false)\nUser/Social (create:users, rowSecurity:true)"]
    end

    subgraph Automation["CI/CD & Scheduled Ingestion — GitHub Actions (7 Workflows + Dependabot)"]
        GHA_CI["ci.yml (PR + main gate)\nnode --test (12 tests) + tsc + vite build\n+ JSON & script syntax checks"]
        GHA_SYNC["sync-feeds.yml\ncron: 17 */2 * * * (every 2h)\nscripts/sync-feeds.mjs + Feed Health + cleanup-db.mjs\n+ optional ALERT_WEBHOOK_URL"]
        GHA_WEB["deploy-web.yml\npush web/** -> tsc + vite build\n-> wrangler deploy"]
        GHA_AND["build-android.yml\npush android/** -> JDK 17 + Gradle 8.11.1 (R8)\n-> SHA-256 + GitHub Release APK"]
        GHA_SCHEMA["appwrite-sync.yml & set-permissions.yml\nCLI schema push (incl. language/platform)\n+ role/permission matrix"]
        GHA_QA["qa-smoke-test.yml (workflow_dispatch)\nE2E smoke test + auto-cleanup"]
    end

    subgraph External["External Public Data Providers"]
        MEDIA["TVmaze, AniList GraphQL, Jikan,\nKitsu, OMDb (API key secret),\nRSS Feeds (THR, IndieWire, CBR, ANN, etc.)"]
        EVENTS["Luma Discover API, AllEvents JSON-LD,\nopenCT JSON-LD, Communitie JSON-LD"]
        SPORTS["ESPN Public Scoreboards\n(Cricket, Soccer, F1) — Client-side"]
    end

    WEB -->|"HTTPS Static & /api/*"| CW
    WEB -->|"Appwrite Web SDK (Public Endpoint)"| AUTH
    WEB -->|"Appwrite Web SDK"| DB
    WEB -->|"Live Scores (Network-First SW)"| SPORTS
    WEB -.->|"fallback: true / offline"| LOCAL_AI

    AND -->|"HTTPS POST /api/chat"| API_CHAT
    AND -->|"Appwrite REST + OkHttp"| AUTH
    AND -->|"Appwrite REST + OkHttp"| DB
    AND -->|"Live Scores"| SPORTS
    AND -.->|"fallback: true / timeout (9s)"| LOCAL_AI

    API_EVT --> EVENTS
    GHA_SYNC -->|"fetchWithRetry (12s timeout, 429 backoff)"| MEDIA
    GHA_SYNC --> EVENTS
    GHA_SYNC -->|"APPWRITE_API_KEY (CI Secret Only)"| DB
    GHA_SCHEMA -->|"APPWRITE_API_KEY (CI Secret Only)"| DB
    GHA_QA -->|"APPWRITE_API_KEY + Ephemeral CSPRNG Password"| AUTH
    GHA_QA --> DB
    GHA_WEB -->|"CLOUDFLARE_API_TOKEN"| CW
    GHA_AND -->|"Optional Release Keystore Secrets"| AND
```

### Component Breakdown
- **Spotin Web / PWA (`web/`):** React 19 SPA compiled with Vite 8 and Tailwind CSS v4. Serves an interactive dark Leaflet map with local India boundary corrections (`india_boundary_corrections.pmtiles`), RFC 5545 `.ics` calendar export (`web/src/lib/ics.ts`), Digital Asset Links (`web/public/.well-known/assetlinks.json`), PWA manifest, and Service Worker (`web/public/sw.js` v3) implementing network-first navigation/sports, cache-first fonts, and stale-while-revalidate static assets.
- **Native Android App (`android/`):** Standalone Kotlin + Jetpack Compose + Material 3 app (`com.spotin.app`, no WebView wrapper). Uses OkHttp, Coil, and Navigation Compose, enables R8 shrinking/obfuscation in release builds, encrypts `session_secret` at rest via **Android Keystore AES-256-GCM**, declares HTTPS **App Links** (`autoVerify="true"`), connects to the same Appwrite backend and `POST /api/chat` endpoint, and caches catalog/hosted-event state locally.
- **Cloudflare Worker Edge (`web/src/worker.ts`):** Single edge entry point (`run_worker_first: ["/api/*"]`) that injects strict security headers across every response, serves the SPA bundle via `env.ASSETS`, proxies `POST /api/chat` to Workers AI (`@cf/meta/llama-3.1-8b-instruct`) with city/language/mood/category grounding instructions, and runs live on-demand event aggregation at `GET /api/events` (cached 15 minutes via `Cache-Control: public, max-age=900`). The legacy duplicate `workers/chat/` directory has been removed.
- **Dual AI Fallback (`SpotinAssistantAdapter.ts` / `SpotinAssistantAdapter.kt`):** Both Web and Android send compact catalog context (up to 12 items, query capped at 260 chars) to `/api/chat`. Whenever AI is unavailable, rate-limited (`429`), errors, times out (`9s` on Android), or returns `{ fallback: true }`, both clients seamlessly switch to `LocalSpotinAssistantAdapter`.
- **Appwrite TablesDB (`spotin_db`, `appwrite.config.json`):** Separates public read-only catalog tables (`entertainment_items` with `language`, `platform`, and `idx_entertainment_language`; `promotions`; `news_feed`) from row-security-protected user/community tables (`watchlists`, `local_events`, `event_members`, `event_messages`).

---

## 2. Technology Stack (Verified from Manifests)

| Layer | Technologies & Versions | Source File |
| --- | --- | --- |
| **Web / PWA** | React `^19.3.1`, TypeScript `^5.8.2`, Vite `^8.4.4`, Tailwind CSS `^4.3.5`, Appwrite SDK `^30.1.0`, Leaflet `^1.9.4`, `@india-boundary-corrector/leaflet-layer` `^0.2.2`, Lucide React `^1.94.0` | `web/package.json` |
| **Native Android** | Kotlin + Jetpack Compose (`compose-bom:2024.12.01`), Material 3, Navigation Compose `2.8.5`, OkHttp `4.12.0`, Coil `2.7.0`, Coroutines `1.9.0`, AndroidX Browser `1.8.0`, Java 17, `compileSdk 35`, `minSdk 24`, `targetSdk 35` | `android/app/build.gradle.kts` |
| **Edge / API & AI** | Cloudflare Workers (`compatibility_date: 2026-12-18`), Workers AI binding (`@cf/meta/llama-3.1-8b-instruct`), Static Assets binding (`ASSETS`) | `web/wrangler.jsonc`, `web/src/worker.ts` |
| **Backend & Database** | Appwrite Cloud (`https://sgp.cloud.appwrite.io/v1`), TablesDB `spotin_db` (`6b2560ea0007d621f443`) | `appwrite.config.json` |
| **Ingestion Scripts** | Node.js `>=22` ESM, `node-appwrite` `^33.1.0`, `fast-xml-parser` `^5.12.1` | `scripts/package.json` |
| **CI/CD & Tooling** | GitHub Actions (`ubuntu-latest`), Node 22, JDK 17 (Temurin), Gradle `8.11.1`, `wrangler@latest`, `softprops/action-gh-release@v2` | `.github/workflows/*.yml` |

---

## 3. CI/CD & Automation Evidence (Implementation Evidence)

> All 7 workflows below exist in `.github/workflows/` (plus weekly `.github/dependabot.yml` updates for `web`, `scripts`, `android` Gradle, and `github-actions`). Execution history and pass/fail badges are **not** stored in this workspace — link directly to the GitHub Actions tab or add verified run links before claiming passing status.

| Workflow | File | Triggers | Key Stages & Guardrails | Secrets / Vars Used |
| --- | --- | --- | --- | --- |
| **CI Gate** | `.github/workflows/ci.yml` | `pull_request` (`main`), `push` (`main`) | Runs zero-dependency `node:test` suite (`scripts`), `node --check` on sync scripts, `tsc --noEmit`, `vite build`, JSON config validation (`appwrite.config.json`, `assetlinks.json`), and asserts `web/public/_redirects` is absent. Permissions: `contents: read`. Timeout: 10m. | None required |
| **Deploy Web to Cloudflare Workers** | `.github/workflows/deploy-web.yml` | `push` to `main` (`web/**`, workflow file), `workflow_dispatch` | `concurrency` (`cancel-in-progress: true`), `npm ci`, `tsc --noEmit`, `npm run build`, `wrangler deploy --config web/wrangler.jsonc`. Timeout: 10m. Permissions: `contents: read`, `deployments: write`. | Secret: `CLOUDFLARE_API_TOKEN`; Vars: `CLOUDFLARE_ACCOUNT_ID`, `VITE_APPWRITE_*`, `VITE_APK_DOWNLOAD_URL` |
| **Sync Live Feeds to Appwrite** | `.github/workflows/sync-feeds.yml` | `schedule` (`cron: "17 */2 * * *"` — off-peak every 2h), `workflow_dispatch` | `concurrency` (`cancel-in-progress: false`), runs `node scripts/sync-feeds.mjs` (media APIs, RSS, regional events, Feed Health summary, then `cleanup-db.mjs`), plus optional `ALERT_WEBHOOK_URL` notification on failure. Timeout: 10m. Permissions: `contents: read`. | Secrets: `APPWRITE_API_KEY`, `OMDB_API_KEY`, `YOUTUBE_API_KEY`, optional `ALERT_WEBHOOK_URL`; Vars: `VITE_APPWRITE_*` |
| **Build & Release Android APK** | `.github/workflows/build-android.yml` | `push` to `main` (`android/**`, workflow file), `workflow_dispatch` | JDK 17 + Gradle 8.11.1 (R8 shrinking + resource shrinking enabled on `release`). Signed release if keystore secrets exist, else debug preview fallback. Always deletes temporary keystore (`if: always()`). Computes SHA-256 checksum, writes `$GITHUB_STEP_SUMMARY`, publishes `spotin.apk` + `.sha256` to GitHub Releases. Timeout: 25m. | Secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`; Vars: `VITE_APPWRITE_*` |
| **Sync Appwrite TablesDB Schema** | `.github/workflows/appwrite-sync.yml` | `push` to `main` (`appwrite.config.json`, workflow file), `workflow_dispatch` | Installs `appwrite-cli`, authenticates via secret API key, runs `appwrite push tables --all --force`. Timeout: 5m. | Secret: `APPWRITE_API_KEY`; Vars: `VITE_APPWRITE_*` |
| **Set Appwrite Table Permissions** | `.github/workflows/set-permissions.yml` | `push` to `main` (`scripts/set-permissions.mjs`, workflow file), `workflow_dispatch` | Enforces repo-managed table permission matrix (`read(any)` catalog vs `rowSecurity: true` user tables). Exits non-zero if any update fails. Timeout: 5m. | Secret: `APPWRITE_API_KEY`; Vars: `VITE_APPWRITE_*` |
| **QA Smoke Test (Appwrite E2E)** | `.github/workflows/qa-smoke-test.yml` | `workflow_dispatch` (optional masked `temp_password` input) | Masks optional input via `::add-mask::`; defaults to ephemeral per-run CSPRNG password. Runs `scripts/qa-smoke-test.mjs` and writes Markdown report to `$GITHUB_STEP_SUMMARY`. Timeout: 5m. | Secret: `APPWRITE_API_KEY`; Vars: `VITE_APPWRITE_*` |

---

## 4. Security Architecture

### Implemented Controls (Verified in Code)
- **Strict Response Headers (`web/src/worker.ts`):** Every Worker response sets:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: geolocation=(self), camera=(), microphone=()`
- **API Payload Caps & Rate Limiting (`web/src/worker.ts`):**
  - `POST /api/chat`: enforces `MAX_BODY_BYTES = 8192`, `MAX_QUERY_LEN = 260`, caps `contextItems` to 12 entries (truncated title/meta strings), `Cache-Control: no-store`.
  - Per-IP in-memory sliding counter (`RATE_LIMIT_MAX_REQUESTS = 20` per `60_000ms`, map pruned past `2000` entries), keyed by `CF-Connecting-IP` / `X-Forwarded-For`, separately namespaced for `events:${clientIp}`.
- **Database Access Separation & Row-Level Security (`appwrite.config.json`, `scripts/set-permissions.mjs`):**
  - **Public read-only catalog (`rowSecurity: false`, `read("any")`):** `entertainment_items`, `promotions`, `news_feed`.
  - **Owner-scoped private (`rowSecurity: true`, `create("users")`):** `watchlists`, `profiles` (no anonymous read).
  - **Community / social (`rowSecurity: true`, `read("any")`, `create("users")`):** `local_events`, `event_members`, `event_messages`, `posts` (creator/owner-only edit/delete).
- **Secrets Management:** Zero admin API keys or signing keystores in client bundles or committed config. `APPWRITE_API_KEY`, `OMDB_API_KEY`, `YOUTUBE_API_KEY`, `CLOUDFLARE_API_TOKEN`, and Android signing credentials exist solely in GitHub Actions secrets. `build-android.yml` decodes the keystore to `$RUNNER_TEMP` and deletes it with `if: always()`.
- **Offline / Private Data Protection (`web/public/sw.js`):** Service worker explicitly bypasses caching for `/account`, `/sessions`, `/watchlists`, `/favorites`, `/favourites`, range requests, `.pmtiles`, and non-GET requests. Web `localStorage` is restricted to public/non-sensitive preferences, guest lists, and cached catalog data.
- **URL & Input Sanitization (`web/src/worker.ts`):** `cleanHttpsUrl` upgrades `http://` to `https://`, validates `URL.protocol === "https:"`, and strips tracking parameters (`utm_*`, `fbclid`, `gclid`). `decodeEntities` strips HTML tags from scraped JSON-LD fields.
- **Least-Privilege Workflow Permissions:** All workflows default to `contents: read` except `deploy-web.yml` (`deployments: write`) and `build-android.yml` (`contents: write` for GitHub Releases).

- **Android Binary Hardening & Encrypted Session Storage (`build.gradle.kts`, `proguard-rules.pro`, `AuthProvider.kt`):** Release builds enable `isMinifyEnabled = true` and `isShrinkResources = true` with explicit keep rules and stack-trace line numbers. Appwrite `session_secret` tokens are encrypted at rest via zero-dependency **Android Keystore AES-256-GCM** (`SessionCipher`, `enc:v1:<iv>:<ciphertext>`) with automatic legacy plaintext migration and safe fallback on restricted emulators.
- **Verified HTTPS App Links (`AndroidManifest.xml`, `web/public/.well-known/assetlinks.json`):** Declares `android:autoVerify="true"` for `https://spotin.spotinmyapps.workers.dev` (awaiting release certificate SHA-256 fingerprint).
- **Automated PR & `main` CI Gate + Dependency Hygiene (`.github/workflows/ci.yml`, `.github/dependabot.yml`):** Enforces unit tests, script syntax checks, TypeScript typechecking, Vite build, and JSON config validation on every PR and push; weekly Dependabot PRs across all ecosystems.

### Planned / Not Yet Implemented (Keep Clearly Separated)
- **Distributed Rate Limiting:** Current rate limit store in `web/src/worker.ts` is an in-memory `Map` per Worker isolate (resets on cold start / varies across edge PoPs). Planned upgrade: Cloudflare Rate Limiting rules or KV/Durable Object counter.
- **Android Automated Unit/UI Tests (`JUnit` / Compose):** JVM and instrumented Android tests are not yet implemented.
- **Release App Links Fingerprint & Custom Domain:** Replace `REPLACE_WITH_RELEASE_CERT_SHA256` in `assetlinks.json` once release keystore signing is enabled.
- **Strict HSTS / Subresource Integrity & Dynamic `ALLOWED_ORIGIN` Validation:** Worker relies on Cloudflare platform defaults for HSTS; CSP uses `connect-src 'self' https:` and `img-src 'self' data: https:` to accommodate varied external media APIs.

---

## 5. Testing & Reliability Evidence

| Area | What Actually Exists | Source / How Verified |
| --- | --- | --- |
| **Zero-Dependency Unit Test Suite** | **12 passing tests across 5 suites** (`node:test` + `node:assert/strict`, zero `node_modules` required) covering HTTPS URL hygiene, tracking-param stripping, closed/cancelled event filtering, 10-day event window checks, title normalization, regional language inference, and `RETENTION_LIMITS` single-source alignment. | `scripts/tests/spotin-core.test.mjs` (`npm test --prefix scripts` -> `pass 12, fail 0`) |
| **Static Type, Syntax & Build Verification** | `node --check` on sync scripts, `tsc --noEmit`, `vite build`, and JSON config validation enforced in `ci.yml` and `deploy-web.yml`. | `.github/workflows/ci.yml`, `.github/workflows/deploy-web.yml` |
| **End-to-End Smoke Test** | `scripts/qa-smoke-test.mjs` (triggered via `qa-smoke-test.yml`): ensures 2 QA accounts with ephemeral CSPRNG password, tests unauthenticated guest reads across 4 catalog tables, creates a `[QA-TEST]` event with owner-only edit/delete permissions, verifies immediate guest visibility, deletes the test row in `finally`, and writes a Markdown report to `$GITHUB_STEP_SUMMARY`. | `scripts/qa-smoke-test.mjs` |
| **Network Retry & Backoff** | `fetchWithRetry` in `scripts/sync-feeds.mjs`: `AbortSignal.timeout(12000)`, up to 2 retries (`retries = 2`), honors HTTP `429` `Retry-After` capped at 15s (or linear fallback `2500ms * (attempt + 1)`). | `scripts/sync-feeds.mjs` |
| **Feed Health & Automated Retention** | Per-feed **Feed Health** table (`OK`/`SKIP`/`WARN`, item count) written to `$GITHUB_STEP_SUMMARY`; optional `ALERT_WEBHOOK_URL` webhook on failure. `RETENTION_LIMITS` (shared from `scripts/lib/validators.mjs`) deletes completed events (`>2h` past end/start), cancelled/closed/sold-out events, and synced events `>10d` ahead; cascades deletes to `event_members` & `event_messages`; caps `local_events` at `180`, `entertainment_items` at `220`, `news_feed` at `120` rows (`<=14d` old). | `scripts/lib/validators.mjs`, `scripts/cleanup-db.mjs`, `.github/workflows/sync-feeds.yml` |
| **Offline & AI Fallback Behavior** | Web PWA caches app shell (`spotin-shell-v3`) and static/sports/font assets (`spotin-runtime-v3`). Both Web and Android fall back cleanly to `LocalSpotinAssistantAdapter` if `/api/chat` times out (`9s` Android OkHttp call timeout), hits `429`, or returns `{ fallback: true }`. | `web/public/sw.js`, `web/src/lib/ai/SpotinAssistantAdapter.ts`, `android/.../SpotinAssistantAdapter.kt` |
| **Observability / Monitoring** | Console logging + GitHub Actions `$GITHUB_STEP_SUMMARY` tables for sync counts, Feed Health, DB hygiene, QA smoke checks, and APK SHA-256 + optional `ALERT_WEBHOOK_URL` failure alerts. No external APM/Sentry wired (`ENABLE_ANALYTICS` defaults to `false`). | `scripts/*.mjs`, `build-android.yml`, `sync-feeds.yml`, `android/app/build.gradle.kts:87` |

---

## 6. Deployment & Infrastructure

- **Web & Edge API:** Deployed to **Cloudflare Workers** (`web/wrangler.jsonc`, name: `spotin`) serving `./dist` as Static Assets with SPA fallback (`not_found_handling: "single-page-application"`) and Worker-first routing on `["/api/*"]`.
- **Database & Auth:** **Appwrite Cloud** (`https://sgp.cloud.appwrite.io/v1`, Singapore region), database `spotin_db` (`6b2560ea0007d621f443`). Schema and permissions are managed as code via `appwrite.config.json` + `scripts/set-permissions.mjs`.
- **AI Inference:** **Cloudflare Workers AI** binding (`env.AI`) running `@cf/meta/llama-3.1-8b-instruct` with zero external LLM API keys.
- **Android Distribution:** Built on GitHub-hosted `ubuntu-latest` runners via `build-android.yml` and published to **GitHub Releases** as `spotin.apk` alongside `spotin.apk.sha256`.
- **Cost Control Strategy:** Runs entirely on free/low-cost tiers — Cloudflare Workers + Workers AI daily neuron allowance, GitHub Actions off-peak cron (`:17`), Appwrite free-tier DB protected by automated row caps and cascading deletes (`cleanup-db.mjs`), and client-side public ESPN scoreboard fetches.

---

## 7. Why I Built It This Way (Engineering Decisions)

1. **Scheduled Ingestion (`:17 */2 * * *`) Over On-Request Scraping:** Pulling TVmaze, AniList, Jikan, Kitsu, RSS feeds, and event pages in GitHub Actions every 2 hours shields users from slow/rate-limited third-party APIs, keeps page loads fast, and isolates `APPWRITE_API_KEY` + `OMDB_API_KEY` inside CI secrets. Off-peak minute `:17` avoids top-of-hour runner queue spikes.
2. **Row-Cap & Cascade Hygiene Script (`cleanup-db.mjs`):** Rather than letting an event/news aggregator bloat database storage on a free tier, every sync run enforces strict retention windows (2h grace after event end, 10d ahead) and caps row counts while cascading deletes to orphaned `event_members` and `event_messages`.
3. **Edge-First Cloudflare Worker Combining Static Assets + `/api/*`:** Co-locating the SPA bundle, security headers, Workers AI proxy, and `/api/events` aggregator in a single Worker eliminates separate backend hosting, avoids CORS complexity in production, and ensures CSP/framing headers apply uniformly to every HTML and JSON response.
4. **Remote AI With Zero-Downtime Local Fallback:** Wrapping `@cf/meta/llama-3.1-8b-instruct` behind `LocalSpotinAssistantAdapter` guarantees SpotinBot always returns useful grounded catalog cards even when offline, rate-limited, or during local development without AI credentials.
5. **Repo-Managed Table Permissions (`set-permissions.mjs`) & Separate Public/User Tables:** Separating `read("any")` catalog tables (`rowSecurity: false`) from user-owned/community tables (`rowSecurity: true`) avoids accidental data exposure while letting signed-in users publish local events immediately without manual admin approval gates.
6. **PWA Service Worker With Explicit Auth Bypass:** Caching the shell and public sports responses enables offline resilience while explicitly excluding `/account`, `/sessions`, `/watchlists`, and `/favorites` prevents private session data from ever leaking into shared browser caches.
7. **Zero-Key Native Android Distribution:** Passing only public Appwrite endpoint/project/DB values into Gradle `BuildConfig` (with signing keystores injected only from CI secrets and wiped with `if: always()`) lets the same repo publish reproducible, checksum-verified APK releases without exposing secrets.

---

## 8. Missing Evidence Requiring Owner Input

Before finalizing your portfolio page, supply these items (or keep them labeled as pending):
1. **GitHub Actions Execution Links / Screenshots:** Direct links or screenshots of recent runs for `deploy-web.yml`, `sync-feeds.yml` (including the generated DB Hygiene Summary table), `build-android.yml` (showing SHA-256 summary), and `qa-smoke-test.yml`.
2. **Real App Screenshots (Web & Android):** Dark-mode Home, Nearby Map, Sports Live, and Android floating dock / Splash screen captures.
3. **Custom Domain / DNS / TLS Details:** Confirm whether `spotin.spotinmyapps.workers.dev` is the final public URL or if a custom domain is attached.
4. **Android Release Signing Status:** Confirm whether GitHub release keystore secrets are currently configured (`Signed Release` vs `Debug Preview`).
5. **Vochr Repository Evidence:** `Vochr` is not in this workspace — run the portfolio prompt from a workspace that has access to both `sai-portfolio` and `Vochr` so Vochr's architecture, Supabase RLS policies, RAG pipeline, and workflows are verified from real source code too.
