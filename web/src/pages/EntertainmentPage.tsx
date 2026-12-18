import { useMemo, useState } from "react";
import { Bookmark, Check, ExternalLink, Search } from "lucide-react";
import { PosterArtwork } from "../components/PosterArtwork";
import { formatRating, isSafeHttpUrl } from "../lib/url";
import type { EntertainmentItemRow, WatchlistRow } from "../types/spotin";

interface EntertainmentPageProps {
  items: EntertainmentItemRow[];
  watchlist: WatchlistRow[];
  loading: boolean;
  onSearchSubmit: (query: string) => void;
  onAddToWatchlist: (itemId: string) => void;
}

const TYPE_FILTERS = ["all", "movie", "series", "documentary", "anime"] as const;

export function EntertainmentPage({
  items,
  watchlist,
  loading,
  onSearchSubmit,
  onAddToWatchlist,
}: EntertainmentPageProps) {
  const [searchInput, setSearchInput] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedGenre, setSelectedGenre] = useState<string>("all");

  const availableGenres = useMemo(() => {
    const genreSet = new Set<string>();
    items.forEach((item) => {
      item.genres?.forEach((g) => genreSet.add(g));
    });
    return ["all", ...Array.from(genreSet).sort()];
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    return items.filter((item) => {
      const matchesType =
        selectedType === "all" || item.type.toLowerCase() === selectedType;
      const matchesGenre =
        selectedGenre === "all" ||
        Boolean(item.genres?.some((g) => g === selectedGenre));
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.synopsis ?? "").toLowerCase().includes(query);
      return matchesType && matchesGenre && matchesQuery;
    });
  }, [items, searchInput, selectedType, selectedGenre]);

  const watchlistByItemId = useMemo(() => {
    const map = new Map<string, WatchlistRow>();
    watchlist.forEach((row) => map.set(row.item_id, row));
    return map;
  }, [watchlist]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            Catalog Index
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
            Entertainment Directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
            Browse verified metadata entries across films, series, documentaries, and
            animation with direct links to official reference pages.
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
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B645C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search titles..."
              aria-label="Search entertainment titles"
              className="w-full rounded-lg border border-[#D6CEBE] bg-white py-2 pl-9 pr-3 text-sm text-[#181615] placeholder:text-[#8C847B] focus:border-[#9A3412] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#181615] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#9A3412] whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter by format"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
        >
          {TYPE_FILTERS.map((typeOption) => {
            const active = selectedType === typeOption;
            return (
              <button
                key={typeOption}
                type="button"
                onClick={() => setSelectedType(typeOption)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white text-[#181615] shadow-xs"
                    : "text-[#57524C] hover:text-[#181615]"
                }`}
              >
                {typeOption}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="genre-select" className="text-xs text-[#6B645C]">
            Genre
          </label>
          <select
            id="genre-select"
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#181615] focus:border-[#9A3412] focus:outline-none"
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
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-96 animate-pulse rounded-xl border border-[#E7E2D8] bg-[#F3EFE7]"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-10 text-center">
          <p className="font-display text-xl font-semibold text-[#181615]">
            No matching titles found
          </p>
          <p className="mt-2 text-sm text-[#57524C]">
            Clear your search term or switch format filters to view all catalog titles.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setSelectedType("all");
              setSelectedGenre("all");
              onSearchSubmit("");
            }}
            className="mt-5 rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#181615] hover:border-[#9A3412] hover:text-[#9A3412]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const savedEntry = watchlistByItemId.get(item.$id);
            const hasOfficialUrl = isSafeHttpUrl(item.official_url);

            return (
              <article
                key={item.$id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E7E2D8] bg-white"
              >
                <PosterArtwork
                  title={item.title}
                  type={item.type}
                  posterUrl={item.poster_url}
                  releaseDate={item.release_date}
                  aspect="portrait"
                />

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#6B645C]">
                      <span className="capitalize">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatRating(item.rating)} / 10
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.source}</span>
                    </div>

                    <h2 className="mt-2 font-display text-xl font-semibold text-[#181615]">
                      {item.title}
                    </h2>

                    <p className="mt-2 text-sm leading-relaxed text-[#57524C]">
                      {item.synopsis ?? "No synopsis recorded."}
                    </p>

                    {item.genres && item.genres.length > 0 && (
                      <p className="mt-3 text-xs text-[#6B645C]">
                        {item.genres.join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#F0ECE3] pt-4">
                    <button
                      type="button"
                      onClick={() => onAddToWatchlist(item.$id)}
                      disabled={Boolean(savedEntry)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        savedEntry
                          ? "border border-[#E7E2D8] bg-[#F3EFE7] text-[#14532D]"
                          : "bg-[#9A3412] text-white hover:bg-[#7C2D12]"
                      }`}
                    >
                      {savedEntry ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="capitalize">{savedEntry.status}</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add to Watchlist</span>
                        </>
                      )}
                    </button>

                    {hasOfficialUrl && item.official_url ? (
                      <a
                        href={item.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#57524C] hover:text-[#9A3412] whitespace-nowrap shrink-0"
                      >
                        <span>Official Reference</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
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
