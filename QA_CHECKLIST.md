# Spotin — QA, Bug-Fix & End-to-End Verification Checklist

**Live URL:** `https://spotin.spotinmyapps.workers.dev`  
**Backend:** Appwrite TablesDB (`6b2560ea0007d621f443`)  
**Policy Confirmed:** **No admin approval gate.** Signed-in users publish **Public** events immediately (visible to everyone on Web & Android). Only the creator (`created_by` / row permissions) can edit or delete their own event. **Private / Invite-Only** events remain hidden from public feeds, maps, and search.

---

## 1. Feature Status Table

| Feature / Flow | Web (`web/`) | Android (`android/`) | Status | Notes |
| --- | --- | --- | --- | --- |
| **Appwrite Permissions Script & Workflow** | `scripts/set-permissions.mjs` | Shared backend | **Fixed** | Added `workflow_dispatch`-only `.github/workflows/set-permissions.yml` enforcing `local_events`, `event_members`, and `event_messages` (`read(any)` + `create(users)` + `rowSecurity: true`). |
| **Join Modes (`direct` / `approval`) & Per-Event Group Chat** | `eventSocialService.ts`, `EventChatPanel.tsx`, `DetailModal.tsx`, `SubmitDiscoveryModal.tsx`, `MyEventsPage.tsx` | `SpotinComponents.kt`, `SubmitEventSheet.kt`, `ProfileScreen.kt`, `SpotinApp.kt` | **Added** | Direct Join adds signed-in users immediately; Approval Join routes pending requests to **My Events → Hosted by Me** with one-tap **Approve / Decline**; text-only **Event Chat** (500-char max, rate-limited, owner/host delete) unlocked for host & approved members. |
| **Clickable Source Attribution & Watch Party Bridge** | `sourceLinks.ts`, `DetailModal.tsx`, `Sports.tsx` | `Formatting.kt`, `SpotinComponents.kt`, `SubmitEventSheet.kt` | **Added** | Every item shows HTTPS-sanitized clickable **Source** buttons (`View on AniList ↗`, `Open Article ↗`, `Venue Map ↗`, `Official Site ↗`, `"Community Hosted on Spotin"`) plus **Plan a Watch Party** pre-fill on movies, series, anime, and sports. |
| **Real Nearby India Events (Web ↔ Android Parity)** | `scripts/fetch-real-events.mjs`, `worker.ts` (`/api/events`), `liveEventsService.ts`, `ExploreNearbyPage.tsx` | `SpotinRepository.kt` (`/api/events` + Techsnap + Luma), `NearbyScreen.kt`, `Formatting.kt` | **Added** | Real upcoming India events from **AllEvents.in**, **Luma**, **Techsnap**, **openCT**, and **Communitie** with clickable **`Open on <Host> ↗`** credit links (`Instagram` link label also supported for user-submitted events), auto city sync with `activeLocation`, GPS-gated radius filter, and strict **today → next 10 days** window excluding completed, sold-out, cancelled, and booking-closed events (`10-min` Web cache). |
| **FAQs & Submit Review / Feedback** | `faqAndFeedback.ts`, `FaqPage.tsx`, `FeedbackPage.tsx`, `TopNav.tsx`, `App.tsx` footer bar | `SpotinMenuSheet.kt` (top-right `=` button), `FaqScreen.kt`, `FeedbackScreen.kt`, `ProfileScreen.kt` | **Added** | Searchable accordion FAQs (bottom bar + footer + `=` menu on Web; persistent top-right `=` button & Profile on Android) and 1–5 star Review & Feedback with category chips, optional local app/Instagram link nomination, saved history, and Share/Copy/Email export. |
| **DB Auto-Cleanup & 2-Hour Sync (`17 */2 * * *`)** | `scripts/cleanup-db.mjs`, `scripts/sync-feeds.mjs`, `.github/workflows/sync-feeds.yml` | Shared backend | **Fixed** | Single-source `cleanup-db.mjs` removes completed `local_events` **>2h** past `end_date || start_date`, immediately deletes booking-closed/sold-out/cancelled rows & synced events >10 days out (cascades `event_members` & `event_messages`), caps `local_events` (180), `entertainment_items` (220), and `news_feed` (120 / 14d), logs **DB Hygiene Summary** to `$GITHUB_STEP_SUMMARY`, and runs `cron: "17 */2 * * *"` (`Promise.allSettled`, exits non-zero if 0 synced & >0 failed). |
| **Unified Android Header & Cold-Start SWR Cache** | N/A | `SpotinApp.kt`, `HomeScreen.kt`, `SpotinRepository.kt`, `NearbyScreen.kt` | **Fixed** | Removed duplicate `SpotinTopWordmark` row from `HomeScreen`, moved **Calendar** & **Refresh** into the single persistent top bar beside `=`, added `SharedPreferences` stale-while-revalidate caching, OkHttp `10s/15s` timeouts + transient retry, and inline `"Couldn't reach server — Tap to retry"` banners. |
| **My Events (`Hosted by Me` & `RSVP'd`)** | `MyEventsPage.tsx`, `TopNav.tsx` (`=`), `App.tsx` | `ProfileScreen.kt`, `SpotinApp.kt` | **Fixed** | Added **My Events** inside the Two-Line Menu (`=`) on Web and Profile on Android with Guest sign-in prompt, **Hosted by Me** (Edit/Delete/Share Invite + **Pending Join Requests**), and **RSVP'd (`Going`/`Interested`)** tabs. |
| **Review Queue Hidden from Public Navigation** | `TopNav.tsx`, `App.tsx` footer, `HomePage.tsx` | Not shown | **Fixed** | Removed **Review Queue** from public menus/links since events publish immediately; `/review` route and `ReviewQueuePage.tsx` remain intact in code. |
| **Immediate Public Event Publishing (No Approval Hold)** | `spotinService.ts`, `App.tsx`, `SubmitDiscoveryModal.tsx` | `SubmitEventSheet.kt` | **Fixed** | Removed `"Pending Review"` hold, added owner-only row permissions (`read(any)`, `update(user)`, `delete(user)`), logged `[SpotinCreateEvent]` errors, and replaced silent fallback with clear inline errors. |
| **Automated Appwrite E2E Smoke Test** | `scripts/qa-smoke-test.mjs` | Shared backend | **Added** | Manual-only `.github/workflows/qa-smoke-test.yml` (`workflow_dispatch`) creates/reuses masked QA accounts, tests guest reads & `[QA-TEST]` event create/read/cleanup, and writes a **PASS / FAIL table** to `$GITHUB_STEP_SUMMARY`. |
| **Cross-Platform Public Event & Chat Sync (Android ↔ Appwrite)** | Appwrite `local_events`, `event_members`, `event_messages` | `AuthProvider.kt`, `SpotinRepository.kt`, `ProfileScreen.kt`, `SubmitEventSheet.kt`, `SpotinApp.kt` | **Fixed** | Native `AppwriteRestAuthProvider` email Sign In / Create Account / Sign Out (`X-Appwrite-Session`, `allowBackup="false"`, zero secrets). Signed-in Android users create/update/delete `local_events`, join/request (`event_members`), approve/decline in **My Events**, and chat/delete (`event_messages`) live against Appwrite TablesDB with inline errors (never silent local drop on remote failure). |
| **Creator-Only Edit/Delete Permissions** | `spotinService.ts` (`updatePublicEventRow`, `deletePublicEventRow`) | `SpotinRepository.kt`, `ProfileScreen.kt` | **Fixed** | Appwrite row permissions (`read(any)`, `update(user)`, `delete(user)`) enforced across both Web & Android once `Set Appwrite Table Permissions` workflow is run. |
| **Private / Invite-Only Events** | `SpotinDataAdapter.ts`, `App.tsx` | `SpotinRepository.kt` | **Working** | Hidden from public feeds, maps, and search; accessible only via invite code / `/?invite=<code>`. |
| **Android Image Loading (Coil + URLs)** | N/A | `SpotinApplication.kt`, `Formatting.kt`, `SpotinComponents.kt`, `HomeScreen.kt` | **Fixed** | Registered custom Coil `ImageLoader` with browser-like `User-Agent`, timeouts, `/images/` prefixing with `PUBLIC_APP_URL`, `http://` → `https://` upgrade, `SpotinImage` error logging, and Dark Violet placeholder icon. |
| **Missing Movies & Catalog Counts** | `spotinService.ts` | `SpotinRepository.kt` | **Fixed** | Raised Android Appwrite query limit from `40` → `100` with table-specific ordering (`orderDesc("$createdAt")` for entertainment, `orderDesc("published_at")` for news, `orderAsc("start_date")` for events) and added dev/debug `[SpotinCatalog]` counts. |
| **Parallel Streaming Live Search (Regional + Global)** | `liveMediaSearch.ts`, `GlobalSearchModal.tsx`, `EntertainmentPage.tsx` | `SpotinRepository.kt`, `EntertainmentScreen.kt` | **Working** | All sources run in parallel (`iTunes IN`, `iTunes US`, `TVmaze`, `AniList`/`Jikan`, `Wikipedia`) with streaming results, `AbortController` cancellation, 30-min Web / 15-min Android TTL cache, and single clear `×` button. |
| **Guest Mode** | `AuthModal.tsx`, `ProfilePage.tsx` | `ProfileScreen.kt` | **Working** | Prominent `"Continue as Guest"` button, local bookmarking/ratings, `"Guest"` badge. |
| **Location Picker & Click-Only GPS** | `LocationPickerModal.tsx`, `geo.ts` | `LocationPickerSheet.kt`, `IndiaLocations.kt` | **Working** | Default India, grouped presets + free-text small towns, user-initiated Nominatim reverse-geocoding. |
| **Sports & Live Now (India-First Cricket)** | `sportsAdapter.ts`, `HomePage.tsx`, `Sports.tsx` | `SpotinRepository.kt`, `HomeScreen.kt`, `SportsScreen.kt` | **Working** | `?sport=cricket&region=in&lang=en`, India bilateral matches prioritized, focus/resume auto-refresh + manual/pull-to-refresh. |
| **SpotinBot AI Assistant** | `SpotinAssistant.tsx`, `SpotinBotIcon.tsx`, `worker.ts` | `SpotinBotBadge.kt`, `SpotinAssistantSheet.kt`, `RemoteSpotinAssistantAdapter` | **Working** | Compact animated `46px` / `46.dp` mascot orb wired to `POST /api/chat` (`@cf/meta/llama-3.1-8b-instruct`) on both Web & Android with seamless local fallback when offline, rate-limited, or unavailable. |
| **SPA Nested Route Reloads (`/entertainment`, `/sports`, `/nearby`, etc.)** | `web/wrangler.jsonc`, `web/src/worker.ts` | N/A | **Working** | Returns HTTP `200` `/index.html` on non-`/api/*` 404s; zero `web/public/_redirects`. |
| **Digital QR Event Pass & Share / Google Calendar** | `DigitalEventPassModal.tsx`, `url.ts` | `Formatting.kt` | **Working** | Local SVG QR pass for free events, deep-link share, and Google Calendar template URLs. |

