# Spotin — Handover & White-Label Ownership Guide

**Brand:** Spotin — *Discover. Rate. Gather.*  
**Copyright:** © 2026 Spotin. All rights reserved.  
**Live Web URL:** `https://spotin.spotinmyapps.workers.dev`

This document is the single checklist to **rebrand**, **swap infrastructure**, or **transfer full ownership** of Spotin (Web, Cloudflare Worker, Android app, and automated feed sync). For the full product audit, India market opportunity, monetization model, and business strategy, see [`SPOTIN_PRODUCT_AND_BUSINESS_BLUEPRINT.md`](./SPOTIN_PRODUCT_AND_BUSINESS_BLUEPRINT.md).

---

## 1. Exact Files to Edit to Swap Any Service

| Layer | Web File | Android File | Default (Free Tier) | How to Swap |
| --- | --- | --- | --- | --- |
| **Branding & Flags** | `web/src/config/appConfig.ts` | `android/app/src/main/java/com/spotin/app/config/AppConfig.kt` | Spotin / `Discover. Rate. Gather.` | Override `VITE_*` (Web) or `SPOTIN_*` Gradle/env props (Android). |
| **Database / CRUD** | `web/src/lib/data/SpotinDataAdapter.ts` (`DataProvider`, `createDataProvider()`) | `android/.../data/SpotinRepository.kt` (`SpotinDataProvider`) | Appwrite public client | Set `VITE_DATA_PROVIDER` and return your Supabase / Firebase / DynamoDB / REST implementation inside `createDataProvider()`. |
| **Authentication & Roles** | `web/src/lib/auth/AuthProvider.ts` (`IAuthProvider`, `createAuthProvider()`) | `android/.../data/AuthProvider.kt` (`AuthProvider`) | Appwrite Auth (`user`, `organizer`, `admin`) | Set `VITE_AUTH_PROVIDER` and return your auth adapter inside `createAuthProvider()`. |
| **SpotinBot Assistant** | `web/src/lib/ai/SpotinAssistantAdapter.ts` + `web/src/components/SpotinBotIcon.tsx` + `web/src/worker.ts` | `android/.../data/SpotinAssistantAdapter.kt` + `android/.../ui/components/SpotinBotBadge.kt` | Cloudflare Workers AI (`/api/chat`, `@cf/meta/llama-3.1-8b-instruct`) + local matcher | Set `VITE_AI_PROVIDER` (`workers-ai` \| `openai-compatible` \| `local-only`) and optional `VITE_AI_ENDPOINT`. |
| **Maps & Borders** | `web/src/components/EventMap.tsx` | `android/.../data/Formatting.kt` (`geo:` / Google Maps intent) | Leaflet + OpenStreetMap + bundled India boundary corrector | Set `VITE_MAP_PROVIDER` and update the tile layer inside `EventMap.tsx`. |
| **Analytics** | `web/src/lib/analytics/AnalyticsProvider.ts` | `android/.../data/AnalyticsProvider.kt` | Disabled (`NoopAnalyticsProvider`) | Set `VITE_ENABLE_ANALYTICS=true` and plug in PostHog, Plausible, or GA4 in `createAnalyticsProvider()`. |
| **Feed Sync, Real Events & DB Cleanup** | `scripts/fetch-real-events.mjs` + `scripts/sync-feeds.mjs` + `scripts/cleanup-db.mjs` + `.github/workflows/sync-feeds.yml` | Consumes shared DB + `/api/events`, Techsnap & Luma | Every 2h around the clock (`cron: "17 */2 * * *"`, `:47 IST`, `timeout-minutes: 10`, `Promise.allSettled`) + **iTunes IN** structured movies + IST premiere dates + **today → next 10 days** window, removes completed (>2h past), sold-out, cancelled & booking-closed rows immediately (w/ cascade), caps `local_events` (180), `entertainment_items` (220), `news_feed` (120 / 14d) | Update target DB writer in `scripts/sync-feeds.mjs` & `scripts/cleanup-db.mjs` if moving off Appwrite. |
| **FAQs & Review / Feedback** | `web/src/lib/faqAndFeedback.ts`, `web/src/pages/FaqPage.tsx`, `web/src/pages/FeedbackPage.tsx` (footer bar, footer links & `=` menu) | `SpotinMenuSheet.kt` (top-right `=` button), `FaqScreen.kt`, `FeedbackScreen.kt`, `ProfileScreen.kt` | Device-local history + Share / Copy / Email export (`VITE_SUPPORT_EMAIL` optional) | Wire `saveFeedbackEntry` / `submitFeedback` to your ticketing endpoint or email API if central inbox storage is desired. |

---

## 2. Environment Variables & Secrets Checklist

Copy `web/.env.example` to `web/.env.local` for local web development. Never commit real credentials.

