import { useMemo, useState } from "react";
import { Bookmark, CalendarDays, Check } from "lucide-react";
import { VerificationBadge } from "../components/VerificationBadge";
import { formatShortDate } from "../lib/url";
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
}

type CalendarKind = "all" | "release" | "event" | "promotion";

interface CalendarEntry {
  id: string;
  kind: Exclude<CalendarKind, "all">;
  dateValue: string;
  sortKey: number;
  title: string;
  subtitle: string;
  detail: string;
  itemId?: string;
  verificationStatus?: string;
}

export function CalendarPage({
  entertainment,
  events,
  promotions,
  watchlist,
  onAddToWatchlist,
}: CalendarPageProps) {
  const [filterKind, setFilterKind] = useState<CalendarKind>("all");

  const entries = useMemo(() => {
    const list: CalendarEntry[] = [];

    entertainment.forEach((item) => {
      if (!item.release_date) return;
      const time = new Date(item.release_date).getTime();
      list.push({
        id: `rel_${item.$id}`,
        kind: "release",
        dateValue: item.release_date,
        sortKey: Number.isNaN(time) ? 0 : time,
        title: item.title,
        subtitle: `Release · ${item.type}`,
        detail: (item.genres ?? []).join(" / ") || "Entertainment release",
        itemId: item.$id,
      });
    });

    events.forEach((evt) => {
      const time = new Date(evt.start_date).getTime();
      list.push({
        id: `evt_${evt.$id}`,
        kind: "event",
        dateValue: evt.start_date,
        sortKey: Number.isNaN(time) ? 0 : time,
        title: evt.title,
        subtitle: `Local Event · ${evt.city}`,
        detail: `${evt.venue} · ${evt.category}`,
        verificationStatus: evt.verification_status,
      });
    });

    promotions.forEach((promo) => {
      if (!promo.end_date) return;
      const time = new Date(promo.end_date).getTime();
      list.push({
        id: `promo_${promo.$id}`,
        kind: "promotion",
        dateValue: promo.end_date,
        sortKey: Number.isNaN(time) ? 0 : time,
        title: `${promo.brand}: ${promo.title}`,
        subtitle: `Perk Expiry · ${promo.city}`,
        detail: promo.category,
        verificationStatus: promo.verification_status,
      });
    });

    return list
      .filter((entry) => filterKind === "all" || entry.kind === filterKind)
      .sort((a, b) => a.sortKey - b.sortKey);
  }, [entertainment, events, promotions, filterKind]);

  const savedSet = useMemo(
    () => new Set(watchlist.map((row) => row.item_id)),
    [watchlist]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Chronological Schedule
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Calendar
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Track upcoming film and series premieres alongside city events and perk
            deadlines.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter calendar entries"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: "all", label: "All" },
              { id: "release", label: "Releases" },
              { id: "event", label: "Events" },
              { id: "promotion", label: "Perk Deadlines" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                filterKind === tab.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="spotin-card rounded-2xl p-10 text-center text-sm text-[var(--muted)]">
          No scheduled entries for the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => {
            const isSaved = entry.itemId ? savedSet.has(entry.itemId) : false;
            return (
              <article
                key={entry.id}
                className="spotin-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                  <div className="flex w-32 shrink-0 items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 font-mono text-xs font-medium tabular-nums text-[var(--accent)]">
                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden={true} />
                    <span>{formatShortDate(entry.dateValue)}</span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="text-xs text-[var(--muted)]">{entry.subtitle}</p>
                      {entry.verificationStatus && (
                        <VerificationBadge status={entry.verificationStatus} />
                      )}
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[var(--text)]">
                      {entry.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">{entry.detail}</p>
                  </div>
                </div>

                {entry.itemId ? (
                  <button
                    type="button"
                    onClick={() => entry.itemId && onAddToWatchlist(entry.itemId)}
                    disabled={isSaved}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      isSaved
                        ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                        : "bg-[var(--accent)] text-white hover:brightness-110"
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>In Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Save Release</span>
                      </>
                    )}
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
