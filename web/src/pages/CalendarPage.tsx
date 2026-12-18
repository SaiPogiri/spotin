import { useMemo, useState } from "react";
import { Bookmark, CalendarDays } from "lucide-react";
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
      <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            Chronological Schedule
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
            Release &amp; Event Calendar
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
            Upcoming film and series premieres alongside city event dates and
            perk expiration deadlines.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter calendar entries"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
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
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterKind === tab.id
                  ? "bg-white text-[#181615] shadow-xs"
                  : "text-[#57524C] hover:text-[#181615]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-10 text-center text-sm text-[#57524C]">
          No scheduled entries for the selected filter.
        </div>
      ) : (
        <div className="divide-y divide-[#E7E2D8] rounded-xl border border-[#E7E2D8] bg-white">
          {entries.map((entry) => {
            const isSaved = entry.itemId ? savedSet.has(entry.itemId) : false;
            return (
              <div
                key={entry.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="flex w-28 shrink-0 items-center gap-2 font-mono text-xs tabular-nums text-[#9A3412]">
                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{formatShortDate(entry.dateValue)}</span>
                  </div>

                  <div>
                    <p className="text-xs text-[#6B645C]">{entry.subtitle}</p>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[#181615]">
                      {entry.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#57524C]">{entry.detail}</p>
                  </div>
                </div>

                {entry.itemId ? (
                  <button
                    type="button"
                    onClick={() => entry.itemId && onAddToWatchlist(entry.itemId)}
                    disabled={isSaved}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSaved
                        ? "border border-[#E7E2D8] bg-[#F3EFE7] text-[#57524C]"
                        : "border border-[#D6CEBE] bg-white text-[#181615] hover:border-[#9A3412] hover:text-[#9A3412]"
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSaved ? "In Watchlist" : "Save Release"}</span>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
