const TRACKING_PARAMS = new Set([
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

const BAD_REDIRECT_HOSTS = new Set([
  "l.facebook.com",
  "lm.facebook.com",
  "l.instagram.com",
  "t.co",
  "bit.ly",
  "tinyurl.com",
]);

/**
 * Strictly validates external URLs to allow HTTPS only.
 * Rejects http:, javascript:, data:, vbscript:, and malformed URLs.
 */
export function isSafeHttpsUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Upgrades http:// to https:// for public domains, strips tracking query params,
 * rejects dangerous schemes or bad redirect wrappers, and returns a clean HTTPS URL or null.
 */
export function sanitizeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  let trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) return null;

  if (trimmed.startsWith("//")) {
    trimmed = `https:${trimmed}`;
  } else if (/^http:\/\//i.test(trimmed)) {
    trimmed = trimmed.replace(/^http:\/\//i, "https://");
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    if (parsed.username || parsed.password) return null;

    const lowerHost = parsed.hostname.toLowerCase();
    const lowerPath = parsed.pathname.toLowerCase();
    if (BAD_REDIRECT_HOSTS.has(lowerHost)) return null;
    if (lowerHost.includes("google.") && lowerPath === "/url") return null;

    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_value, key) => {
      const lowerKey = key.toLowerCase();
      if (lowerKey.startsWith("utm_") || TRACKING_PARAMS.has(lowerKey)) {
        keysToDelete.push(key);
      }
    });
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Alias kept for backward compatibility; enforces HTTPS-only URLs.
 */
export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  return Boolean(sanitizeExternalUrl(rawUrl));
}

/**
 * Allows either strict HTTPS image URLs or safe local static image paths (/images/...).
 */
export function isSafeImageSrc(rawSrc?: string | null): boolean {
  if (!rawSrc) return false;
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/images/")) {
    return (
      !trimmed.startsWith("//") &&
      !trimmed.includes("..") &&
      !trimmed.includes("\\") &&
      !/[\u0000-\u001f\u007f]/.test(trimmed)
    );
  }
  return Boolean(sanitizeExternalUrl(trimmed));
}

export function buildGoogleMapsDirectionsUrl(
  destinationQuery: string,
  lat?: number | null,
  lng?: number | null
): string {
  const dest =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
      ? `${lat},${lng}`
      : destinationQuery.trim();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

function toGoogleCalendarStamp(date: Date, allDay = false): string {
  if (allDay) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}${m}${d}`;
  }
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildGoogleCalendarUrl(params: {
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  details?: string;
  location?: string;
}): string {
  const base = "https://calendar.google.com/calendar/render";
  const url = new URL(base);
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", params.title.trim().slice(0, 140) || "Spotin Event");

  if (params.startDate) {
    const rawStart = params.startDate.trim();
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawStart);
    const start = new Date(isDateOnly ? `${rawStart}T00:00:00Z` : rawStart);
    if (!Number.isNaN(start.getTime())) {
      let end: Date;
      if (params.endDate) {
        const rawEnd = params.endDate.trim();
        const parsedEnd = new Date(
          /^\d{4}-\d{2}-\d{2}$/.test(rawEnd) ? `${rawEnd}T00:00:00Z` : rawEnd
        );
        end =
          !Number.isNaN(parsedEnd.getTime()) && parsedEnd > start
            ? parsedEnd
            : new Date(start.getTime() + (isDateOnly ? 86400000 : 7200000));
      } else {
        end = new Date(start.getTime() + (isDateOnly ? 86400000 : 7200000));
      }
      const dates = `${toGoogleCalendarStamp(start, isDateOnly)}/${toGoogleCalendarStamp(end, isDateOnly)}`;
      url.searchParams.set("dates", dates);
    }
  }

  if (params.details?.trim()) {
    url.searchParams.set("details", params.details.trim().slice(0, 500));
  }
  if (params.location?.trim()) {
    url.searchParams.set("location", params.location.trim().slice(0, 200));
  }

  return url.toString();
}

export async function shareSpotinItem(params: {
  id: string;
  title: string;
  text?: string;
}): Promise<"shared" | "copied" | "failed"> {
  const baseUrl = "https://spotin.spotinmyapps.workers.dev";
  const shareUrl = `${baseUrl}/?item=${encodeURIComponent(params.id)}`;
  const shareText = params.text ? `${params.title} — ${params.text}` : params.title;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: shareText,
        url: shareUrl,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "failed";
      }
    }
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      return "copied";
    }
  } catch {
    // Fallback ignored in restricted clipboard contexts
  }

  return "failed";
}

export function buildSpotinInviteUrl(code: string): string {
  const baseUrl = "https://spotin.spotinmyapps.workers.dev";
  return `${baseUrl}/?invite=${encodeURIComponent(code.trim().toUpperCase())}`;
}

export async function shareSpotinInvite(params: {
  code: string;
  title: string;
  subtitle?: string;
}): Promise<"shared" | "copied" | "failed"> {
  const inviteUrl = buildSpotinInviteUrl(params.code);
  const cleanCode = params.code.trim().toUpperCase();
  const text = params.subtitle
    ? `You're invited to ${params.title} (${params.subtitle}). Invite code: ${cleanCode}`
    : `You're invited to ${params.title}. Invite code: ${cleanCode}`;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: `Spotin Invite: ${params.title}`,
        text,
        url: inviteUrl,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "failed";
      }
    }
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(inviteUrl);
      return "copied";
    }
  } catch {
    // Fallback ignored in restricted clipboard contexts
  }

  return "failed";
}

