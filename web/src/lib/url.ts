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
 * Alias kept for backward compatibility; enforces HTTPS-only URLs.
 */
export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  return isSafeHttpsUrl(rawUrl);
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
  return isSafeHttpsUrl(trimmed);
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
