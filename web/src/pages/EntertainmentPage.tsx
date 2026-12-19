import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  Bookmark,
  Check,
  ExternalLink,
  MapPin,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { PosterArtwork } from "../components/PosterArtwork";
import { PREVIEW_ENTERTAINMENT } from "../data/curatedPreview";
import {
  ANIME_SUB_TAGS,
  LANGUAGE_FILTER_OPTIONS,
  expandTransliteratedTokens,
  matchesIndiaCategory,
  matchesLanguageFilter,
} from "../lib/categories";
import { cacheLiveEntertainmentItem } from "../lib/data/SpotinDataAdapter";
import {
  fetchRegionalSuggestions,
  searchLiveRegionalMedia,
} from "../lib/liveMediaSearch";
import {
  cleanDisplayText,
  formatRating,
  formatShortDate,
  isCleanMediaTitle,
  isSafeHttpsUrl,
} from "../lib/url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  WatchlistRow,
} from "../types/spotin";

interface EntertainmentPageProps {
  items: EntertainmentItemRow[];
  newsFeed?: NewsFeedRow[];
  events?: LocalEventRow[];
  watchlist: WatchlistRow[];
  loading: boolean;
  isFallback?: boolean;
  followAnimeHub?: boolean;
  onToggleFollowAnimeHub?: () => void;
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

function friendlySourceName(source: string): string {
  const lower = source.toLowerCase();
  if (lower === "tvmaze") return "TVmaze";
  if (lower === "anilist") return "AniList";
  if (lower === "manual") return "Spotin Picks";
  return source;
}

function newsMovieToEntertainment(article: NewsFeedRow): EntertainmentItemRow | null {
  const cleanTitle = cleanDisplayText(article.title, 180);
  if (!isCleanMediaTitle(cleanTitle)) return null;
  const cleanSummary = cleanDisplayText(article.summary, 240);
  const releaseDate = article.published_at ? article.published_at.slice(0, 10) : null;
  return {
    $id: `news_movie_${article.$id}`,
    $sequence: article.$sequence ?? "0",
    $createdAt: article.$createdAt,
    $updatedAt: article.$updatedAt,
    $permissions: article.$permissions ?? [],
    $databaseId: article.$databaseId ?? "spotin_db",
    $tableId: "entertainment_items",
    external_id: article.external_id,
    source: article.source_name || "Film News",
    type: "movie",
    title: cleanTitle,
    poster_url: article.image_url ?? null,
    backdrop_url: article.image_url ?? null,
    release_date: releaseDate,
    rating: null,
    genres: ["Movies", article.source_name || "Theatrical"],
    synopsis: cleanSummary || "Latest theatrical update from official film publishers.",
    official_url: article.source_url,
  };
}

export function EntertainmentPage({
  items,
  newsFeed = [],
  events = [],
  watchlist,
  loading,
  isFallback = false,
  followAnimeHub = false,
  onToggleFollowAnimeHub,
  onSearchSubmit,
  onAddToWatchlist,
  onOpenDetail,
}: EntertainmentPageProps) {
  const [searchInput, setSearchInput] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const [selectedAnimeTag, setSelectedAnimeTag] = useState<string>("all");
  const [liveResults, setLiveResults] = useState<EntertainmentItemRow[]>([]);
  const [regionalLiveItems, setRegionalLiveItems] = useState<EntertainmentItemRow[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const [loadingRegional, setLoadingRegional] = useState(false);
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      setSearchingLive(false);
      return;
    }
    const preferred =
      selectedType === "movie" || selectedType === "series" || selectedType === "anime"
        ? selectedType
        : "all";
    const controller = new AbortController();
    let cancelled = false;
    setSearchingLive(true);
    const timer = window.setTimeout(() => {
      searchLiveRegionalMedia(trimmed, preferred, {
        signal: controller.signal,
        onPartial: (rows) => {
          if (!cancelled) setLiveResults(rows);
        },
      })
        .then((rows) => {
          if (!cancelled) setLiveResults(rows);
        })
        .catch(() => {
          if (!cancelled) setLiveResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingLive(false);
        });
    }, 150);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchInput, selectedType]);

  const animeLocalEvents = useMemo(() => {
    const matched = events.filter(
      (evt) =>
        matchesIndiaCategory(evt.category, "Anime & Manga") ||
        (evt.anime_tags && evt.anime_tags.length > 0) ||
        /\b(anime|manga|cosplay|otaku|japanese)\b/i.test(
          `${evt.title} ${evt.category} ${evt.venue}`
        )
    );
    if (selectedAnimeTag === "all") return matched;
    const tagLower = selectedAnimeTag.toLowerCase();
    return matched.filter(
      (evt) =>
        (evt.anime_tags ?? []).some((t) => t.toLowerCase() === tagLower) ||
        `${evt.title} ${evt.category}`
          .toLowerCase()
          .includes(tagLower.split(" ")[0] ?? tagLower)
    );
  }, [events, selectedAnimeTag]);

  // Keep real catalog movies clean and readable; avoid listicles/raw codes in movie cards.
  const enrichedItems = useMemo(() => {
    const merged: EntertainmentItemRow[] = items
      .map((item) => ({
        ...item,
        title: cleanDisplayText(item.title, 180),
        synopsis: cleanDisplayText(item.synopsis, 420) || item.synopsis,
      }))
      .filter((item) => isCleanMediaTitle(item.title));
    const seenTitles = new Set(merged.map((item) => item.title.trim().toLowerCase()));

    // Ensure genuine catalog & regional movie picks stay available even before sync runs.
    const movieCount = merged.filter((item) => item.type.toLowerCase() === "movie").length;
    if (movieCount < 6) {
      for (const pick of PREVIEW_ENTERTAINMENT) {
        if (pick.type.toLowerCase() !== "movie") continue;
        const key = pick.title.trim().toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        merged.push(pick);
      }
    }

    // Keep clean movie headlines available only when the catalog still lacks movie rows.
    if (merged.filter((item) => item.type.toLowerCase() === "movie").length === 0) {
      for (const article of newsFeed) {
        if ((article.category || "").toLowerCase() !== "movie") continue;
        const converted = newsMovieToEntertainment(article);
        if (!converted) continue;
        const key = converted.title.trim().toLowerCase();
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        merged.push(converted);
      }
    }

    for (const live of [...liveResults, ...regionalLiveItems]) {
      const key = `${live.type.toLowerCase()}::${live.title.trim().toLowerCase()}`;
      if (seenTitles.has(live.title.trim().toLowerCase()) || seenTitles.has(key)) continue;
      seenTitles.add(key);
      merged.push(live);
    }

    return merged;
  }, [items, newsFeed, liveResults, regionalLiveItems]);

  const availableGenres = useMemo(() => {
    const genreSet = new Set<string>();
    enrichedItems.forEach((item) => {
      item.genres?.forEach((g) => genreSet.add(g));
    });
    return ["all", ...Array.from(genreSet).sort()];
  }, [enrichedItems]);

  const filteredItems = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    const matched = enrichedItems.filter((item) => {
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
      const matchesLang = matchesLanguageFilter(
        item.language,
        `${item.title} ${(item.genres ?? []).join(" ")} ${item.synopsis ?? ""} ${item.source}`,
        selectedLanguage
      );
      const hay = `${item.title} ${item.language ?? ""} ${(item.genres ?? []).join(" ")} ${item.synopsis ?? ""}`.toLowerCase();
      const matchesQuery =
        !query ||
        query.split(/\s+/).filter(Boolean).every((term) => {
          const expanded = expandTransliteratedTokens(term);
          return expanded.some((tok) => hay.includes(tok));
        });
      return matchesType && matchesGenre && matchesLang && matchesQuery;
    });

    if (selectedType === "schedules") {
      return [...matched].sort((a, b) => {
        const tA = a.release_date ? new Date(a.release_date).getTime() : Number.MAX_SAFE_INTEGER;
        const tB = b.release_date ? new Date(b.release_date).getTime() : Number.MAX_SAFE_INTEGER;
        return tA - tB;
      });
    }
    return matched;
  }, [enrichedItems, searchInput, selectedType, selectedGenre, selectedLanguage, todayDate]);

  // Automatically trigger live keyless regional lookup when fewer than 6 matches exist.
  useEffect(() => {
    if (selectedLanguage === "all") {
      setRegionalLiveItems([]);
      setLoadingRegional(false);
      return;
    }
    const baseCount = items.filter((item) =>
      matchesLanguageFilter(
        item.language,
        `${item.title} ${(item.genres ?? []).join(" ")} ${item.synopsis ?? ""}`,
        selectedLanguage
      )
    ).length;
    if (baseCount >= 6) return;

    const preferred =
      selectedType === "movie" || selectedType === "series" || selectedType === "anime"
        ? selectedType
        : "all";
    let cancelled = false;
    setLoadingRegional(true);
    fetchRegionalSuggestions(selectedLanguage, preferred)
      .then((rows) => {
        if (!cancelled) setRegionalLiveItems(rows);
      })
      .catch(() => {
        if (!cancelled) setRegionalLiveItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRegional(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLanguage, selectedType, items]);

  const popularAcrossIndia = useMemo(() => {
    if (filteredItems.length >= 6) return [];
    const shownIds = new Set(filteredItems.map((i) => i.$id));
    const pool = [...enrichedItems, ...PREVIEW_ENTERTAINMENT].filter(
      (item, idx, arr) =>
        !shownIds.has(item.$id) &&
        arr.findIndex((other) => other.title.toLowerCase() === item.title.toLowerCase()) === idx
    );
    return pool.slice(0, 6);
  }, [filteredItems, enrichedItems]);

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
            Discover &amp; Watch
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Entertainment
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 max-w-2xl text-sm text-[var(--muted)]">
            <span>
              Explore movies, series, anime, documentaries, and upcoming airing dates
              with direct links to official pages.
            </span>
            {isFallback && (
              <span className="text-[11px] font-medium text-[var(--accent)]">
                · Featured picks for you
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
              className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                searchingLive ? "animate-pulse text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
              aria-hidden={true}
            />
            <input
              type="search"
              value={searchInput}
              maxLength={120}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search titles or topics..."
              aria-label="Search entertainment titles"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {searchingLive && (
              <div
                aria-hidden="true"
                className="spotin-shimmer pointer-events-none absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-[var(--accent)]/60"
              />
            )}
          </div>
          <button
            type="submit"
            className="spotin-btn-primary rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-[0.98] whitespace-nowrap shrink-0"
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
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                  active
                    ? "spotin-chip-active"
                    : "spotin-chip-inactive"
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

      {/* Language / Region Filter Row */}
      <div
        role="group"
        aria-label="Filter by language or region"
        className="flex flex-wrap items-center gap-2"
      >
        {LANGUAGE_FILTER_OPTIONS.map((lang) => {
          const active = selectedLanguage === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setSelectedLanguage(lang.code)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                active ? "spotin-chip-active" : "spotin-chip-inactive"
              }`}
            >
              {lang.label}
            </button>
          );
        })}
        {loadingRegional && (
          <span className="text-xs font-medium text-[var(--muted)]">
            Finding regional picks...
          </span>
        )}
      </div>

      {(selectedType === "all" || selectedType === "anime") && (
        <section
          aria-labelledby="anime-hub-heading"
          className="space-y-4 rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-500/12 via-[var(--surface)] to-purple-500/8 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400">
                <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Dedicated Hub</span>
              </div>
              <h2
                id="anime-hub-heading"
                className="font-display text-xl font-bold text-[var(--text)]"
              >
                Anime &amp; Manga Hub
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Explore conventions, cosplay meets, manga exhibitions, merch pop-ups, and watch parties across India.
              </p>
            </div>

            {onToggleFollowAnimeHub && (
              <button
                type="button"
                onClick={onToggleFollowAnimeHub}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  followAnimeHub
                    ? "border-violet-400/60 bg-violet-500/20 text-violet-200"
                    : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-violet-400/50"
                }`}
              >
                {followAnimeHub ? (
                  <BellRing className="h-3.5 w-3.5" aria-hidden={true} />
                ) : (
                  <Bell className="h-3.5 w-3.5" aria-hidden={true} />
                )}
                <span>{followAnimeHub ? "Following" : "Follow Interest"}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedAnimeTag("all")}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                selectedAnimeTag === "all"
                  ? "spotin-chip-active"
                  : "spotin-chip-inactive"
              }`}
            >
              All Hub Topics
            </button>
            {ANIME_SUB_TAGS.map((tag) => {
              const active = selectedAnimeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedAnimeTag(tag)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "spotin-chip-active"
                      : "spotin-chip-inactive"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {animeLocalEvents.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {animeLocalEvents.slice(0, 6).map((evt) => (
                <button
                  key={evt.$id}
                  type="button"
                  onClick={() => onOpenDetail({ kind: "event", data: evt })}
                  className="flex flex-col items-start gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/80 p-3.5 text-left transition hover:border-violet-400/50"
                >
                  <span className="text-[11px] font-semibold text-violet-400">
                    {evt.anime_tags?.[0] ?? evt.category}
                  </span>
                  <span className="line-clamp-1 text-sm font-semibold text-[var(--text)]">
                    {evt.title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                    <MapPin className="h-3 w-3 text-[var(--accent-soft)]" aria-hidden={true} />
                    <span className="truncate">
                      {evt.city} · {formatShortDate(evt.start_date)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              No local meetups match &ldquo;{selectedAnimeTag}&rdquo; yet — try another sub-tag or submit one from Explore Nearby.
            </p>
          )}
        </section>
      )}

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
        searchingLive ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Searching titles">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="spotin-shimmer aspect-[3/4] bg-[var(--surface-elevated)]" />
                <div className="space-y-3 p-5">
                  <div className="spotin-shimmer h-3 w-24 rounded bg-[var(--surface-elevated)]" />
                  <div className="spotin-shimmer h-5 w-3/4 rounded bg-[var(--surface-elevated)]" />
                  <div className="spotin-shimmer h-8 w-full rounded bg-[var(--surface-elevated)]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="spotin-card rounded-2xl p-12 text-center">
            <p className="font-display text-2xl font-semibold text-[var(--text)]">
              No matching titles found
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
              Try another spelling or reset filters to browse all picks.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSelectedType("all");
                setSelectedLanguage("all");
                setSelectedGenre("all");
                setLiveResults([]);
                setRegionalLiveItems([]);
                onSearchSubmit("");
              }}
              className="spotin-btn-primary mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-[0.98]"
            >
              Reset Filters
            </button>
          </div>
        )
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
                className="spotin-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <div className="relative">
                  <PosterArtwork
                    title={item.title}
                    type={item.type}
                    posterUrl={item.poster_url}
                    releaseDate={item.release_date}
                    aspect="portrait"
                  />
                  {typeof item.rating === "number" && (
                    <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                      <Star
                        className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]"
                        aria-hidden={true}
                      />
                      <span>{formatRating(item.rating)}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <span className="capitalize">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{friendlySourceName(item.source)}</span>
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
                      {item.synopsis ?? "Featured pick on Spotin."}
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
                        cacheLiveEntertainmentItem(item);
                        onAddToWatchlist(item.$id);
                      }}
                      disabled={Boolean(savedEntry)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                        savedEntry
                          ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "spotin-btn-primary"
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

      {!loading && popularAcrossIndia.length > 0 && (
        <section aria-labelledby="popular-india-heading" className="space-y-4 border-t border-[var(--border)] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="popular-india-heading"
                className="font-display text-xl font-bold text-[var(--text)]"
              >
                Popular across India
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Trending movies, series, and anime you might enjoy alongside your current filter.
              </p>
            </div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {popularAcrossIndia.map((item) => {
              const savedEntry = watchlistByItemId.get(item.$id);
              const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
              return (
                <article
                  key={`pop_${item.$id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(detailTarget)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(detailTarget);
                    }
                  }}
                  className="spotin-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 active:scale-[0.99]"
                >
                  <div className="relative">
                    <PosterArtwork
                      title={item.title}
                      type={item.type}
                      posterUrl={item.poster_url}
                      releaseDate={item.release_date}
                      aspect="portrait"
                    />
                    {typeof item.rating === "number" && (
                      <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                        <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" aria-hidden={true} />
                        <span>{formatRating(item.rating)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-xs text-[var(--muted)] capitalize">
                        {item.type} · {item.language || friendlySourceName(item.source)}
                      </p>
                      <h3 className="mt-1.5 font-display text-lg font-semibold text-[var(--text)]">
                        {item.title}
                      </h3>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          cacheLiveEntertainmentItem(item);
                          onAddToWatchlist(item.$id);
                        }}
                        disabled={Boolean(savedEntry)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                          savedEntry
                            ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                            : "spotin-btn-primary"
                        }`}
                      >
                        {savedEntry ? <Check className="h-3.5 w-3.5" aria-hidden={true} /> : <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />}
                        <span>{savedEntry ? savedEntry.status : "Save"}</span>
                      </button>
                      <span className="text-xs font-semibold text-[var(--accent-soft)]">
                        Rate &amp; View
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