export function sanitizeSearchQuery(input: string): string {
  return input.trim().slice(0, 120);
}

export function formatShortDate(isoOrDate?: string | null): string {
  if (!isoOrDate) return "TBA";
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatDateTime(isoDate?: string | null): string {
  if (!isoDate) return "TBA";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function formatRating(rating?: number | null): string {
  if (typeof rating !== "number" || Number.isNaN(rating)) return "—";
  return rating.toFixed(1);
}

export function formatCurrency(amount?: number | null): string {
  if (typeof amount !== "number" || Number.isNaN(amount)) return "No minimum";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return "Recently";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatShortDate(isoDate);
}

const LISTICLE_TITLE_PATTERN =
  /^(best (watch|movies?|shows?|films?|anime|things to watch)|what to watch|top \d+ (movies?|shows?|anime|films?|picks)|movies? to watch this weekend|weekend watchlist|streaming picks|new releases this week|roundup)/i;

const RAW_CODE_PATTERN =
  /(\[object Object\]|^\s*[{[]\s*["']|\bundefined\b|\bnull\b|&#\d+;|&[a-z]+;|https?:\/\/)/i;

/**
 * Decodes HTML entities, removes HTML/Markdown fragments, template codes,
 * and encoded URL noise so cards always display crisp, human-readable text.
 */
export function cleanDisplayText(raw?: string | null, maxLength = 260): string {
  if (!raw) return "";
  let text = String(raw);
  // Decode common entities (handles double-encoded &amp;#39; safely too).
  for (let pass = 0; pass < 2; pass++) {
    text = text
      .replaceAll("&amp;", "&")
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&#039;", "'")
      .replaceAll("&#8217;", "'")
      .replaceAll("&#8216;", "'")
      .replaceAll("&#8220;", '"')
      .replaceAll("&#8221;", '"')
      .replaceAll("&#8211;", "–")
      .replaceAll("&#8212;", "—")
      .replaceAll("&#8230;", "…")
      .replaceAll("&rsquo;", "'")
      .replaceAll("&lsquo;", "'")
      .replaceAll("&rdquo;", '"')
      .replaceAll("&ldquo;", '"')
      .replaceAll("&ndash;", "–")
      .replaceAll("&mdash;", "—")
      .replaceAll("&hellip;", "…")
      .replaceAll("&nbsp;", " ")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">");
  }
  text = text.replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number.parseInt(String(dec), 10);
    return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
  });
  // Strip HTML tags iteratively without nested backtracking.
  let noTags = "";
  let inTag = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "<") inTag = true;
    else if (ch === ">") {
      inTag = false;
      noTags += " ";
    } else if (!inTag) {
      noTags += ch;
    }
  }
  const cleaned = noTags
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
    .replace(/\[object Object\]/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_`~#]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";
  if (cleaned.startsWith("{") && cleaned.endsWith("}")) return "";
  return cleaned.slice(0, maxLength);
}

/**
 * Ensures a movie/series/anime card title is a real, readable name —
 * never blank, raw ID/hash, code snippet, or generic listicle blurb.
 */
export function isCleanMediaTitle(rawTitle?: string | null): boolean {
  const title = cleanDisplayText(rawTitle, 200);
  if (title.length < 2) return false;
  if (/^[0-9a-f]{16,}$/i.test(title)) return false;
  if (/^[a-z0-9_-]+_[0-9]+$/i.test(title)) return false;
  if (RAW_CODE_PATTERN.test(title)) return false;
  if (LISTICLE_TITLE_PATTERN.test(title)) return false;
  return true;
}

export interface EventCountdownInfo {
  label: string;
  urgent: boolean;
  expired: boolean;
}

/**
 * Computes real auto-expiring event or registration countdowns.
 * Never fabricates urgency; returns null when no future/active date applies.
 */
export function getEventCountdown(
  startDateIso?: string | null,
  registrationDeadlineIso?: string | null
): EventCountdownInfo | null {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  if (registrationDeadlineIso) {
    const deadline = new Date(registrationDeadlineIso);
    if (!Number.isNaN(deadline.getTime())) {
      const deadlineStart = new Date(
        deadline.getFullYear(),
        deadline.getMonth(),
        deadline.getDate()
      ).getTime();
      const diffDays = Math.round((deadlineStart - todayStart) / 86400000);
      if (diffDays === 0) return { label: "Early-Bird Ends Today", urgent: true, expired: false };
      if (diffDays === 1) return { label: "Early-Bird Ends Tomorrow", urgent: true, expired: false };
      if (diffDays > 1 && diffDays <= 7) {
        return { label: `Early-Bird: ${diffDays}d left`, urgent: false, expired: false };
      }
    }
  }

  if (!startDateIso) return null;
  const start = new Date(startDateIso);
  if (Number.isNaN(start.getTime())) return null;
  const eventDayStart = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const diffDays = Math.round((eventDayStart - todayStart) / 86400000);
  if (diffDays < 0) return { label: "Event Ended", urgent: false, expired: true };
  if (diffDays === 0) return { label: "Happening Today", urgent: true, expired: false };
  if (diffDays === 1) return { label: "Tomorrow", urgent: true, expired: false };
  if (diffDays <= 7) return { label: `In ${diffDays} days`, urgent: false, expired: false };
  return null;
}