---

## 2. Exact Root Causes Found & Fixed in This Pass

1. **Missing `local_events` create permission (`appwrite.config.json`):**
   - *Root cause:* `local_events` had `rowSecurity: false` and `$permissions: ["read(\"any\")"]` (no `create("users")`), causing Appwrite to reject signed-in user submissions.
   - *Fix:* Updated `appwrite.config.json`, added `scripts/set-permissions.mjs`, and created manual workflow `.github/workflows/set-permissions.yml`.
2. **Silent local fallback & `"Pending Review"` gate (`spotinService.ts`, `App.tsx`, `SubmitDiscoveryModal.tsx`, `SubmitEventSheet.kt`):**
   - *Root cause:* `spotinService.ts` swallowed `createRow` failures and saved locally, while `App.tsx` tagged new events as `pending_review` and routed them to `recordPendingSubmission`.
   - *Fix:* Added `createPublicEventOwnerPermissions(userId)` (`read(any)`, `update(user)`, `delete(user)`), removed the silent fallback for signed-in writes (showing the real error inline), added `updatePublicEventRow` / `deletePublicEventRow`, and changed submit/confirmation copy to **Publish Event Live** / **Event Published Live!** on Web & Android.
3. **Android images dropping or failing silently (`SpotinRepository.kt`, `Formatting.kt`, `SpotinComponents.kt`, `HomeScreen.kt`, `AndroidManifest.xml`):**
   - *Root cause:* `isSafeHttpsUrl()` rejected relative `/images/...` paths; no custom Coil `ImageLoader` sent a browser-like `User-Agent` header (causing Wikimedia/CDN 403s); failed loads showed blank boxes with no Logcat tag.
   - *Fix:* Added `SpotinApplication` (`ImageLoaderFactory` with browser `User-Agent`, timeouts, 48MB disk cache, HTTP error logging), `Formatting.resolveImageUrl()` (prefixing `/images/` with `AppConfig.PUBLIC_APP_URL` and upgrading `http://` → `https://`), `onError` logging under `SpotinImage`, and Dark Violet fallback icons.
