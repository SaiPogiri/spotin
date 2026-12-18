import { useEffect, useState } from "react";
import {
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  Star,
  X,
} from "lucide-react";
import { VerificationBadge } from "./VerificationBadge";
import { formatLocalCurrency } from "../lib/currency";
import {
  formatDateTime,
  formatRating,
  formatRelativeTime,
  formatShortDate,
  isSafeHttpsUrl,
  isSafeImageSrc,
} from "../lib/url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SportsFixture,
  VerificationStatus,
} from "../types/spotin";

export type DetailModalItem =
  | { kind: "entertainment"; data: EntertainmentItemRow }
  | { kind: "news"; data: NewsFeedRow }
  | { kind: "event"; data: LocalEventRow }
  | { kind: "promotion"; data: PromotionRow }
  | { kind: "sport"; data: SportsFixture };

interface DetailModalProps {
  item: DetailModalItem | null;
  onClose: () => void;
  isSaved?: boolean;
  onAddToWatchlist?: (itemId: string) => void;
  onUpdateVerification?: (
    kind: "event" | "promotion",
    rowId: string,
    status: VerificationStatus
  ) => void;
}

function getCategoryLabel(item: DetailModalItem): string {
  if (item.kind === "entertainment") {
    const t = item.data.type.toLowerCase();
    if (t === "movie") return "Movie";
    if (t === "series") return "Series";
    if (t === "anime") return "Anime";
    if (t === "documentary") return "Documentary";
    return item.data.type;
  }
  if (item.kind === "news") {
    const cat = (item.data.category || "").toLowerCase();
    if (cat === "movie") return "Movie";
    if (cat === "series") return "Series";
    if (cat === "anime") return "Anime";
    if (cat === "schedule") return "Airing Soon";
    return "Headline";
  }
  if (item.kind === "event") return "Event";
  if (item.kind === "sport") return item.data.sport;
  return "Offer";
}

function getStatusLabel(item: DetailModalItem): string | null {
  if (item.kind === "entertainment") {
    const today = new Date().toISOString().slice(0, 10);
    const rel = item.data.release_date?.slice(0, 10);
    if (!rel) return "Featured";
    if (rel > today) return "Upcoming";
    if (rel === today) return "Out Today";
    return "Now Available";
  }
  if (item.kind === "news") {
    const cat = item.data.category.toLowerCase();
    return cat.includes("schedule") ? "Scheduled" : "Latest";
  }
  if (item.kind === "sport") {
    if (item.data.status === "live") return "Live Now";
    if (item.data.status === "completed") return "Final";
    if (item.data.status === "scheduled") return "Today";
    return "Upcoming";
  }
  return null;
}

function getLastUpdated(item: DetailModalItem): string {
  if (item.kind === "news") return item.data.published_at;
  if (item.kind === "sport") return item.data.startTimeIso;
  if (item.kind === "event" || item.kind === "promotion") {
    return item.data.last_checked_at || item.data.$updatedAt;
  }
  return item.data.$updatedAt;
}

function getSourceLabel(item: DetailModalItem): string {
  if (item.kind === "entertainment") {
    const src = item.data.source.toLowerCase();
    if (src === "tvmaze") return "TVmaze";
    if (src === "anilist") return "AniList";
    if (src === "manual") return "Spotin Picks";
    if (src === "imdb" || src === "omdb") return "IMDb";
    return item.data.source;
  }
  if (item.kind === "news") return item.data.source_name || "Official Source";
  if (item.kind === "event") return item.data.venue || "Venue";
  if (item.kind === "sport") return item.data.sourceName || "Official Match Center";
  return item.data.brand || "Partner";
}

function getExternalUrl(item: DetailModalItem): string | null {
  const candidate =
    item.kind === "entertainment"
      ? item.data.official_url
      : item.kind === "sport"
        ? item.data.sourceUrl
        : item.data.source_url;
  return isSafeHttpsUrl(candidate) && candidate ? candidate : null;
}

function getImageUrl(item: DetailModalItem): string | null {
  const candidate =
    item.kind === "entertainment"
      ? item.data.backdrop_url || item.data.poster_url
      : item.kind === "news"
        ? item.data.image_url
        : null;
  return candidate && isSafeImageSrc(candidate) ? candidate : null;
}

