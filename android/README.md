# Spotin for Android (Native Companion Blueprint)

This directory defines the **native Android** companion app for **Spotin** (mobile/tablet only — **no Android TV** in the initial release scope). It is designed as a genuine **Kotlin + Jetpack Compose + Material 3 + Media3** app — **never a sluggish desktop wrapper** — sharing the same backend (`spotin_db`, Database ID `6b2560ea0007d621f443`) and Obsidian + Electric Cyan / Indigo identity as the web app.

> **Mobile Web & APK Parity:** The web app itself is now built to feel like a full mobile app (safe-area edge-to-edge layout, bottom-sheet modals, `44px+` touch targets, `100dvh` height, non-zooming inputs, and `manifest.json`). If you ship an early **Trusted Web Activity (TWA)** / Bubblewrap APK before the native Compose screens are finished, users automatically get that exact full mobile-friendly experience right away—plus **Add to Home Screen** works instantly on both Android and iPhone today.

## Tech Stack

- **Language & UI:** Kotlin + Jetpack Compose (Material 3 styled with Spotin's **Obsidian `#07090F` + Electric Cyan `#22D3EE` / Indigo `#818CF8`** dark palette and `#F4F7FB` / `#0284C7` / `#4F46E5` light palette)
- **Media / Trailers:** AndroidX Media3 (`ExoPlayer`) for official trailers and permitted previews only — zero unauthorized streams
- **Navigation & Feel:** Material 3 bottom navigation (`Home`, `Watch`, `Nearby`, `Calendar`, `Profile`), edge-to-edge system bars, haptic tap feedback, and `LazyRow`/`LazyColumn` momentum scrolling
- **Backend:** Appwrite Android SDK connecting to the same `spotin_db` (`6b2560ea0007d621f443`)
- **Offline Cache:** Room / DataStore for Watchlist, local currency preference, and release calendar cache (never storing passwords, raw session tokens, or precise GPS history)
- **Distribution:** Direct signed APK via GitHub Releases (`https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`) so `VITE_APK_DOWNLOAD_URL` stays automatic

## Project Structure

```text
android/
├── app/
│   ├── build.gradle.kts
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/spotin/app/
│       │   ├── SpotinApplication.kt
│       │   ├── MainActivity.kt          # Edge-to-edge host + bottom navigation
│       │   ├── data/
│       │   │   ├── AppwriteClient.kt    # Shared spotin_db client (public IDs only)
│       │   │   ├── CatalogRepository.kt # Movies, series, anime, news, schedules
│       │   │   ├── NearbyRepository.kt  # City picks, offers, optional session location
│       │   │   ├── WatchlistStore.kt    # Owner-only sync + Room offline cache
│       │   │   └── CurrencyFormatter.kt # Local currency formatting (₹, $, €, £)
│       │   ├── model/                   # Entertainment, Event, Promotion, Fixture, Post
│       │   ├── ui/
│       │   │   ├── theme/               # Color.kt, Type.kt, Theme.kt (Obsidian/Cyan/Indigo)
│       │   │   ├── components/          # SpotinLogo (GIF + vector fallback), LiveStrip,
│       │   │   │                        # VerificationBadge, PosterCard, DetailSheet
│       │   │   └── screens/             # HomeScreen, WatchScreen, NearbyScreen,
│       │   │                            # CalendarScreen, SportsScreen, CommunitiesScreen,
│       │   │                            # WatchlistScreen, ProfileScreen, LegalScreen
│       │   └── player/                  # Media3 trailer/preview player wrapper
│       └── res/
│           ├── drawable/                # Adaptive launcher icon (#0F1420 + Cyan→Indigo pin)
│           └── values/                  # themes.xml, strings.xml
├── build.gradle.kts
├── settings.gradle.kts
└── README.md
```

## Automated APK Release Workflow

To keep the web app's **Get Android App** button (`VITE_APK_DOWNLOAD_URL` → `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`) automatic, add the release workflow at:

- **`.github/workflows/build-android.yml`** (triggered on `v*` tags or manual `workflow_dispatch`)

### Required GitHub Actions Secrets

1. `ANDROID_KEYSTORE_BASE64` — base64-encoded release `.jks` / `.keystore`
2. `ANDROID_KEYSTORE_PASSWORD` — keystore password
3. `ANDROID_KEY_ALIAS` — signing key alias
4. `ANDROID_KEY_PASSWORD` — signing key password
5. `APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID` / `APPWRITE_DATABASE_ID` — public build config injected via `BuildConfig`

### Release Steps

1. Run `./gradlew assembleRelease` in `android/`.
2. Rename the signed artifact to `spotin.apk` and compute its checksum:
   ```bash
   sha256sum app/build/outputs/apk/release/app-release.apk > spotin.apk.sha256
   ```
3. Publish both `spotin.apk` and `spotin.apk.sha256` to the latest GitHub Release so `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` resolves automatically.
4. Update `ANDROID_APP_RELEASE.sha256Checksum`, `version`, `fileSize`, and `releaseDate` in `web/src/lib/appConfig.ts`.

## Release Signing-Key Backup Checklist

- Generate **one dedicated release keystore** (never reuse a debug keystore).
- **Never commit `.jks` / `.keystore` files or passwords** to Git.
- Store encrypted backups in **at least two separate locations** (e.g., password manager + offline encrypted drive).
- Keep the certificate SHA-256 fingerprint privately so future in-place upgrades stay verifiable.
