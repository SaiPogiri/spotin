import { useMemo, useState } from "react";
import { Bookmark, CalendarDays, Check, Clock, ExternalLink } from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { PosterArtwork } from "../components/PosterArtwork";
import { VerificationBadge } from "../components/VerificationBadge";
import { isSafeHttpsUrl } from "../lib/url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  PromotionRow,
  WatchlistRow,
} from "../types/spotin";

interface CalendarPageProps {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  watchlist: WatchlistRow[];
  onAddToWatchlist: (itemId: string) => void;
  onOpenDetail: (item: DetailModalItem) => void;
}

type CalendarFilter = "all" | "anime" | "series" | "movie" | "saved";
type TimeGroup = "today" | "this_week" | "upcoming";

interface CalendarEntry {
  id: string;
  target: DetailModalItem;
  category: "anime" | "series" | "movie" | "event" | "promotion";
  dateIso: string;
  sortTime: number;
  group: TimeGroup;
  title: string;
  subtitle: string;
  detail: string;
  posterUrl?: string | null;
  itemId?: string;
  sourceUrl?: string | null;
  verificationStatus?: string;
  hasTime: boolean;
}

const FILTER_PILLS: ReadonlyArray<{ id: CalendarFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "anime", label: "Anime" },
  { id: "series", label: "Series" },
  { id: "movie", label: "Movies" },
  { id: "saved", label: "Saved Only" },
];

const GROUP_LABELS: Record<TimeGroup, { title: string; desc: string }> = {
  today: {
    title: "Today",
    desc: "Releasing or airing today in your local time zone.",
  },
  this_week: {
    title: "This Week",
    desc: "Scheduled over the next 7 days.",
  },
  upcoming: {
    title: "Upcoming",
    desc: "Beyond the next 7 days.",
  },
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function classifyDateGroup(rawIso: string, todayStart: Date): TimeGroup | null {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawIso.trim());
  const parsed = isDateOnly
    ? new Date(`${rawIso.trim()}T12:00:00`)
    : new Date(rawIso);
  if (Number.isNaN(parsed.getTime())) return null;

  const entryDay = startOfLocalDay(parsed);
  const diffDays = Math.round(
    (entryDay.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
  );
  // Strictly >= today
  if (diffDays < 0) return null;
  if (diffDays === 0) return "today";
  if (diffDays <= 7) return "this_week";
  return "upcoming";
}

function formatLocalDateTime(rawIso: string, hasTime: boolean): string {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawIso.trim());
  const date = isDateOnly
    ? new Date(`${rawIso.trim()}T12:00:00`)
    : new Date(rawIso);
  if (Number.isNaN(date.getTime())) return rawIso;

  const options: Intl.DateTimeFormatOptions = hasTime && !isDateOnly
    ? {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      }
    : {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      };

  return new Intl.DateTimeFormat(undefined, options).format(date);
}

