# Spotin — Phase 2 Upgrades & Phase 3 Roadmap

This document tracks the **zero-cost (free-tier) Phase 2 upgrades** implemented across Web, Native Android, Appwrite schema, sync scripts, and GitHub Actions — plus the short list of manual steps to activate optional hooks and potential Phase 3 ideas.

---

## 1. Completed in Phase 2 (100% Free-Tier)

### Schema & Ingestion Reliability
- **Native `language` & `platform` Schema (`appwrite.config.json`):** Added optional `language` (`varchar(32)`) and `platform` (`varchar(128)`) columns plus the `idx_entertainment_language` key index to `entertainment_items`.
- **Safe Unknown-Attribute Fallback & Language Enrichment (`scripts/sync-feeds.mjs`):** Synced TVmaze, AniList, Jikan, Kitsu, and iTunes IN records populate `language` and `platform` when available; `upsertRowSafe` strips any column not yet pushed to Appwrite so scheduled runs never fail before `appwrite-sync.yml` completes.
- **Feed Health Summary Table (`scripts/sync-feeds.mjs`):** Tracks per-source status (`OK`, `SKIP`, `WARN`), item count, and short diagnostic note, emitting a compact **Feed Health** Markdown table to `$GITHUB_STEP_SUMMARY`.
- **Single Source of Truth Validators (`scripts/lib/validators.mjs`):** Extracted pure helpers (`toSafeHttpsUrl`, `stripTrackingParams`, `isClosedOrCancelledEvent`, `isWithinEventWindow`, `normalizeTitleKey`, `inferLanguageFromText`, `RETENTION_LIMITS`) shared by `scripts/sync-feeds.mjs` and `scripts/cleanup-db.mjs`.

### Testing, CI/CD & Hygiene
- **Zero-Dependency Unit Tests (`scripts/tests/spotin-core.test.mjs`, `scripts/package.json`):** Added `npm test` using Node's built-in `node:test` + `node:assert/strict` (no extra packages required) — **12 passing tests across 5 suites** verifying URL sanitization, tracking-param stripping, closed/cancelled event filtering, active 10-day event window checks, title normalization, regional language inference, and `RETENTION_LIMITS` alignment.
- **PR & `main` CI Gate (`.github/workflows/ci.yml`):** Runs `npm test` (zero-dependency unit tests), `tsc --noEmit`, `vite build`, JSON config validation (`appwrite.config.json`, `web/public/.well-known/assetlinks.json`), `node --check` on sync scripts, and confirms `web/public/_redirects` remains absent.
- **No Automated Dependabot PR Noise:** Removed `.github/dependabot.yml` so GitHub does not open unsolicited dependency branches or PRs automatically; update dependencies deliberately when needed.
- **Optional Failure Alert Webhook (`.github/workflows/sync-feeds.yml`):** On sync failure, posts a concise alert containing the Actions run URL to `secrets.ALERT_WEBHOOK_URL` (gracefully skipped if unset).
- **Removed Duplicate Standalone Worker:** Deleted unused `workers/chat/` (`index.ts` and `wrangler.toml`) because production routes `/api/chat` directly through `web/src/worker.ts`.

### Native Android Hardening & Deep Links
- **R8 Code & Resource Shrinking (`android/app/build.gradle.kts`, `android/app/proguard-rules.pro`):** Enabled `isMinifyEnabled = true` and `isShrinkResources = true` for `release` builds with keep rules for app models, config, `org.json`, OkHttp, Coil, Compose runtime metadata, and crash line numbers.
- **Encrypted Session Storage (`android/.../data/AuthProvider.kt`):** Added zero-dependency `SessionCipher` using **Android Keystore AES-256-GCM** (`enc:v1:<iv>:<ciphertext>`) to encrypt `session_secret` at rest, automatically migrating legacy plaintext secrets and falling back safely if a device/emulator Keystore is unavailable.
- **Android App Links (`android/app/src/main/AndroidManifest.xml`, `web/public/.well-known/assetlinks.json`):** Added `android:autoVerify="true"` HTTPS App Links `<intent-filter>` for `https://spotin.spotinmyapps.workers.dev` and published the Digital Asset Links JSON file template.

### Zero-Cost Web Features
- **Offline `.ics` Calendar Export (`web/src/lib/ics.ts`, `web/src/components/DetailModal.tsx`):** Added an RFC 5545 escaped `.ics` download helper and **"Add to Calendar (.ics)"** button beside Google Calendar for events, dated entertainment items, and sports fixtures (works with Apple Calendar, Outlook, and mobile calendars).
- **Richer Grounded AI Prompt (`web/src/worker.ts`):** Enhanced `POST /api/chat` system instructions to prioritize exact catalog matches by city, language, mood, and category while retaining strict grounding, the 12-item context cap, 8KB payload limit, and per-IP rate limiting.

---

## 2. Manual Follow-Up Steps (One-Time Setup)

1. **Push `main` to Sync Schema & Run CI:** Pushing these changes triggers `.github/workflows/ci.yml` and `.github/workflows/appwrite-sync.yml` (pushing `language`, `platform`, and `idx_entertainment_language` to `spotin_db`).
2. **Optional — Configure Sync Failure Alerts:** Add a Discord or compatible webhook URL as repository secret **`ALERT_WEBHOOK_URL`** in *GitHub → Settings → Secrets and variables → Actions*. Until set, the step skips cleanly with exit code `0`.
3. **Verify Android App Links Fingerprint:** Replace `REPLACE_WITH_RELEASE_CERT_SHA256` inside `web/public/.well-known/assetlinks.json` with your release keystore's SHA-256 fingerprint (`keytool -list -v -keystore <your-keystore>`) once release signing is enabled.

---

## 3. Optional Phase 3 Ideas (Future / Paid or Higher Effort)

| Idea | Effort | Cost Tier | Notes |
| --- | --- | --- | --- |
| **Push Notifications (Web Push + FCM)** | Medium | Free quota (Firebase / VAPID) | Reminders for saved releases, live India cricket tosses, and approved Event Chat messages. |
| **Distributed Rate Limiting** | Low | Free/Low (Cloudflare KV / Rules) | Replace per-isolate in-memory `Map` in `web/src/worker.ts` with edge WAF rules or KV counters. |
| **Semantic Catalog Search (Vectorize)** | Medium | Free allowance / Paid at scale | Pre-embed titles/synopses for natural-language mood & plot search beyond keyword ranking. |
| **Group Polls & RSVP Check-In QR Scan** | Medium | Free (Appwrite table) | Let event hosts run quick time/venue polls and scan attendee QR passes with device camera. |
| **Custom Domain + Strict HSTS & WAF** | Low | Domain registrar cost | Attach a branded domain on Cloudflare with custom bot/rate-limit rules. |
| **Android Instrumented / Unit Tests (`JUnit`)** | Medium | Free | Add JVM unit tests for `Formatting.kt`, `SpotinAssistantAdapter.kt`, and `AuthProvider` state handling. |
| **External Crash/Uptime Monitoring** | Low | Free tier (Sentry / Better Stack) | Track Worker 5xx rate, sync freshness SLA, and Android ANR/crash reports. |
