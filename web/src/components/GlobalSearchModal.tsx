import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronRight,
  Compass,
  Film,
  Newspaper,
  Search,
  Tag,
  Trophy,
  X,
} from "lucide-react";
import type { DetailModalItem } from "./DetailModal";
import {
  expandTransliteratedTokens,
  matchesDateFilter,
  matchesIndiaCategory,
  parseSmartSearchQuery,
} from "../lib/categories";
import { formatLocalCurrency } from "../lib/currency";
import { cacheLiveEntertainmentItem } from "../lib/data/SpotinDataAdapter";
import { searchLiveRegionalMedia } from "../lib/liveMediaSearch";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
import { formatRating, formatShortDate, isSafeImageSrc } from "../lib/url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SpotinRoute,
  SportsFixture,
} from "../types/spotin";

type SearchScope = "all" | "entertainment" | "nearby" | "news" | "sports";

interface SearchResultEntry {
  id: string;
  scope: Exclude<SearchScope, "all">;
  title: string;
  meta: string;
  subtitle?: string;
  imageUrl?: string | null;
  detail: DetailModalItem;
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  newsFeed: NewsFeedRow[];
  onSelectDetail: (item: DetailModalItem) => void;
  onNavigate: (route: SpotinRoute) => void;
}

const SCOPE_TABS: ReadonlyArray<{ id: SearchScope; label: string }> = [
  { id: "all", label: "All" },
  { id: "entertainment", label: "Entertainment" },
  { id: "nearby", label: "Nearby" },
  { id: "news", label: "Headlines" },
  { id: "sports", label: "Sports" },
];

const SUGGESTED_QUERIES: ReadonlyArray<string> = [
  "free events in Visakhapatnam",
  "anime conventions in Hyderabad",
  "gaming this weekend",
  "concerts near me",
  "Cricket",
];

function getScopeLabel(scope: Exclude<SearchScope, "all">): string {
  switch (scope) {
    case "entertainment":
      return "Watch";
    case "nearby":
      return "Nearby";
    case "news":
      return "News";
    case "sports":
      return "Sports";
  }
}

function ScopeIcon({
  entry,
}: {
  entry: SearchResultEntry;
}) {
  if (entry.detail.kind === "promotion") {
    return <Tag className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />;
  }
  if (entry.scope === "entertainment") {
    return <Film className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />;
  }
  if (entry.scope === "nearby") {
    return <Compass className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />;
  }
  if (entry.scope === "sports") {
    return <Trophy className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />;
  }
  return <Newspaper className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />;
}