4. **Missing movies on Android (`SpotinRepository.kt`):**
   - *Root cause:* `fetchPublicTableRows()` fetched only `limit=40` with zero ordering, dropping movies pushed beyond row 40.
   - *Fix:* Raised limit to `100` with table-specific ordering (`orderDesc("$createdAt")` on `entertainment_items`, `orderDesc("published_at")` on `news_feed`, `orderAsc("start_date")` on `local_events`) and added `[SpotinCatalog]` debug count logs on both Web & Android.

---

## 3. Manual Steps To Run Next

1. **Run `Set Appwrite Table Permissions` workflow FIRST:**
   - GitHub → **Actions** → **Set Appwrite Table Permissions** → **Run workflow** (on `main`).
   - Confirm summary prints `[UPDATED] local_events`, `entertainment_items`, `news_feed`, `promotions`, `watchlists` (missing optional tables like `posts`/`profiles` safely log `[SKIPPED]`).
2. **Verify `Sync Live Feeds to Appwrite` runs cleanly:**
   - Confirm `VITE_APPWRITE_ENDPOINT`, `VITE_APPWRITE_PROJECT_ID`, `VITE_APPWRITE_DATABASE_ID` variables and `APPWRITE_API_KEY` secret are set.
   - Scheduled runs fire every **2 hours around the clock** at off-peak minute `:17` (`cron: "17 */2 * * *"`, `:47 IST`) and append structured movie/anime/series counts, real event counts (**openCT**, **Communitie**, **AllEvents.in**, **Luma**, **Techsnap**), and a **DB Hygiene Summary** table to `$GITHUB_STEP_SUMMARY`.
   - Confirm only upcoming **today → next 10 days** synced events remain in `local_events` and that completed (>2h past), sold-out, cancelled, or booking-closed listings are removed automatically.