export function DetailModal({
  item,
  onClose,
  isSaved = false,
  onAddToWatchlist,
  onUpdateVerification,
}: DetailModalProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const title =
    item.kind === "sport"
      ? `${item.data.homeTeam} vs ${item.data.awayTeam}`
      : item.data.title;
  const category = getCategoryLabel(item);
  const sourceLabel = getSourceLabel(item);
  const externalUrl = getExternalUrl(item);
  const rawImageUrl = getImageUrl(item);
  const showImage = Boolean(rawImageUrl && !imageFailed);

  const statusLabel = getStatusLabel(item);
  const lastUpdated = getLastUpdated(item);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[90vh] sm:rounded-3xl sm:pb-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-2.5 z-30 h-1 w-10 -translate-x-1/2 rounded-full bg-white/40 sm:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details dialog"
          className="absolute right-3.5 top-3.5 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 active:scale-[0.96] sm:right-4 sm:top-4 sm:h-10 sm:w-10"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        {/* Visual Header */}
        <div className="relative h-56 w-full overflow-hidden bg-gradient-to-br from-[#161d2e] via-[#0f1420] to-[#07090f] sm:h-64">
          {showImage && rawImageUrl ? (
            <img
              src={rawImageUrl}
              alt={`${title} artwork`}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute -right-12 -top-12 h-56 w-56 rounded-full opacity-40 blur-3xl"
              style={{ background: "var(--accent-glow)" }}
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] via-black/35 to-black/25"
          />

          <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]">
              {category}
            </span>

            {item.kind === "entertainment" && typeof item.data.rating === "number" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-3 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                <Star
                  className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]"
                  aria-hidden={true}
                />
                <span>{formatRating(item.data.rating)} / 10</span>
              </span>
            )}

            {statusLabel && (
              <span className="rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                {statusLabel}
              </span>
            )}

            {(item.kind === "event" || item.kind === "promotion") && (
              <VerificationBadge status={item.data.verification_status} />
            )}
          </div>
        </div>

        {/* Body Content */}
        <div className="space-y-5 p-6 sm:p-7">
          <div>
            <p className="text-xs font-semibold text-[var(--muted)]">{sourceLabel}</p>
            <h2
              id="detail-modal-title"
              className="mt-1 font-display text-2xl font-bold leading-snug text-[var(--text)] sm:text-3xl"
            >
              {title}
            </h2>
          </div>

          {/* Schedule / Metadata Strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-xs text-[var(--muted)]">
            {item.kind === "entertainment" && (
              <>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>{formatShortDate(item.data.release_date)}</span>
                </span>
                {item.data.genres && item.data.genres.length > 0 && (
                  <span>{item.data.genres.join(" · ")}</span>
                )}
              </>
            )}

            {item.kind === "news" && (
              <>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>
                    {formatShortDate(item.data.published_at)} ·{" "}
                    {formatRelativeTime(item.data.published_at)}
                  </span>
                </span>
                <span>From {item.data.source_name}</span>
              </>
            )}

            {item.kind === "sport" && (
              <>
                <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>{item.data.venue}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {formatDateTime(item.data.startTimeIso)}
                </span>
                {item.data.scoreLabel && (
                  <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                    {item.data.scoreLabel}
                  </span>
                )}
              </>
            )}

            {item.kind === "event" && (
              <>
                <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>
                    {item.data.venue}
                    {item.data.address ? ` · ${item.data.address}` : `, ${item.data.city}`}
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  {formatDateTime(item.data.start_date)}
                  {item.data.end_date ? ` – ${formatDateTime(item.data.end_date)}` : ""}
                </span>
              </>
            )}

            {item.kind === "promotion" && (
              <>
                <span className="text-[var(--text)]">
                  {item.data.brand}
                  {item.data.address ? ` · ${item.data.address}` : ` · ${item.data.city}`}
                </span>
                <span className="font-mono tabular-nums">
                  {item.data.min_bill === 0
                    ? "Free / No minimum"
                    : `Min spend ${formatLocalCurrency(item.data.min_bill, item.data.city)}`}
                </span>
                <span className="font-mono tabular-nums">
                  Valid until {formatShortDate(item.data.end_date)}
                </span>
              </>
            )}

            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
              <span>
                {item.kind === "sport"
                  ? item.data.competition
                  : `Updated ${formatRelativeTime(lastUpdated)}`}
              </span>
            </span>
          </div>

          {/* Summary / Description */}
          <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
            {item.kind === "entertainment"
              ? item.data.synopsis || "Featured entertainment pick on Spotin."
              : item.kind === "news"
                ? item.data.summary || "Headline summary from the original publisher."
                : item.kind === "sport"
                  ? `${item.data.competition} at ${item.data.venue}. Open the official match center below for live updates and full stats.`
                  : item.kind === "promotion"
                    ? item.data.benefit_details
                    : `${item.data.category} gathering hosted at ${item.data.venue} in ${item.data.city}. Please verify timing and pricing with the venue before visiting.`}
          </p>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-5">
            {item.kind === "entertainment" && onAddToWatchlist && (
              <button
                type="button"
                onClick={() => onAddToWatchlist(item.data.$id)}
                disabled={isSaved}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                  isSaved
                    ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                    : "spotin-btn-primary"
                }`}
              >
                {isSaved ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden={true} />
                    <span>Saved to Watchlist</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden={true} />
                    <span>Save to Watchlist</span>
                  </>
                )}
              </button>
            )}

            {(item.kind === "event" || item.kind === "promotion") && onUpdateVerification && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVerification(item.kind, item.data.$id, "community_confirmed")
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 active:scale-[0.98] dark:text-emerald-300 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Confirm Active</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVerification(item.kind, item.data.$id, "expired")
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/20 active:scale-[0.98] dark:text-rose-300 whitespace-nowrap shrink-0"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Report Expired</span>
                </button>
              </>
            )}

            {externalUrl ? (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--accent)] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <span>Open on {sourceLabel}</span>
                <ExternalLink className="h-4 w-4" aria-hidden={true} />
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
