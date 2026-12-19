import { isSafeHttpsUrl } from "./url";

const DEFAULT_APK_DOWNLOAD_URL =
  "https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk";

const envApkDownloadUrl = (import.meta.env.VITE_APK_DOWNLOAD_URL ?? "").trim();
const rawApkDownloadUrl = envApkDownloadUrl || DEFAULT_APK_DOWNLOAD_URL;

export interface AndroidAppReleaseConfig {
  readonly downloadUrl: string | null;
  readonly isAvailable: boolean;
  readonly version: string;
  readonly releaseDate: string;
  readonly fileSize: string;
  readonly minAndroidVersion: string;
  readonly sha256Checksum: string;
}

export const ANDROID_APP_RELEASE: AndroidAppReleaseConfig = {
  downloadUrl: isSafeHttpsUrl(rawApkDownloadUrl) ? rawApkDownloadUrl : null,
  isAvailable: isSafeHttpsUrl(rawApkDownloadUrl),
  version: "Latest Release",
  releaseDate: "Rolling latest",
  fileSize: "TBA (~18 MB est.)",
  minAndroidVersion: "Android 7.0+ (API 24)",
  sha256Checksum: "Published upon official signed APK release",
};

export const SITE_METADATA = {
  name: "Spotin",
  tagline: "Discover. Rate. Gather.",
  copyright: "© 2026 Spotin. All rights reserved.",
  liveUrl: "https://spotin.spotinmyapps.workers.dev",
  themeStorageKey: "spotin-theme",
} as const;