3. **Two-User Web ↔ Android Smoke Test:**
   - **Direct Join → Chat:** User A creates a **Direct Join** public event → User B signs in, taps **Join Event**, confirms immediate entry to **Event Chat**, sends a message (under 500 chars), and verifies User A (host) can delete any message while User B can delete their own.
   - **Approval Join → Host Approves → Chat:** User A creates an **Approval Join** public event with a private venue address → User B taps **Request to Join** (verify venue address & **Event Chat** stay locked) → User A opens **My Events → Hosted by Me → Pending Join Requests**, taps **Approve** → User B refreshes and confirms **Event Chat** and venue address are unlocked.
   - **Watch Party Pre-fill:** Open any Movie, Series, Anime, or Sports detail view → tap **Plan a Watch Party** → confirm title, category, source link, and active city pre-fill inside the event creation modal/sheet.
   - **Clickable Source Links:** Open at least one Movie, Series, Anime, Sports match, News article, and Local Event → confirm every item renders a clickable **Source / Official Link** button (never raw plain-text URLs) opening safely in a new tab / browser (`Venue Map ↗` or `"Community Hosted on Spotin"` badge for local events).
   - **Guest Mode & Privacy:** Confirm Guests see `"Sign in to join & chat"` / `"Sign in to publish public events"`, cannot access chat or publish public events, and private/invite-only events stay hidden from search/feeds without the invite code.
   - **Clean up:** Delete all `[TEST]` rows from Appwrite `local_events` after testing.
4. **Physical Android Device Check:**
   - Install the latest APK built by **Build & Release Android APK** (`.github/workflows/build-android.yml`).
   - Filter Logcat by `SpotinImage` and `SpotinCatalog` while browsing **Home**, **Watch (Movies/Series/Anime)**, **Sports**, and **Nearby** to verify posters load cleanly and real movie/event counts appear.
   - Confirm pull-to-refresh works on Home, Sports, and Nearby.
5. **Run `QA Smoke Test (Appwrite E2E)` Workflow:**
   - GitHub → **Actions** → **QA Smoke Test (Appwrite E2E)** → **Run workflow** (leave `temp_password` blank to auto-generate an ephemeral password per run).
   - Inspect the **PASS / FAIL table** in the workflow Summary verifying QA accounts, guest catalog reads, `[QA-TEST]` public event creation & guest visibility, and automatic cleanup.
6. **SPA Reload Check (Web):**
   - Hard-refresh `/entertainment`, `/sports`, `/nearby`, `/calendar`, `/watchlist`, `/my-events`, `/profile`, and `/legal` on `https://spotin.spotinmyapps.workers.dev` and confirm HTTP `200` (zero 404s).