export function GlobalSearchModal({
  open,
  onClose,
  entertainment,
  events,
  promotions,
  newsFeed,
  onSelectDetail,
  onNavigate,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [sportsFixtures, setSportsFixtures] = useState<SportsFixture[]>([]);
  const [loadingSports, setLoadingSports] = useState(false);
  const [sportsLoaded, setSportsLoaded] = useState(false);
  const [liveMedia, setLiveMedia] = useState<EntertainmentItemRow[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || sportsLoaded) return;
    let active = true;
    setLoadingSports(true);
    fetchSportsFixtures()
      .then((result) => {
        if (!active) return;
        setSportsFixtures(result.fixtures);
        setSportsLoaded(true);
      })
      .catch(() => {
        if (active) setSportsLoaded(true);
      })
      .finally(() => {
        if (active) setLoadingSports(false);
      });
    return () => {
      active = false;
    };
  }, [open, sportsLoaded]);

  const allEntries = useMemo<SearchResultEntry[]>(() => {
    const entries: SearchResultEntry[] = [];

    const combinedEntertainment: EntertainmentItemRow[] = [...entertainment];
    const seenEntKeys = new Set(
      entertainment.map((it) => `${it.type.toLowerCase()}::${it.title.toLowerCase().trim()}`)
    );
    for (const live of liveMedia) {
      const key = `${live.type.toLowerCase()}::${live.title.toLowerCase().trim()}`;
      if (seenEntKeys.has(key)) continue;
      seenEntKeys.add(key);
      combinedEntertainment.push(live);
    }

    for (const item of combinedEntertainment) {
      const parts: string[] = [
        item.type.charAt(0).toUpperCase() + item.type.slice(1),
      ];
      if (item.language) parts.push(item.language);
      if (item.release_date) parts.push(formatShortDate(item.release_date));
      if (typeof item.rating === "number") {
        parts.push(`${formatRating(item.rating)}/10`);
      }
      entries.push({
        id: `ent-${item.$id}`,
        scope: "entertainment",
        title: item.title,
        meta: parts.join(" · "),
        subtitle: [
          item.language ?? "",
          ...(item.genres ?? []),
          item.synopsis ?? "",
        ]
          .join(" ")
          .trim(),
        imageUrl: item.poster_url ?? null,
        detail: { kind: "entertainment", data: item },
      });
    }

    for (const ev of events) {
      const isSportsEv = ev.category.toLowerCase().includes("sport");
      const feeText =
        typeof ev.entry_fee === "number"
          ? ev.entry_fee === 0
            ? "Free"
            : formatLocalCurrency(ev.entry_fee, ev.city)
          : null;
      const parts = [isSportsEv ? "Sports Event" : "Event", ev.city];
      if (ev.start_date) parts.push(formatShortDate(ev.start_date));
      if (feeText) parts.push(feeText);
      entries.push({
        id: `ev-${ev.$id}`,
        scope: isSportsEv ? "sports" : "nearby",
        title: ev.title,
        meta: parts.join(" · "),
        subtitle: `${ev.venue} ${ev.category} ${ev.address ?? ""} ${ev.organizer_name ?? ""}`.trim(),
        detail: { kind: "event", data: ev },
      });
    }

    for (const promo of promotions) {
      const minText =
        promo.min_bill === 0
          ? "Free"
          : `Min ${formatLocalCurrency(promo.min_bill, promo.city)}`;
      entries.push({
        id: `promo-${promo.$id}`,
        scope: "nearby",
        title: promo.title,
        meta: ["Offer", promo.city, minText].join(" · "),
        subtitle: `${promo.brand} ${promo.benefit_details} ${promo.address ?? ""}`.trim(),
        detail: { kind: "promotion", data: promo },
      });
    }

    for (const article of newsFeed) {
      entries.push({
        id: `news-${article.$id}`,
        scope: "news",
        title: article.title,
        meta: [
          article.source_name || "Headline",
          formatShortDate(article.published_at),
        ].join(" · "),
        subtitle: `${article.category} ${article.summary ?? ""}`.trim(),
        detail: { kind: "news", data: article },
      });
    }

    for (const fixture of sportsFixtures) {
      const statusText =
        fixture.status === "live"
          ? "Live"
          : fixture.status === "completed"
            ? "Final"
            : formatShortDate(fixture.startTimeIso);
      const parts = [fixture.sport, fixture.competition, statusText];
      if (fixture.scoreLabel) parts.push(fixture.scoreLabel);
      entries.push({
        id: `sport-${fixture.id}`,
        scope: "sports",
        title: `${fixture.homeTeam} vs ${fixture.awayTeam}`,
        meta: parts.join(" · "),
        subtitle: `${fixture.venue} ${fixture.sport} ${fixture.competition}`.trim(),
        detail: { kind: "sport", data: fixture },
      });
    }

    return entries;
  }, [entertainment, liveMedia, events, promotions, newsFeed, sportsFixtures]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || (scope !== "all" && scope !== "entertainment")) {
      setLiveMedia([]);
      setLoadingLive(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setLoadingLive(true);
    const timer = window.setTimeout(() => {
      searchLiveRegionalMedia(trimmed, "all", {
        signal: controller.signal,
        onPartial: (rows) => {
          if (!cancelled) setLiveMedia(rows);
        },
      })
        .then((rows) => {
          if (!cancelled) setLiveMedia(rows);
        })
        .catch(() => {
          if (!cancelled) setLiveMedia([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingLive(false);
        });
    }, 150);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, scope]);

  const parsedQuery = useMemo(() => parseSmartSearchQuery(query), [query]);

  const filteredResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const scoped =
      scope === "all"
        ? allEntries
        : allEntries.filter((entry) => entry.scope === scope);

    if (!trimmed) {
      return scoped.slice(0, 12);
    }

    const hasStructuredFilter = Boolean(
      parsedQuery.city ||
        parsedQuery.category ||
        parsedQuery.price ||
        parsedQuery.dateFilter ||
        parsedQuery.mode ||
        parsedQuery.nearMe
    );

    return scoped
      .filter((entry) => {
        const haystack =
          `${entry.title} ${entry.meta} ${entry.subtitle ?? ""}`.toLowerCase();

        if (!hasStructuredFilter) {
          const terms = trimmed.split(/\s+/).filter(Boolean);
          return terms.every((term) => {
            const expanded = expandTransliteratedTokens(term);
            return expanded.some((token) => haystack.includes(token));
          });
        }

        if (parsedQuery.city) {
          const cityLower = parsedQuery.city.toLowerCase();
          const cityMatch =
            (entry.detail.kind === "event" &&
              entry.detail.data.city.toLowerCase().includes(cityLower)) ||
            (entry.detail.kind === "promotion" &&
              entry.detail.data.city.toLowerCase().includes(cityLower)) ||
            haystack.includes(cityLower);
          if (!cityMatch) return false;
        }

        if (parsedQuery.category) {
          if (entry.detail.kind === "event") {
            if (!matchesIndiaCategory(entry.detail.data.category, parsedQuery.category)) {
              return false;
            }
          } else if (entry.detail.kind === "entertainment") {
            const catLower = parsedQuery.category.toLowerCase();
            if (catLower.includes("anime") && entry.detail.data.type !== "anime") {
              return false;
            }
            if (catLower.includes("movie") && entry.detail.data.type !== "movie") {
              return false;
            }
            if (!catLower.includes("anime") && !catLower.includes("movie")) {
              return false;
            }
          } else if (
            !haystack.includes(
              parsedQuery.category.toLowerCase().split(" ")[0] ??
                parsedQuery.category.toLowerCase()
            )
          ) {
            return false;
          }
        }

        if (parsedQuery.price) {
          if (entry.detail.kind === "event") {
            const fee = entry.detail.data.entry_fee ?? 0;
            if (parsedQuery.price === "free" && fee > 0) return false;
            if (parsedQuery.price === "paid" && fee <= 0) return false;
          } else if (entry.detail.kind === "promotion") {
            const min = entry.detail.data.min_bill ?? 0;
            if (parsedQuery.price === "free" && min > 0) return false;
          } else {
            return false;
          }
        }

        if (parsedQuery.dateFilter) {
          const dateVal =
            entry.detail.kind === "event"
              ? entry.detail.data.start_date
              : entry.detail.kind === "sport"
                ? entry.detail.data.startTimeIso
                : entry.detail.kind === "entertainment"
                  ? entry.detail.data.release_date
                  : null;
          if (!matchesDateFilter(dateVal, parsedQuery.dateFilter)) return false;
        }

        if (parsedQuery.mode && entry.detail.kind === "event") {
          const evMode = entry.detail.data.mode ?? "offline";
          if (parsedQuery.mode === "online" && evMode === "offline") return false;
          if (parsedQuery.mode === "offline" && evMode === "online") return false;
        }

        if (parsedQuery.cleanedKeywords.length > 0) {
          return parsedQuery.cleanedKeywords.every((kw) => {
            const expanded = expandTransliteratedTokens(kw);
            return expanded.some((token) => haystack.includes(token));
          });
        }

        return true;
      })
      .slice(0, 24);
  }, [allEntries, query, scope, parsedQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  if (!open) return null;

  const handleOpenEntry = (entry: SearchResultEntry) => {
    if (entry.detail.kind === "entertainment") {
      cacheLiveEntertainmentItem(entry.detail.data);
    }
    onSelectDetail(entry.detail);
    onClose();
  };

  const handleQuickNavigate = (route: SpotinRoute) => {
    onNavigate(route);
    onClose();
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredResults.length === 0 ? 0 : (prev + 1) % filteredResults.length
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredResults.length === 0
          ? 0
          : (prev - 1 + filteredResults.length) % filteredResults.length
      );
    } else if (event.key === "Enter" && filteredResults[activeIndex]) {
      event.preventDefault();
      handleOpenEntry(filteredResults[activeIndex]);
    }
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-start sm:p-6 sm:pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search Spotin"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[78vh] sm:rounded-3xl sm:pb-0">
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />

        {/* Search Input Header */}
        <div className="relative flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 sm:px-5">
          <Search
            className={`h-5 w-5 shrink-0 text-[var(--accent)] transition-opacity ${
              loadingLive ? "animate-pulse" : ""
            }`}
            aria-hidden={true}
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search movies, anime, sports, events, or offers..."
            aria-label="Search movies, anime, sports, events, or offers"
            className="w-full min-w-0 bg-transparent text-base text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none sm:text-[15px]"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" aria-hidden={true} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)] active:scale-[0.97] sm:h-8"
          >
            <span className="sm:hidden">Close</span>
            <span className="hidden sm:inline font-mono">Esc</span>
          </button>
          {loadingLive && (scope === "all" || scope === "entertainment") && (
            <div
              aria-hidden="true"
              className="spotin-shimmer pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--accent)]/60"
            />
          )}
        </div>

        {/* Scope Filter Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] px-4 py-2.5 sm:px-5">
          {SCOPE_TABS.map((tab) => {
            const active = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[32px] ${
                  active
                    ? "spotin-chip-active"
                    : "spotin-chip-inactive"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-2 sm:p-3">
          {!hasQuery && scope === "all" && (
            <div className="mb-3 px-2 pt-1">
              <p className="text-xs font-medium text-[var(--muted)]">
                Quick searches
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--accent)]"
                  >
                    {term}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { route: "entertainment" as const, label: "Entertainment", Icon: Film },
                  { route: "explore" as const, label: "Nearby", Icon: Compass },
                  { route: "sports" as const, label: "Sports", Icon: Trophy },
                  { route: "calendar" as const, label: "Calendar", Icon: Calendar },
                ].map(({ route, label, Icon }) => (
                  <button
                    key={route}
                    type="button"
                    onClick={() => handleQuickNavigate(route)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/50"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden={true} />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasQuery && parsedQuery.chips.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5 px-2 pt-1">
              <span className="text-[11px] font-medium text-[var(--muted)]">
                Filters:
              </span>
              {parsedQuery.chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-md border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}

          <div className="px-2 pb-1.5 pt-1 text-xs font-medium text-[var(--muted)]">
            {hasQuery
              ? `${filteredResults.length} result${filteredResults.length === 1 ? "" : "s"}${
                  loadingLive && (scope === "all" || scope === "entertainment")
                    ? " · Searching live movies, series & anime..."
                    : loadingSports && (scope === "all" || scope === "sports")
                      ? " · Loading live matches..."
                      : ""
                }`
              : scope === "sports" && loadingSports
                ? "Loading live matches..."
                : "Featured right now"}
          </div>

          {filteredResults.length === 0 ? (
            loadingLive && (scope === "all" || scope === "entertainment") ? (
              <div className="space-y-2 px-2 py-2" aria-busy="true" aria-label="Searching live titles">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5"
                  >
                    <div className="spotin-shimmer h-11 w-9 shrink-0 rounded-lg bg-[var(--surface-elevated)]" />
                    <div className="flex-1 space-y-2">
                      <div className="spotin-shimmer h-3.5 w-2/5 rounded-md bg-[var(--surface-elevated)]" />
                      <div className="spotin-shimmer h-2.5 w-3/5 rounded-md bg-[var(--surface-elevated)]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 px-4 py-10 text-center">
                <p className="text-sm font-semibold text-[var(--text)]">
                  No matches found
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Try a natural phrase like &ldquo;free events in Visakhapatnam&rdquo; or pick a suggestion below.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {SUGGESTED_QUERIES.slice(0, 4).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]/60 hover:text-[var(--accent)]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : (
            <ul className="divide-y divide-[var(--border)]/60">
              {filteredResults.map((entry, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleOpenEntry(entry)}
                      className={`flex min-h-[58px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? "bg-[var(--surface-elevated)]"
                          : "hover:bg-[var(--surface-elevated)]/70"
                      }`}
                    >
                      {entry.imageUrl &&
                      isSafeImageSrc(entry.imageUrl) &&
                      !failedImageIds[entry.id] ? (
                        <img
                          src={entry.imageUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImageIds((prev) => ({ ...prev, [entry.id]: true }))
                          }
                          className="h-11 w-9 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--btn-secondary-border)] bg-[var(--btn-secondary-bg)]">
                          <ScopeIcon entry={entry} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--text)]">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--muted)] tabular-nums">
                          <span>{getScopeLabel(entry.scope)}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{entry.meta}</span>
                        </p>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[var(--muted)]"
                        aria-hidden={true}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
