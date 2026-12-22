/**
 * Shared pure validation, URL hygiene, language inference, and event-window
 * helpers used by Spotin sync scripts and zero-dependency Node unit tests.
 */

export const TRACKING_QUERY_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ref_src",
  "ref_url",
  "spm",
]);

export const BLOCKED_REDIRECT_HOSTS = new Set([
  "l.facebook.com",
  "l.instagram.com",
  "t.co",
  "bit.ly",
  "tinyurl.com",
]);

export const CLOSED_OR_CANCELLED_STATUSES = new Set([
  "cancelled",
  "canceled",
  "expired",
  "booking_closed",
  "closed",
  "sold_out",
  "soldout",
  "discontinued",
  "past",
  "ended",
]);

export const CLOSED_EVENT_TITLE_RE =
  /\b(sold\s*out|booking(?:s)?\s*closed|registration(?:s)?\s*closed|entries\s*closed|cancelled|canceled|event\s*ended)\b/i;

export const RETENTION_LIMITS = Object.freeze({
  expiredEventsGraceHours: 2,
  upcomingEventsWindowDays: 10,
  maxLocalEventsRows: 180,
  maxEntertainmentRows: 220,
  maxNewsRows: 120,
  maxNewsAgeDays: 14,
});

/**
 * Strips known analytics/tracking query parameters from a URL instance in place.
 */
export function stripTrackingParams(url) {
  for (const key of Array.from(url.searchParams.keys())) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith("utm_") || TRACKING_QUERY_PARAMS.has(lowerKey)) {
      url.searchParams.delete(key);
    }
  }
  return url;
}

/**
 * Validates that a URL uses HTTPS, is not a known shortener/redirect trap,
 * and returns a sanitized URL string with tracking parameters stripped.
 */
export function toSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      BLOCKED_REDIRECT_HOSTS.has(host) ||
      ((host === "google.com" || host.endsWith(".google.com")) &&
        parsed.pathname === "/url")
    ) {
      return null;
    }
    stripTrackingParams(parsed);
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Returns true when an event title or status indicates bookings are closed,
 * sold out, cancelled, or already ended.
 */
export function isClosedOrCancelledEvent(title, statusHint = "") {
  const normalizedStatus = String(statusHint ?? "").toLowerCase().trim();
  if (normalizedStatus && CLOSED_OR_CANCELLED_STATUSES.has(normalizedStatus)) {
    return true;
  }
  if (/(soldout|sold_out|discontinued|cancelled|canceled|eventended)/i.test(normalizedStatus)) {
    return true;
  }
  return CLOSED_EVENT_TITLE_RE.test(String(title ?? ""));
}

/**
 * Returns true when an event falls inside the active discovery window:
 * effective end >= cutoffMs and start <= maxFutureMs.
 */
export function isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs) {
  const startMs = new Date(startIso).getTime();
  if (!Number.isFinite(startMs)) return false;
  const parsedEnd = endIso ? new Date(endIso).getTime() : NaN;
  const effectiveEnd = Number.isFinite(parsedEnd) ? Math.max(startMs, parsedEnd) : startMs;
  if (effectiveEnd < cutoffMs) return false;
  if (startMs > maxFutureMs) return false;
  return true;
}

/**
 * Normalizes a title into a lowercase alphanumeric comparison key for deduplication.
 */
export function normalizeTitleKey(title) {
  return String(title ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const LANGUAGE_PATTERNS = [
  ["Telugu", /\b(telugu|tollywood)\b/i],
  ["Tamil", /\b(tamil|kollywood)\b/i],
  ["Hindi", /\b(hindi|bollywood)\b/i],
  ["Malayalam", /\b(malayalam|mollywood)\b/i],
  ["Kannada", /\b(kannada|sandalwood)\b/i],
  ["Bengali", /\b(bengali|tollygunge)\b/i],
  ["Marathi", /\b(marathi)\b/i],
  ["Punjabi", /\b(punjabi|pollywood)\b/i],
  ["Japanese", /\b(anime|japanese|shonen|seinen|isekai)\b/i],
  ["Korean", /\b(korean|k-drama|kdrama)\b/i],
];

/**
 * Infers a normalized primary language label from title/summary/hint text.
 */
export function inferLanguageFromText(text, fallback = null) {
  const haystack = String(text ?? "");
  for (const [label, pattern] of LANGUAGE_PATTERNS) {
    if (pattern.test(haystack)) return label;
  }
  return fallback;
}