export function CalendarPage({
  entertainment,
  events,
  promotions,
  watchlist,
  onAddToWatchlist,
  onOpenDetail,
}: CalendarPageProps) {
  const [filter, setFilter] = useState<CalendarFilter>("all");

  const savedSet = useMemo(
    () => new Set(watchlist.map((row) => row.item_id)),
    [watchlist]
  );

  const groupedEntries = useMemo(() => {
    const todayStart = startOfLocalDay(new Date());
    const all: CalendarEntry[] = [];

    entertainment.forEach((item) => {
      if (!item.release_date) return;
      const group = classifyDateGroup(item.release_date, todayStart);
      if (!group) return;
      const typeLower = item.type.toLowerCase();
      const cat: CalendarEntry["category"] =
        typeLower === "anime"
          ? "anime"
          : typeLower === "series"
            ? "series"
            : "movie";
      const parsedTime = new Date(
        /^\d{4}-\d{2}-\d{2}$/.test(item.release_date.trim())
          ? `${item.release_date.trim()}T12:00:00`
          : item.release_date
      ).getTime();

      all.push({
        id: `rel_${item.$id}`,
        target: { kind: "entertainment", data: item },
        category: cat,
        dateIso: item.release_date,
        sortTime: Number.isNaN(parsedTime) ? Number.MAX_SAFE_INTEGER : parsedTime,
        group,
        title: item.title,
        subtitle: `${item.type} · ${item.source.toUpperCase()}`,
        detail: (item.genres ?? []).join(" · ") || "Scheduled release",
        posterUrl: item.poster_url,
        itemId: item.$id,
        sourceUrl: item.official_url,
        hasTime: !/^\d{4}-\d{2}-\d{2}$/.test(item.release_date.trim()),
      });
    });

    events.forEach((evt) => {
      const group = classifyDateGroup(evt.start_date, todayStart);
      if (!group) return;
      const parsedTime = new Date(evt.start_date).getTime();
      all.push({
        id: `evt_${evt.$id}`,
        target: { kind: "event", data: evt },
        category: "event",
        dateIso: evt.start_date,
        sortTime: Number.isNaN(parsedTime) ? Number.MAX_SAFE_INTEGER : parsedTime,
        group,
        title: evt.title,
        subtitle: `Local Event · ${evt.city}`,
        detail: `${evt.venue} · ${evt.category}`,
        sourceUrl: evt.source_url,
        verificationStatus: evt.verification_status,
        hasTime: true,
      });
    });

    promotions.forEach((promo) => {
      if (!promo.end_date) return;
      const group = classifyDateGroup(promo.end_date, todayStart);
      if (!group) return;
      const parsedTime = new Date(promo.end_date).getTime();
      all.push({
        id: `promo_${promo.$id}`,
        target: { kind: "promotion", data: promo },
        category: "promotion",
        dateIso: promo.end_date,
        sortTime: Number.isNaN(parsedTime) ? Number.MAX_SAFE_INTEGER : parsedTime,
        group,
        title: `${promo.brand}: ${promo.title}`,
        subtitle: `Offer Expiry · ${promo.city}`,
        detail: promo.category,
        sourceUrl: promo.source_url,
        verificationStatus: promo.verification_status,
        hasTime: true,
      });
    });

    const filtered = all
      .filter((entry) => {
        if (filter === "all") return true;
        if (filter === "saved") return Boolean(entry.itemId && savedSet.has(entry.itemId));
        return entry.category === filter;
      })
      .sort((a, b) => a.sortTime - b.sortTime);

    const groups: Record<TimeGroup, CalendarEntry[]> = {
      today: [],
      this_week: [],
      upcoming: [],
    };
    filtered.forEach((entry) => groups[entry.group].push(entry));
    return groups;
  }, [entertainment, events, promotions, filter, savedSet]);

  const totalCount =
    groupedEntries.today.length +
    groupedEntries.this_week.length +
    groupedEntries.upcoming.length;

  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Chronological Timeline · {localTz}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Release Calendar
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Upcoming anime, series, movies, and local dates strictly from today onward,
            displayed in your local time zone.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter release calendar"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                filter === pill.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="spotin-card rounded-2xl p-10 text-center space-y-2">
          <p className="font-display text-xl font-semibold text-[var(--text)]">
            No upcoming entries match this filter
          </p>
          <p className="text-sm text-[var(--muted)]">
            {filter === "saved"
              ? "Save a movie, series, or anime to your Watchlist to track it here."
              : "Switch category pills to view other scheduled premieres and local events."}
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {(["today", "this_week", "upcoming"] as const).map((groupKey) => {
            const list = groupedEntries[groupKey];
            if (list.length === 0) return null;
            const meta = GROUP_LABELS[groupKey];

            return (
              <section key={groupKey} aria-labelledby={`cal-${groupKey}`} className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2
                      id={`cal-${groupKey}`}
                      className="font-display text-2xl font-bold text-[var(--text)]"
                    >
                      {meta.title} ({list.length})
                    </h2>
                    <p className="text-xs text-[var(--muted)]">{meta.desc}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {list.map((entry) => {
                    const saved = entry.itemId ? savedSet.has(entry.itemId) : false;
                    const safeUrl = isSafeHttpsUrl(entry.sourceUrl) ? entry.sourceUrl : null;
                    return (
                      <article
                        key={entry.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenDetail(entry.target)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpenDetail(entry.target);
                          }
                        }}
                        className="spotin-card flex cursor-pointer flex-col gap-4 rounded-2xl p-4 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:flex-row sm:items-center sm:justify-between sm:p-5"
                      >
                        <div className="flex items-start gap-4">
                          {entry.posterUrl !== undefined ? (
                            <div className="hidden h-20 w-14 shrink-0 overflow-hidden rounded-xl sm:block">
                              <PosterArtwork
                                title={entry.title}
                                type={entry.category}
                                posterUrl={entry.posterUrl}
                                aspect="portrait"
                                className="h-full w-full"
                              />
                            </div>
                          ) : null}

                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--accent)]">
                                {entry.hasTime ? (
                                  <Clock className="h-3 w-3" aria-hidden={true} />
                                ) : (
                                  <CalendarDays className="h-3 w-3" aria-hidden={true} />
                                )}
                                <span>{formatLocalDateTime(entry.dateIso, entry.hasTime)}</span>
                              </span>
                              <span className="text-xs capitalize text-[var(--muted)]">
                                {entry.subtitle}
                              </span>
                              {entry.verificationStatus && (
                                <VerificationBadge status={entry.verificationStatus} />
                              )}
                            </div>

                            <h3 className="font-display text-lg font-semibold text-[var(--text)]">
                              {entry.title}
                            </h3>
                            <p className="text-xs text-[var(--muted)]">{entry.detail}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {entry.itemId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (entry.itemId) onAddToWatchlist(entry.itemId);
                              }}
                              disabled={saved}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                                saved
                                  ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                                  : "bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110"
                              }`}
                            >
                              {saved ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden={true} />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                                  <span>Save</span>
                                </>
                              )}
                            </button>
                          )}

                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]/60 hover:text-[var(--accent)] whitespace-nowrap shrink-0"
                            >
                              <span>Source</span>
                              <ExternalLink className="h-3 w-3" aria-hidden={true} />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
