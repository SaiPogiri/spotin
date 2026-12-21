# Spotin for Android (Native Kotlin + Jetpack Compose)

This directory contains the **native Android** companion app for **Spotin** (`com.spotin.app`) built with **Kotlin + Jetpack Compose + Material 3 + Navigation Compose + Coil + OkHttp** (no WebView wrapper).

It shares the same **Pitch Black (`#000000`) + Chromatic Liquid Glass** identity (`SpotinTabAccent` per-tab ambient orbs behind `#000000` — Violet/Cyan **Home**, Gold/Pink **Watch**, Coral/Amber **Sports**, Emerald/Teal **Nearby**, Indigo/Violet **Profile** — paired with `46%` translucent tab-tinted cards, `54%` smoked glass top bar, `56%` floating capsule dock with tab-matched active pill gradients, `84%` text-panel readability fills, and intact Light Mode parity tokens in `Theme.kt`) and public backend (`spotin_db`, Database ID `6b2560ea0007d621f443`) as the web app, with zero admin keys or hardcoded secrets.

## App Details

- **Application ID:** `com.spotin.app`
- **Display Name:** Spotin
- **Version:** `1.0.0` (`versionCode = 1`)
- **SDK Targets:** `minSdk = 24`, `targetSdk = 35`, `compileSdk = 35`
- **Bottom Navigation (5 Tabs) & Instant Freshness:** Quietly auto-refreshes on `Lifecycle.Event.ON_RESUME` (5-minute cooldown) and supports native Material 3 **pull-to-refresh** (`PullToRefreshBox`) on Home, Sports, and Nearby, with immediate UI writes for events, ratings, reviews, bookmarks, and RSVPs.
  1. **Home** — Live & Happening Now strip (India-first live Cricket & Football scores including bilateral series like **IND vs SL**, today's releases, nearby picks, and clickable **India / Detected Location** chip), 5s auto-sliding `HorizontalPager` Featured Spotlight (clickable dots, Previous/Next buttons, and 5s timer reset — no `1/10` counter), Mood / Vibe Picker, Trending carousel, inclusive **"Hosting an Event or Gathering?"** banner, and Latest Updates.
  2. **Watch (Entertainment)** — `All`, `Movies`, `Series`, and `Anime` filters plus Language/Region synonym chips (`Telugu`, `Tamil`, `Hindi`, `Malayalam`, `Kannada`, `English`), fast parallel live search (**AniList**, **Jikan** fallback, **TVmaze**, **iTunes IN + US**, and filtered **Wikipedia** movie/series fallback with `pilicense=any` posters for theatrical/regional titles like *Alias Rukmini*) streaming results immediately (`180ms` debounce, `3s–4s` timeouts, `15-min` thread-safe cache, relevance ranking, and linear progress bar), auto live regional suggestions when `< 6` matches, and **"Popular across India"** fallback section; native detail bottom sheet with clickable **Source / Official Link** buttons (`View on AniList`, `Open Article`, `Official Site`, `Venue Map`, `"Community Hosted on Spotin"`) in Chrome Custom Tabs, **Plan a Watch Party** pre-fill CTA, **Watched / Watching / Interested** status chips, Episode Check-In, **Remind Me**, **Share**, live average rating, rating-only or written reviews with optional tags (*Must Watch*, *Regional Gem*, *Rewatch*, *Skip*), and comments.
  3. **Sports** — **Live & Online** (India-prioritized live/scheduled Cricket & Football + header **Refresh** button & pull-to-refresh + clickable match source & **Plan a Watch Party**) and **Nearby Sports Events** (local tournaments, runs, screenings, RSVP, and `geo:` Maps directions).
  4. **Nearby** — Full **Web ↔ Android parity** pulling real upcoming India events from `${PUBLIC_APP_URL}/api/events` (**AllEvents.in**, **Luma**, **openCT**, **Communitie**), direct **Luma**, and **Techsnap** (`events/feed.json` & `hackathons/feed.json`) alongside Appwrite `local_events`, filtered strictly to **today → next 10 days** with completed (**>2h** past), booking-closed, sold-out, and cancelled events excluded immediately. Includes **`LocationPickerSheet`** (default **India**, user-initiated **Use My Location** with OpenStreetMap Nominatim reverse-geocoding, grouped India presets, free-text city/town/village entry, auto-synced city pill), radius slider gated on real GPS detection, direct clickable **`Open on <Host> ↗`** credit buttons (`openCT`, `Communitie`, `Luma`, `AllEvents`, `Techsnap`, `Devfolio`, `Unstop`, `KonfHub`, `Meetup`, `Eventbrite`, `Townscript`, `BookMyShow`, `District`, `Insider`, `Instagram`), local currency formatting, verification badges, **Host Event** (`SubmitEventSheet` with **`Town / City / Area *`**, optional **`State`**, and **Direct Join** vs **Approval Join** toggle cards for Public or Private / Invite-Only gatherings), **Details | Event Chat** switcher (text-only, 500-char limit, owner/host delete), and **Invite Code** lookup dialog.
  5. **Profile** — Native **Appwrite email/password Sign In, Create Account & Sign Out** (`AppwriteRestAuthProvider` with `X-Appwrite-Session` stored privately with `allowBackup="false"`, zero hardcoded secrets) alongside prominent **"Continue as Guest"** mode, subtle `"Guest"` / `"Synced"` indicator, optional Web sign-in link (`/?auth=signin`), **My Events** (**Hosted by Me** with live Appwrite Edit/Delete, Share Invite, `joinMode` toggle, and **Pending Join Requests** Approve/Decline card + **RSVP'd** tab), local Watchlist, **FAQs & Help**, **Submit Review & Feedback**, **Terms & Conditions / Privacy Policy / Sources & Acknowledgements** (`LegalScreen.kt`), and app version.
- **Edge-to-Edge Smoked Glass Top Bar & Floating Capsule Bottom Dock (`SpotinApp.kt`, `SpotinMenuSheet.kt`):** Replaces the flat full-width Material 3 bars with an edge-to-edge translucent top bar (`#000000` @ `72%` with subtle radial violet ambient glow flowing behind the status bar and a razor-thin `8%` white bottom hairline), `SpotinLogoMark` + dynamic tab title (**never duplicated below**), and `38.dp` **circular frosted-glass icon pills** for **Calendar**, **Refresh** (with inline spinner), and the **Two-Line Menu (`=`)**. At the bottom, a **floating `32.dp` capsule dock** (`#12101A` @ `82%`, `1.dp` white `12%` rim) hovers cleanly above the gesture bar with a luminous violet active pill (`#8B5CF6` @ `28%` + `#A78BFA` @ `45%` rim), animated label expansion, and spring press scale feedback (`0.92f -> 1f`). Every tab screen uses frosted pill filter chips (and a frosted segmented switcher on Sports) with `104.dp` bottom scroll clearance so cards and the floating **SpotinBot** orb never collide with the dock. Tapping `=` opens `SpotinMenuSheet` with **FAQs & Help** (`FaqScreen.kt`), **Submit Review & Feedback** (`FeedbackScreen.kt` with 1–5 stars, category chips, optional local app/Instagram link nomination, saved history, and Share export), **Release Calendar**, **Host an Event**, and **Legal / Privacy / Sources**.
- **Cold-Start Stale-While-Revalidate Caching (`SpotinRepository.kt`):** Immediately renders cached catalog data from `SharedPreferences` on fresh launches while parallel coroutines (`10s` connect / `15s` read OkHttp + transient retry) refresh from Appwrite and live feeds, surfacing a crisp inline `"Couldn't reach server — Tap to retry"` banner on network timeout.
- **Floating Assistant:** Compact animated **`46.dp` SpotinBot** mascot orb (`SpotinBotBadge.kt`, float bob, radial aura pulse, blinking twin eyes, antenna beacon, thinking-state amber glow) opening `SpotinAssistantSheet.kt`, wired to **`POST ${PUBLIC_APP_URL}/api/chat`** (`Cloudflare Workers AI` `@cf/meta/llama-3.1-8b-instruct`) via `RemoteSpotinAssistantAdapter` with automatic local fallback when offline, rate-limited, or unavailable.

## Project Structure

```text
android/
├── settings.gradle.kts
├── build.gradle.kts
├── gradle.properties
├── gradlew / gradlew.bat
├── gradle/wrapper/gradle-wrapper.properties
├── app/
│   ├── build.gradle.kts
│   ├── proguard-rules.pro
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── res/
│       │   ├── drawable/          # Dark Violet background + pin vector + monochrome icon
│       │   ├── mipmap-anydpi-v26/ # Adaptive launcher icons (+ Android 13+ monochrome)
│       │   └── values/            # strings.xml, themes.xml
│       └── java/com/spotin/app/
│           ├── MainActivity.kt
│           ├── SpotinApplication.kt    # Coil ImageLoader (User-Agent, timeouts, cache, SpotinImage logs)
│           ├── config/AppConfig.kt
│           ├── model/SpotinModels.kt
│           ├── data/
│           │   ├── IndiaLocations.kt     # grouped India cities + Nominatim reverse-geocode
│           │   ├── SpotinRepository.kt   # implements SpotinDataProvider
│           │   ├── AuthProvider.kt       # swappable auth + roles
│           │   ├── AnalyticsProvider.kt  # no-op analytics stub
│           │   ├── SpotinAssistantAdapter.kt
│           │   ├── SpotinPreviewData.kt
│           │   └── Formatting.kt
│           └── ui/
│               ├── theme/Theme.kt
│               ├── components/
│               │   ├── LocationPickerSheet.kt
│               │   ├── SpotinAssistantSheet.kt
│               │   ├── SpotinBotBadge.kt       # 46.dp animated SpotinBot orb & mascot
│               │   ├── SpotinComponents.kt
│               │   ├── SpotinMenuSheet.kt      # top-right (=) button & menu sheet
│               │   └── SubmitEventSheet.kt
│               ├── SpotinApp.kt
│               └── screens/
│                   ├── HomeScreen.kt
│                   ├── EntertainmentScreen.kt
│                   ├── SportsScreen.kt
│                   ├── NearbyScreen.kt
│                   ├── CalendarScreen.kt
│                   ├── FaqScreen.kt
│                   ├── FeedbackScreen.kt
│                   ├── LegalScreen.kt
│                   └── ProfileScreen.kt
└── README.md
```

## Triggering the Automated APK Build

The GitHub Actions workflow at **`.github/workflows/build-android.yml`** automatically compiles and publishes `spotin.apk` directly to GitHub Releases so the website's **Install App** button (`https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`) works immediately:

1. **Automatic triggers:** Any push affecting `android/**` or `.github/workflows/build-android.yml`, or any pushed version tag (`v*`, e.g., `v1.0.1`).
2. **Manual trigger:** Open your repository on GitHub → **Actions** → **Build & Release Android APK** → **Run workflow**.
3. Wait for the job to finish. The workflow automatically publishes/updates the **latest** GitHub Release (`v1.0.0` by default, or the pushed `v*` tag) with both `spotin.apk` and `spotin.apk.sha256`.

### Copying the SHA-256 Checksum into the Web Modal

1. Open the finished workflow run's **Summary** tab (or the Release notes on GitHub).
2. Copy the printed **SHA-256** checksum and **File Size**.
3. Paste them into `ANDROID_APP_RELEASE` inside `web/src/lib/appConfig.ts` (`sha256Checksum`, `fileSize`, `version`, `releaseDate`) so the web **Install App** modal displays the exact verified checksum.

## Adding Signing Secrets for Production Releases

When no signing secrets exist yet, the workflow builds an installable **Debug Preview** APK renamed to `spotin.apk` and clearly notes that in the job summary. To publish **signed release APKs** (required for Play Store and seamless in-place upgrades):

1. Generate one dedicated release keystore **outside the repo** (never commit `.jks` / `.keystore` files):
   ```bash
   keytool -genkeypair -v -keystore spotin-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias spotin
   ```
2. Back up `spotin-release.jks` and its passwords in at least two secure locations.
3. Base64-encode the keystore:
   ```bash
   base64 -w 0 spotin-release.jks
   ```
4. Add these 4 **Repository Secrets** in GitHub → **Settings → Secrets and variables → Actions**:
   - `KEYSTORE_BASE64` — base64-encoded `.jks` content
   - `KEYSTORE_PASSWORD` — keystore password
   - `KEY_ALIAS` — key alias (e.g., `spotin`)
   - `KEY_PASSWORD` — key password
5. *(Optional)* Configure public **Repository Variables** or local `gradle.properties` values (`SPOTIN_APP_NAME`, `SPOTIN_APP_TAGLINE`, `SPOTIN_COMPANY_LEGAL_NAME`, `SPOTIN_PUBLIC_APP_URL`, `SPOTIN_DATA_PROVIDER`, `SPOTIN_AUTH_PROVIDER`, `SPOTIN_AI_PROVIDER`, `SPOTIN_MAP_PROVIDER`, `SPOTIN_ENABLE_*`, and `VITE_APPWRITE_*`). See [`../HANDOVER.md`](../HANDOVER.md) for the complete list.
6. Re-run **Build & Release Android APK** — the workflow automatically switches to `assembleRelease`, signs `spotin.apk`, deletes the temporary keystore file after building, and publishes the signed release.
