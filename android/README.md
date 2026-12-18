# Spotin for Android (Phase 5 Companion Outline)

This directory defines the planned native Android companion app for **Spotin** (mobile/tablet only — **no Android TV** in the initial release scope).

## Planned Tech Stack

- **Language & UI:** Kotlin + Jetpack Compose (Material 3 styled with Spotin's **Obsidian `#07090F` + Electric Cyan `#22D3EE` / Indigo `#818CF8`** palette)
- **Media / Trailers:** AndroidX Media3 (official trailers and permitted previews only; zero unauthorized streams)
- **Backend:** Appwrite Android SDK connecting to `spotin_db` (`6b2560ea0007d621f443`)
- **Offline Cache:** Room / DataStore for Watchlist and release calendar cache (never storing passwords or raw secrets)
- **Distribution:** Direct signed APK via GitHub Releases (`https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk`)

## Planned Project Structure

```text
android/
├── app/
│   ├── build.gradle.kts
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/spotin/app/
│       │   ├── MainActivity.kt
│       │   ├── data/              # Appwrite client, repositories, DataStore prefs
│       │   ├── model/             # Entertainment, Event, Promotion, Fixture, Post models
│       │   ├── ui/
│       │   │   ├── theme/         # Obsidian / Cyan / Indigo Color.kt, Type.kt, Theme.kt
│       │   │   ├── components/    # SpotinLogo, VerificationBadge, PosterCard
│       │   │   └── screens/       # Home, Entertainment, Explore, Calendar, Sports, Communities, Watchlist
│       │   └── player/            # Media3 trailer/preview player wrapper
│       └── res/
│           ├── drawable/          # Adaptive launcher icon (#0F1420 + Cyan→Indigo pin)
│           └── values/
└── README.md
```

## Release Signing-Key Backup Checklist

Before publishing signed APKs to GitHub Releases:

1. **Generate one dedicated release keystore** (never reuse a debug keystore).
2. **Never commit `.jks` / `.keystore` files or passwords** to Git.
3. **Store encrypted backups in at least two separate locations** (e.g., password manager + offline encrypted drive).
4. Record the following metadata privately (outside the repository):
   - Keystore password
   - Key alias and key password
   - Certificate SHA-256 fingerprint (for verifying future in-place upgrades)
5. Pass signing values exclusively through **GitHub Actions Secrets** (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) during release builds.

## SHA-256 Checksum & Release Workflow

1. Build the signed release APK (`./gradlew assembleRelease`).
2. Compute the checksum:
   ```bash
   sha256sum app/build/outputs/apk/release/app-release.apk
   ```
3. Rename the artifact to `spotin.apk` and publish it to a tagged GitHub Release so `https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk` stays current.
4. Attach `spotin.apk.sha256` to the GitHub Release notes and update `ANDROID_APP_RELEASE.sha256Checksum`, `version`, `fileSize`, and `releaseDate` in `web/src/lib/appConfig.ts`.
5. Verify the download link inside **InstallAppModal** matches the exact published checksum before announcing the release.
