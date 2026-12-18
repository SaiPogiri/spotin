import { useMemo, useState } from "react";
import { Bookmark, Check, ExternalLink, Search, Star } from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { PosterArtwork } from "../components/PosterArtwork";
import { formatRating, isSafeHttpsUrl } from "../lib/url";
import type { EntertainmentItemRow, WatchlistRow } from "../types/spotin";

interface EntertainmentPageProps {
  items: EntertainmentItemRow[];
  watchlist: WatchlistRow[];
  loading: boolean;
  isFallback?: boolean;
  onSearchSubmit: (query: string) => void;
  onAddToWatchlist: (itemId: string) => void;
  onOpenDetail: (item: DetailModalItem) => void;
}

const TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "series", label: "Series" },
  { id: "anime", label: "Anime" },
  { id: "schedules", label: "Schedules" },
  { id: "documentary", label: "Documentaries" },
] as const;

export function EntertainmentPage({
  items,
  watchlist,
  loading,
  isFallback = false,
  onSearchSubmit,
  onAddToWatchlist,
  onOpenDetail,
}: EntertainmentPageProps) {
  const [searchInput, setSearchInput] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const availableGenres = useMemo(() => {
    const genreSet = new Set<string>();
    items.forEach((item) => {
      item.genres?.forEach((g) => genreSet.add(g));
    });
    return ["all", ...Array.from(genreSet).sort()];
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    const matched = items.filter((item) => {
      const releaseDay = item.release_date?.trim().slice(0, 10);
      const isUpcomingSchedule =
        Boolean(releaseDay && /^\d{4}-\d{2}-\d{2}$/.test(releaseDay) && releaseDay >= todayDate) &&
        (item.source.toLowerCase() === "tvmaze" || item.source.toLowerCase() === "anilist");
      const matchesType =
        selectedType === "all" ||
        (selectedType === "schedules"
          ? isUpcomingSchedule
          : item.type.toLowerCase() === selectedType);
      const matchesGenre =
        selectedGenre === "all" ||
        Boolean(item.genres?.some((g) => g === selectedGenre));
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.synopsis ?? "").toLowerCase().includes(query);
      return matchesType && matchesGenre && matchesQuery;
    });

    if (selectedType === "schedules") {
      return [...matched].sort((a, b) => {
        const tA = a.release_date ? new Date(a.release_date).getTime() : Number.MAX_SAFE_INTEGER;
        const tB = b.release_date ? new Date(b.release_date).getTime() : Number.MAX_SAFE_INTEGER;
        return tA - tB;
      });
    }
    return matched;
  }, [items, searchInput, selectedType, selectedGenre, todayDate]);

  const watchlistByItemId = useMemo(() => {
    const map = new Map<string, WatchlistRow>();
    watchlist.forEach((row) => map.set(row.item_id, row));
    return map;
  }, [watchlist]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Catalog Discovery
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Entertainment
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 max-w-2xl text-sm text-[var(--muted)]">
            <span>
              Browse curated metadata across films, series, documentaries, and animation
              with verified HTTPS links to official reference pages.
            </span>
            {isFallback && (
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                Showing curated preview
              </span>
            )}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit(searchInput);
          }}
          className="flex w-full max-w-md items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden={true}
            />
            <input
              type="search"
              value={searchInput}
              maxLength={120}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search titles or synopses..."
              aria-label="Search entertainment titles"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter by format"
          className="flex flex-wrap items-center gap-2"
        >
          {TYPE_FILTERS.map((typeOption) => {
            const active = selectedType === typeOption.id;
            return (
              <button
                key={typeOption.id}
                type="button"
                onClick={() => setSelectedType(typeOption.id)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                }`}
              >
                {typeOption.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="genre-select" className="text-xs font-medium text-[var(--muted)]">
            Genre
          </label>
          <select
            id="genre-select"
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          >
            {availableGenres.map((genre) => (
              <option key={genre} value={genre}>
                {genre === "all" ? "All Genres" : genre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((slot) => (
            <div
              key={slot}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="aspect-[3/4] animate-pulse bg-[var(--surface-elevated)]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-24 animate-pulse rounded bg-[var(--surface-elevated)]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[var(--surface-elevated)]" />
                <div className="h-10 w-full animate-pulse rounded bg-[var(--surface-elevated)]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="spotin-card rounded-2xl p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[var(--text)]">
            No matching titles found
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            Try clearing your search term or switching format filters to see the full
            catalog.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setSelectedType("all");
              setSelectedGenre("all");
              onSearchSubmit("");
            }}
            className="mt-6 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const savedEntry = watchlistByItemId.get(item.$id);
            const hasOfficialUrl = isSafeHttpsUrl(item.official_url);
            const detailTarget: DetailModalItem = { kind: "entertainment", data: item };

            return (
              <article
                key={item.$id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(detailTarget)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(detailTarget);
                  }
                }}
                className="spotin-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <div className="relative">
                  <PosterArtwork
                    title={item.title}
                    type={item.type}
                    posterUrl={item.poster_url}
                    releaseDate={item.release_date}
                    aspect="portrait"
                  />
                  <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                    <Star
                      className="h-3 w-3 fill-amber-400 text-amber-400"
                      aria-hidden={true}
                    />
                    <span>{formatRating(item.rating)}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <span className="capitalize">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.source}</span>
                      {item.release_date && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {item.release_date}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-2 font-display text-xl font-semibold text-[var(--text)]">
                      {item.title}
                    </h2>

                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                      {item.synopsis ?? "No synopsis recorded."}
                    </p>

                    {item.genres && item.genres.length > 0 && (
                      <p className="mt-3 text-xs text-[var(--muted)]">
                        {item.genres.join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToWatchlist(item.$id);
                      }}
                      disabled={Boolean(savedEntry)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                        savedEntry
                          ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                          : "bg-[var(--accent)] text-white hover:brightness-110"
                      }`}
                    >
                      {savedEntry ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden={true} />
                          <span className="capitalize">{savedEntry.status}</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Save</span>
                        </>
                      )}
                    </button>

                    {hasOfficialUrl && item.official_url ? (
                      <a
                        href={item.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--accent)] whitespace-nowrap shrink-0"
                      >
                        <span>Official Page</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
