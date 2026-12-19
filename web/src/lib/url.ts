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
