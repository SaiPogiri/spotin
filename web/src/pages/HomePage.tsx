import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  MapPin,
  Newspaper,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { PosterArtwork } from "../components/PosterArtwork";
import { VerificationBadge } from "../components/VerificationBadge";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import { formatLocalCurrency } from "../lib/currency";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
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
  SpotinRoute,
  WatchlistRow,
} from "../types/spotin";

import type { CatalogFallbackFlags } from "../services/spotinService";

interface HomePageProps {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  newsFeed: NewsFeedRow[];
  watchlist: WatchlistRow[];
  loading: boolean;
  fallbackFlags: CatalogFallbackFlags;
  onNavigate: (route: SpotinRoute) => void;
  onAddToWatchlist: (itemId: string) => void;
  onOpenInstall: () => void;
  onOpenDetail: (item: DetailModalItem) => void;
}

type HomeCategoryFilter = "all" | "movie" | "series" | "anime" | "schedules";

const CATEGORY_PILLS: ReadonlyArray<{ id: HomeCategoryFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "series", label: "Series" },
  { id: "anime", label: "Anime" },
  { id: "schedules", label: "Schedules" },
];

export function HomePage({
  entertainment,
  events,
  promotions,
  newsFeed,
  watchlist,
  loading,
  fallbackFlags,
  onNavigate,
  onAddToWatchlist,
  onOpenInstall,
  onOpenDetail,
}: HomePageProps) {
  const [categoryFilter, setCategoryFilter] = useState<HomeCategoryFilter>("all");
  const [heroIndex, setHeroIndex] = useState(0);
  const [liveSports, setLiveSports] = useState<SportsFixture[]>([]);
  const trendingRef = useRef<HTMLDivElement>(null);
  const upcomingRef = useRef<HTMLDivElement>(null);
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    let active = true;
    void fetchSportsFixtures().then((res) => {
      if (active) setLiveSports(res.fixtures);
    });
    return () => {
      active = false;
    };
  }, []);

  const heroSlides = useMemo(() => entertainment.slice(0, 4), [entertainment]);
  const safeHeroIndex = heroSlides.length > 0 ? heroIndex % heroSlides.length : 0;
  const heroItem = heroSlides[safeHeroIndex];

  const trendingItems = useMemo(() => {
    if (categoryFilter === "all" || categoryFilter === "schedules") {
      return entertainment;
    }
    return entertainment.filter(
      (item) => item.type.toLowerCase() === categoryFilter
    );
  }, [entertainment, categoryFilter]);

  const upcomingItems = useMemo(() => {
    const dated = trendingItems.filter((item) => {
      const dateStr = item.release_date?.trim().slice(0, 10);
      return Boolean(dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr >= todayDate);
    });
    const source = dated.length > 0 ? dated : trendingItems;
    return [...source].sort((a, b) => {
      const tA = a.release_date ? new Date(a.release_date).getTime() : Number.MAX_SAFE_INTEGER;
      const tB = b.release_date ? new Date(b.release_date).getTime() : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    });
  }, [trendingItems, todayDate]);

  const filteredNews = useMemo(() => {
    const matches = newsFeed.filter((n) => {
      const cat = n.category.toLowerCase();
      if (categoryFilter === "all") return true;
      if (categoryFilter === "schedules") {
        return n.source_type === "tvmaze" || n.source_type === "anilist" || cat.includes("schedule");
      }
      if (categoryFilter === "movie") {
        return cat === "movie" || cat.includes("movie") || cat.includes("film");
      }
      if (categoryFilter === "anime") {
        return cat === "anime" || cat.includes("anime");
      }
      if (categoryFilter === "series") {
        return (
          cat === "series" ||
          n.source_type === "tvmaze" ||
          cat.includes("tv") ||
          cat.includes("series")
        );
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      const tA = new Date(a.published_at).getTime() || 0;
      const tB = new Date(b.published_at).getTime() || 0;
      return tB - tA;
    });
  }, [newsFeed, categoryFilter]);

  const leadEvent = events[0];
  const sideEvents = events.slice(1, 4);
  const topPromos = promotions.slice(0, 3);

  const isSaved = (itemId: string) => watchlist.some((row) => row.item_id === itemId);

  const handleCardKeyDown = (
    event: React.KeyboardEvent,
    target: DetailModalItem
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenDetail(target);
    }
  };

  const scrollCarousel = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: "prev" | "next"
  ) => {
    if (!ref.current) return;
    const offset = direction === "next" ? 360 : -360;
    ref.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const liveNowItems = useMemo(() => {
    const items: Array<{
      id: string;
      badge: string;
      isLive: boolean;
      title: string;
      subtitle: string;
      target: DetailModalItem;
    }> = [];

    for (const fixture of liveSports
      .filter((f) => f.status === "live" || f.status === "scheduled")
      .slice(0, 3)) {
      items.push({
        id: `live_sport_${fixture.id}`,
        badge: fixture.status === "live" ? "Live Match" : fixture.sport,
        isLive: fixture.status === "live",
        title: `${fixture.homeTeam} vs ${fixture.awayTeam}`,
        subtitle: fixture.scoreLabel || formatDateTime(fixture.startTimeIso),
        target: { kind: "sport", data: fixture },
      });
    }

    for (const ent of entertainment
      .filter((e) => e.release_date?.slice(0, 10) === todayDate)
      .slice(0, 2)) {
      items.push({
        id: `live_ent_${ent.$id}`,
        badge: ent.type === "anime" ? "Airing Today" : "Out Today",
        isLive: true,
        title: ent.title,
        subtitle: ent.genres?.[0] || "Featured release",
        target: { kind: "entertainment", data: ent },
      });
    }

    for (const evt of events.slice(0, 2)) {
      items.push({
        id: `live_evt_${evt.$id}`,
        badge: "Local Event",
        isLive: evt.start_date.slice(0, 10) === todayDate,
        title: evt.title,
        subtitle: evt.city,
        target: { kind: "event", data: evt },
      });
    }

    for (const promo of promotions.slice(0, 2)) {
      items.push({
        id: `live_promo_${promo.$id}`,
        badge: "Offer",
        isLive: false,
        title: promo.title,
        subtitle: `${promo.city} · ${
          promo.min_bill === 0
            ? "Free"
            : `Min ${formatLocalCurrency(promo.min_bill, promo.city)}`
        }`,
        target: { kind: "promotion", data: promo },
      });
    }

    return items.slice(0, 8);
  }, [liveSports, entertainment, events, promotions, todayDate]);

  if (loading && entertainment.length === 0) {
    return (
      <div className="space-y-8 sm:space-y-12">
        <div className="h-[380px] w-full animate-pulse rounded-3xl bg-[var(--surface)] sm:h-[460px]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="aspect-[3/4] animate-pulse rounded-2xl bg-[var(--surface)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const heroBackdrop =
    heroItem?.backdrop_url && isSafeImageSrc(heroItem.backdrop_url)
      ? heroItem.backdrop_url
      : heroItem?.poster_url && isSafeImageSrc(heroItem.poster_url)
        ? heroItem.poster_url
        : null;

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Live & Happening Now Strip */}
      {liveNowItems.length > 0 && (
        <section aria-label="Live and happening now" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-display text-sm font-semibold tracking-tight text-[var(--text)]">
              <span
                aria-hidden="true"
                className="spotin-live-dot inline-block h-2 w-2 rounded-full bg-[var(--accent)]"
              />
              <span>Live &amp; Happening Now</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("sports")}
              className="text-xs font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
            >
              See Sports
            </button>
          </div>

          <div className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
            {liveNowItems.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onOpenDetail(entry.target)}
                className="spotin-card flex w-[235px] shrink-0 snap-start flex-col items-start rounded-2xl px-4 py-3 text-left transition-transform active:scale-[0.98] sm:w-[255px]"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)]">
                  {entry.isLive && (
                    <span
                      aria-hidden="true"
                      className="spotin-live-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <span>{entry.badge}</span>
                </span>
                <span className="mt-1 line-clamp-1 font-display text-sm font-semibold text-[var(--text)]">
                  {entry.title}
                </span>
                <span className="mt-0.5 line-clamp-1 font-mono text-[11px] tabular-nums text-[var(--muted)]">
                  {entry.subtitle}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Hero Spotlight */}
      {heroItem ? (
        <section
          aria-label="Featured spotlight"
          className="relative min-h-[390px] overflow-hidden rounded-3xl border border-[var(--border)] bg-[#0f1420] shadow-2xl sm:min-h-[520px]"
        >
          {heroBackdrop ? (
            <img
              src={heroBackdrop}
              alt={`${heroItem.title} backdrop`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-300"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#161d2e] via-[#0f1420] to-[#07090f]"
            />
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#07090f]/95 via-[#07090f]/74 to-[#07090f]/25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07090f]/95 via-transparent to-[#07090f]/35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
            style={{ background: "var(--accent-gradient)" }}
          />

          <div className="relative flex min-h-[390px] flex-col justify-end p-5 pb-12 sm:min-h-[520px] sm:p-10 lg:max-w-3xl lg:p-14">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Featured Spotlight</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-3 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" aria-hidden={true} />
                <span>{formatRating(heroItem.rating)}</span>
              </span>
              {(heroItem.genres ?? []).slice(0, 3).map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md"
                >
                  {genre}
                </span>
              ))}
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.1] tracking-tight text-white sm:mt-5 sm:text-5xl lg:text-6xl">
              {heroItem.title}
            </h1>

            <p className="mt-3 max-w-2xl line-clamp-3 text-sm leading-relaxed text-slate-200 sm:mt-4 sm:line-clamp-none sm:text-base">
              {heroItem.synopsis ??
                "Featured movies, series, anime, and local picks curated for Spotin."}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3">
              <button
                type="button"
                onClick={() => onOpenDetail({ kind: "entertainment", data: heroItem })}
                className="spotin-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <span>Explore Title</span>
                <ArrowRight className="h-4 w-4" aria-hidden={true} />
              </button>

              <button
                type="button"
                onClick={() => onAddToWatchlist(heroItem.$id)}
                disabled={isSaved(heroItem.$id)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/12 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors duration-150 hover:bg-white/20 disabled:bg-white/10 disabled:text-emerald-300 whitespace-nowrap shrink-0"
              >
                {isSaved(heroItem.$id) ? (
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

              <button
                type="button"
                onClick={onOpenInstall}
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-4 py-2.5 text-xs font-medium text-white/95 backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>
                  {ANDROID_APP_RELEASE.isAvailable
                    ? "Download Android App"
                    : "Android App"}
                </span>
              </button>
            </div>
          </div>

          {heroSlides.length > 1 && (
            <div
              role="group"
              aria-label="Featured slide controls"
              className="absolute bottom-5 right-6 z-10 flex items-center gap-2"
            >
              {heroSlides.map((slide, idx) => {
                const isActive = idx === safeHeroIndex;
                return (
                  <button
                    key={slide.$id}
                    type="button"
                    onClick={() => setHeroIndex(idx)}
                    aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                    aria-current={isActive ? "true" : undefined}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      isActive
                        ? "spotin-accent-bar w-7"
                        : "w-2 bg-white/35 hover:bg-white/65"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Pill-style Category Filter Bar */}
      <div
        role="group"
        aria-label="Filter home discovery"
        className="flex flex-wrap items-center gap-2"
      >
        {CATEGORY_PILLS.map((pill) => {
          const active = categoryFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setCategoryFilter(pill.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Trending Entertainment Carousel */}
      <section aria-labelledby="trending-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="trending-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Trending Entertainment
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
              <span>Tap any card for details, dates, and official links.</span>
              {fallbackFlags.entertainment && (
                <span className="text-[11px] font-medium text-[var(--accent)]">
                  · Featured picks for you
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollCarousel(trendingRef, "prev")}
              aria-label="Scroll trending left"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(trendingRef, "next")}
              aria-label="Scroll trending right"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("entertainment")}
              className="ml-1 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>See all</span>
              <ArrowRight className="h-4 w-4" aria-hidden={true} />
            </button>
          </div>
        </div>

        {trendingItems.length === 0 ? (
          <div className="spotin-card rounded-2xl p-8 text-center text-sm text-[var(--muted)]">
            No titles match this category filter yet.
          </div>
        ) : (
          <div
            ref={trendingRef}
            className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
          >
            {trendingItems.map((item) => {
              const saved = isSaved(item.$id);
              const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
              return (
                <article
                  key={item.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(detailTarget)}
                  onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                  className="spotin-card group flex w-[240px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:w-[260px]"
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
                        className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]"
                        aria-hidden={true}
                      />
                      <span>{formatRating(item.rating)}</span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs text-[var(--muted)]">
                        <span className="capitalize">{item.type}</span>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span>{(item.genres ?? [])[0] ?? "Featured"}</span>
                      </p>
                      <h3 className="mt-1 line-clamp-1 font-display text-lg font-semibold text-[var(--text)]">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToWatchlist(item.$id);
                      }}
                      disabled={saved}
                      className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        saved
                          ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                          : "bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                      }`}
                    >
                      {saved ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>In Watchlist</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Add to Watchlist</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Releases Carousel */}
      <section aria-labelledby="upcoming-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="upcoming-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Upcoming Releases
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Dates from today onward sorted soonest-first across TVmaze schedules, anime, and releases.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollCarousel(upcomingRef, "prev")}
              aria-label="Scroll upcoming left"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(upcomingRef, "next")}
              aria-label="Scroll upcoming right"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="ml-1 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Calendar</span>
              <Calendar className="h-4 w-4" aria-hidden={true} />
            </button>
          </div>
        </div>

        <div
          ref={upcomingRef}
          className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {upcomingItems.map((item) => {
            const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
            return (
              <article
                key={`up_${item.$id}`}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(detailTarget)}
                onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                className="spotin-card group flex w-[calc(100vw-3rem)] max-w-[320px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-2xl hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:w-[360px] sm:max-w-none"
              >
                <div className="w-28 shrink-0">
                  <PosterArtwork
                    title={item.title}
                    type={item.type}
                    posterUrl={item.poster_url}
                    releaseDate={item.release_date}
                    aspect="portrait"
                    className="h-full"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="font-mono text-xs font-medium tabular-nums text-[var(--accent)]">
                      {formatShortDate(item.release_date)}
                    </p>
                    <h3 className="mt-1 line-clamp-1 font-display text-lg font-semibold text-[var(--text)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                      {item.synopsis ?? "Upcoming curated release."}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--muted)]">
                    <span className="capitalize">{item.type}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToWatchlist(item.$id);
                      }}
                      className="font-semibold text-[var(--accent)] hover:underline"
                    >
                      {isSaved(item.$id) ? "Saved" : "Remind me"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Latest News & Live Feed Updates */}
      {filteredNews.length > 0 && (
        <section aria-labelledby="news-feed-heading" className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="news-feed-heading"
                className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
              >
                {categoryFilter === "schedules"
                  ? "TV & Streaming Schedules"
                  : "Latest News & Feed Updates"}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
                <span>
                  Fresh headlines and episode updates from trusted entertainment sources.
                </span>
                {fallbackFlags.newsFeed && (
                  <span className="text-[11px] font-medium text-[var(--accent)]">
                    · Featured picks for you
                  </span>
                )}
              </p>
            </div>
            <span className="hidden items-center gap-1.5 text-xs font-medium text-[var(--muted)] sm:inline-flex shrink-0">
              <Newspaper className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
              <span>Live updates</span>
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredNews.slice(0, 6).map((item) => {
              const safeSourceUrl = isSafeHttpsUrl(item.source_url)
                ? item.source_url
                : null;
              const detailTarget: DetailModalItem = { kind: "news", data: item };
              return (
                <article
                  key={item.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(detailTarget)}
                  onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                  className="spotin-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  {item.image_url && isSafeImageSrc(item.image_url) ? (
                    <div className="relative h-40 overflow-hidden bg-[var(--surface-elevated)]">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                      />
                    </div>
                  ) : null}

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                        <span className="font-semibold text-[var(--accent)] truncate">
                          {item.source_name}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatRelativeTime(item.published_at)}
                        </span>
                      </div>
                      <h3 className="mt-2 line-clamp-2 font-display text-lg font-semibold leading-snug text-[var(--text)]">
                        {item.title}
                      </h3>
                      {item.summary && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                      <span className="text-[var(--muted)]">{item.category}</span>
                      {safeSourceUrl ? (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>Read Source</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Bento Grid: Nearby Events, Offers & Goodies */}
      <section aria-labelledby="bento-local-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="bento-local-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Nearby Events, Offers &amp; Goodies
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
              <span>
                Verified city gatherings and partner perks checked with transparent status labels.
              </span>
              {(fallbackFlags.events || fallbackFlags.promotions) && (
                <span className="text-[11px] font-medium text-[var(--accent)]">
                  · Featured picks for you
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("explore")}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
          >
            <Compass className="h-4 w-4" aria-hidden={true} />
            <span>Explore all</span>
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {leadEvent ? (
            <article
              role="button"
              tabIndex={0}
              onClick={() => onOpenDetail({ kind: "event", data: leadEvent })}
              onKeyDown={(e) =>
                handleCardKeyDown(e, { kind: "event", data: leadEvent })
              }
              className="spotin-card relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:col-span-7 sm:p-8"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full opacity-35 blur-3xl"
                style={{ background: "var(--accent-glow)" }}
              />
              <div className="relative space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    {leadEvent.category} · {leadEvent.city}
                  </span>
                  <VerificationBadge status={leadEvent.verification_status} />
                </div>

                <div>
                  <h3 className="font-display text-2xl font-bold leading-snug text-[var(--text)] sm:text-3xl">
                    {leadEvent.title}
                  </h3>
                  <p className="mt-3 flex items-center gap-2 text-sm text-[var(--muted)]">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden={true} />
                    <span>{leadEvent.venue}</span>
                  </p>
                </div>
              </div>

              <div className="relative mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
                <span className="font-mono text-sm font-medium tabular-nums text-[var(--text)]">
                  {formatDateTime(leadEvent.start_date)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)]">
                  <span>Quick View</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                </span>
              </div>
            </article>
          ) : null}

          <div className="flex flex-col gap-4 lg:col-span-5">
            {sideEvents.map((evt) => {
              const target: DetailModalItem = { kind: "event", data: evt };
              return (
                <article
                  key={evt.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(target)}
                  onKeyDown={(e) => handleCardKeyDown(e, target)}
                  className="spotin-card flex flex-1 cursor-pointer flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[var(--muted)]">
                      {evt.category} · {evt.city}
                    </span>
                    <VerificationBadge status={evt.verification_status} />
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text)]">
                    {evt.title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--muted)]">
                    <span className="truncate">{evt.venue}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatDateTime(evt.start_date)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {topPromos.map((promo) => {
            const target: DetailModalItem = { kind: "promotion", data: promo };
            return (
              <article
                key={promo.$id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(target)}
                onKeyDown={(e) => handleCardKeyDown(e, target)}
                className="spotin-card flex cursor-pointer flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:col-span-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                      <Tag className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                      <span>{promo.brand}</span>
                    </span>
                    <VerificationBadge status={promo.verification_status} />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-[var(--text)]">
                    {promo.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                    {promo.benefit_details}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
                  <span>{promo.city}</span>
                  <span className="font-mono font-medium tabular-nums text-[var(--text)]">
                    {promo.min_bill === 0
                      ? "Free"
                      : `Min ${formatLocalCurrency(promo.min_bill, promo.city)}`}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