### Public Client Variables (Web — Cloudflare / GitHub Variables)
- `VITE_APP_NAME`, `VITE_APP_TAGLINE`, `VITE_COMPANY_LEGAL_NAME`, `VITE_PUBLIC_APP_URL`
- `VITE_SUPPORT_EMAIL`, `VITE_PRIVACY_URL`, `VITE_TERMS_URL`
- `VITE_DATA_PROVIDER`, `VITE_AUTH_PROVIDER`, `VITE_AI_PROVIDER`, `VITE_MAP_PROVIDER`
- `VITE_ENABLE_AI_CHAT`, `VITE_ENABLE_PRIVATE_EVENTS`, `VITE_ENABLE_PROMOTED_BADGES`, `VITE_ENABLE_ANALYTICS`
- `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `VITE_APPWRITE_DATABASE_ID`
- `VITE_AI_ENDPOINT` *(optional override; empty uses same-origin `/api/chat` in prod)*
- `VITE_APK_DOWNLOAD_URL`

### Android Public BuildConfig Properties (`local.properties` or CI env)
- `SPOTIN_APP_NAME`, `SPOTIN_APP_TAGLINE`, `SPOTIN_COMPANY_LEGAL_NAME`, `SPOTIN_PUBLIC_APP_URL`
- `SPOTIN_SUPPORT_EMAIL`, `SPOTIN_PRIVACY_URL`, `SPOTIN_TERMS_URL`
- `SPOTIN_DATA_PROVIDER`, `SPOTIN_AUTH_PROVIDER`, `SPOTIN_AI_PROVIDER`, `SPOTIN_MAP_PROVIDER`, `SPOTIN_AI_ENDPOINT`
- `SPOTIN_ENABLE_AI_CHAT`, `SPOTIN_ENABLE_PRIVATE_EVENTS`, `SPOTIN_ENABLE_PROMOTED_BADGES`, `SPOTIN_ENABLE_ANALYTICS`
- `SPOTIN_BACKEND_ENDPOINT`, `SPOTIN_BACKEND_PROJECT_ID`, `SPOTIN_BACKEND_DATABASE_ID`

### Server-Only GitHub Actions Secrets (NEVER expose with `VITE_`)
- `APPWRITE_API_KEY` — Used only by `.github/workflows/sync-feeds.yml`.
- `CLOUDFLARE_API_TOKEN` — Used to deploy the Cloudflare Worker.
- `OMDB_API_KEY` *(optional)* — Enriches movie ratings/runtime in `sync-feeds.mjs`.
- `YOUTUBE_API_KEY` *(optional)* — Reserved optional key for trailer/schedule enrichment.
- `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` *(optional)* — Signed Android release APK build.

---

## 3. Clean Ownership Transfer Steps

1. **GitHub Repository:** Transfer repository ownership in **Settings → General → Danger Zone → Transfer**, then rotate all repository secrets (`APPWRITE_API_KEY`, `CLOUDFLARE_API_TOKEN`, optional `OMDB_API_KEY` / `YOUTUBE_API_KEY`).
2. **Cloudflare Worker & AI Binding:** Deploy `web/wrangler.jsonc` (`npx wrangler deploy --config web/wrangler.jsonc` — matching `.github/workflows/deploy-web.yml`) into the buyer's Cloudflare account (includes `AI` binding, `ASSETS` binding, `not_found_handling: "single-page-application"`, Worker `/index.html` status-`200` fallback for nested routes, `run_worker_first: ["/api/*"]`, security headers, and `/api/chat` rate limiting). Do **not** create `web/public/_redirects`.
3. **Custom Domain & DNS:** Attach the buyer's domain inside Cloudflare Workers **Settings → Domains & Routes**, then update `VITE_PUBLIC_APP_URL`, `SPOTIN_PUBLIC_APP_URL`, and `web/index.html` canonical URL if changed.
4. **Database, Permissions & Auth:** Transfer the backend project (or swap to the buyer's DB/Auth in `SpotinDataAdapter.ts` / `AuthProvider.ts`), run **Actions → Set Appwrite Table Permissions** (`workflow_dispatch`, `scripts/set-permissions.mjs`) to enforce `local_events`, `event_members`, and `event_messages` (`read(any)` + `create(users)` + `rowSecurity: true`), and run a fresh manual **Sync Feeds** (`workflow_dispatch`) run to verify IST summary counts and the **DB Hygiene Summary** table.
5. **Android Signing Keystore:** Securely hand over the `.jks` keystore file + passwords via an encrypted channel (never commit to Git), update GitHub secrets, and trigger **Build & Release Android APK** to publish a signed release. Update `sha256Checksum` in `web/src/config/appConfig.ts`.
6. **Legal & Support Contact:** Update `VITE_COMPANY_LEGAL_NAME`, `VITE_SUPPORT_EMAIL`, `VITE_PRIVACY_URL`, and `VITE_TERMS_URL` so legal notices reflect the new operator.
