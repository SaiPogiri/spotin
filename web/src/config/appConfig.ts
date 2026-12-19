import { isSafeHttpsUrl } from "../lib/url";

export type DataProviderId = "appwrite" | "supabase" | "firebase" | "rest";
export type AuthProviderId = "appwrite" | "supabase" | "firebase" | "custom";
export type AiProviderId = "workers-ai" | "openai-compatible" | "local-only";
export type MapProviderId = "leaflet-osm" | "openfreemap" | "custom";

function readStringEnv(value: unknown, fallback: string): string {
  const cleaned = String(value ?? "").trim();
  return cleaned || fallback;
}

function readBoolEnv(value: unknown, fallback: boolean): boolean {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return fallback;
}

function readEnumEnv<T extends string>(
  value: unknown,
  allowed: ReadonlyArray<T>,
  fallback: T
): T {
  const raw = String(value ?? "").trim().toLowerCase() as T;
  return allowed.includes(raw) ? raw : fallback;
}

const DEFAULT_PUBLIC_APP_URL = "https://spotin.spotinmyapps.workers.dev";
const DEFAULT_APK_DOWNLOAD_URL =
  "https://github.com/SaiPogiri/spotin/releases/latest/download/spotin.apk";

const rawPublicUrl = readStringEnv(import.meta.env.VITE_PUBLIC_APP_URL, DEFAULT_PUBLIC_APP_URL);
export const PUBLIC_APP_URL = isSafeHttpsUrl(rawPublicUrl)
  ? rawPublicUrl.replace(/\/+$/, "")
  : DEFAULT_PUBLIC_APP_URL;

export const APP_NAME = readStringEnv(import.meta.env.VITE_APP_NAME, "Spotin");
export const APP_TAGLINE = readStringEnv(
  import.meta.env.VITE_APP_TAGLINE,
  "Discover. Rate. Gather."
);
export const COMPANY_LEGAL_NAME = readStringEnv(
  import.meta.env.VITE_COMPANY_LEGAL_NAME,
  "Spotin"
);
export const SUPPORT_EMAIL = readStringEnv(import.meta.env.VITE_SUPPORT_EMAIL, "");

const rawPrivacyUrl = readStringEnv(
  import.meta.env.VITE_PRIVACY_URL,
  `${PUBLIC_APP_URL}/?view=legal#privacy`
);
export const PRIVACY_URL = isSafeHttpsUrl(rawPrivacyUrl)
  ? rawPrivacyUrl
  : `${PUBLIC_APP_URL}/?view=legal#privacy`;

const rawTermsUrl = readStringEnv(
  import.meta.env.VITE_TERMS_URL,
  `${PUBLIC_APP_URL}/?view=legal#terms`
);
export const TERMS_URL = isSafeHttpsUrl(rawTermsUrl)
  ? rawTermsUrl
  : `${PUBLIC_APP_URL}/?view=legal#terms`;

export const FEATURE_FLAGS = {
  ENABLE_AI_CHAT: readBoolEnv(import.meta.env.VITE_ENABLE_AI_CHAT, true),
  ENABLE_PRIVATE_EVENTS: readBoolEnv(import.meta.env.VITE_ENABLE_PRIVATE_EVENTS, true),
  ENABLE_PROMOTED_BADGES: readBoolEnv(import.meta.env.VITE_ENABLE_PROMOTED_BADGES, true),
  ENABLE_ANALYTICS: readBoolEnv(import.meta.env.VITE_ENABLE_ANALYTICS, false),
} as const;

export const PROVIDER_CONFIG = {
  DATA_PROVIDER: readEnumEnv<DataProviderId>(
    import.meta.env.VITE_DATA_PROVIDER,
    ["appwrite", "supabase", "firebase", "rest"],
    "appwrite"
  ),
  AUTH_PROVIDER: readEnumEnv<AuthProviderId>(
    import.meta.env.VITE_AUTH_PROVIDER,
    ["appwrite", "supabase", "firebase", "custom"],
    "appwrite"
  ),
  AI_PROVIDER: readEnumEnv<AiProviderId>(
    import.meta.env.VITE_AI_PROVIDER,
    ["workers-ai", "openai-compatible", "local-only"],
    "workers-ai"
  ),
  MAP_PROVIDER: readEnumEnv<MapProviderId>(
    import.meta.env.VITE_MAP_PROVIDER,
    ["leaflet-osm", "openfreemap", "custom"],
    "leaflet-osm"
  ),
} as const;

const rawAiEndpoint = readStringEnv(
  import.meta.env.VITE_AI_ENDPOINT ?? import.meta.env.VITE_AI_ASSISTANT_ENDPOINT,
  ""
);
export const AI_ENDPOINT =
  rawAiEndpoint && (rawAiEndpoint.startsWith("/api/") || isSafeHttpsUrl(rawAiEndpoint))
    ? rawAiEndpoint
    : "";

export const BRAND_CONFIG = {
  appName: APP_NAME,
  tagline: APP_TAGLINE,
  companyLegalName: COMPANY_LEGAL_NAME,
  copyright: `© 2026 ${COMPANY_LEGAL_NAME}. All rights reserved.`,
  supportEmail: SUPPORT_EMAIL,
  privacyUrl: PRIVACY_URL,
  termsUrl: TERMS_URL,
  publicAppUrl: PUBLIC_APP_URL,
} as const;

export const SITE_METADATA = {
  name: APP_NAME,
  tagline: APP_TAGLINE,
  copyright: BRAND_CONFIG.copyright,
  liveUrl: PUBLIC_APP_URL,
  themeStorageKey: "spotin-theme",
} as const;

export interface AndroidAppReleaseConfig {
  readonly downloadUrl: string | null;
  readonly isAvailable: boolean;
  readonly version: string;
  readonly releaseDate: string;
  readonly fileSize: string;
  readonly minAndroidVersion: string;
  readonly sha256Checksum: string;
}

const rawApkDownloadUrl = readStringEnv(
  import.meta.env.VITE_APK_DOWNLOAD_URL,
  DEFAULT_APK_DOWNLOAD_URL
);

export const ANDROID_APP_RELEASE: AndroidAppReleaseConfig = {
  downloadUrl: isSafeHttpsUrl(rawApkDownloadUrl) ? rawApkDownloadUrl : null,
  isAvailable: isSafeHttpsUrl(rawApkDownloadUrl),
  version: "Latest Release",
  releaseDate: "Rolling latest",
  fileSize: "TBA (~18 MB est.)",
  minAndroidVersion: "Android 7.0+ (API 24)",
  sha256Checksum: "Published upon official signed APK release",
};
