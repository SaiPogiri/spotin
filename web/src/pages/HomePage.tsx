import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  MapPin,
  Moon,
  Navigation,
  Newspaper,
  PartyPopper,
  Share2,
  Smile,
  Sparkles,
  Star,
  Ticket,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { EventMap, type MapPinItem } from "../components/EventMap";
import { PosterArtwork } from "../components/PosterArtwork";
import { VerificationBadge } from "../components/VerificationBadge";
import { formatLocalCurrency } from "../lib/currency";
import { getAllRsvps, getRatingSummary } from "../lib/data/SpotinDataAdapter";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
import {
  buildGoogleMapsDirectionsUrl,
  formatDateTime,
  formatRating,
  formatRelativeTime,
  isSafeImageSrc,
  sanitizeExternalUrl,
  shareSpotinItem,
} from "../lib/url";
import type { CatalogFallbackFlags } from "../services/spotinService";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SportsFixture,
  SpotinRoute,
  WatchlistRow,
} from "../types/spotin";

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
  onOpenSubmitEvent: () => void;
  onOpenDetail: (item: DetailModalItem) => void;
  onNotify?: (message: string) => void;
}

type MoodVibe = "laugh" | "binge" | "weekend" | "free";

const MOOD_OPTIONS: ReadonlyArray<{
  id: MoodVibe;
  label: string;
  subtitle: string;
  Icon: typeof Smile;
}> = [
  { id: "laugh", label: "Need a Laugh", subtitle: "Light & uplifting picks", Icon: Smile },
  { id: "binge", label: "Late Night Binge", subtitle: "Series & anime marathons", Icon: Moon },
  { id: "weekend", label: "Weekend Plans", subtitle: "Events & sports nearby", Icon: PartyPopper },
  { id: "free", label: "Free Tonight", subtitle: "Zero-entry events & perks", Icon: Ticket },
];

const SPOTLIGHT_INTERVAL_MS = 5000;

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
  onOpenSubmitEvent,
  onOpenDetail,
  onNotify,
}: HomePageProps) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  const [selectedMood, setSelectedMood] = useState<MoodVibe>("weekend");
  const [liveSports, setLiveSports] = useState<SportsFixture[]>([]);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const trendingRef = useRef<HTMLDivElement>(null);
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const rsvpMap = useMemo(() => getAllRsvps(), []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const listener = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSportsFixtures().then((res) => {
      if (active) setLiveSports(res.fixtures);
    });
    return () => {
      active = false;
    };
  }, []);

  const heroSlides = useMemo(() => entertainment.slice(0, 5), [entertainment]);
  const safeHeroIndex = heroSlides.length > 0 ? heroIndex % heroSlides.length : 0;
  const heroItem = heroSlides[safeHeroIndex];

  useEffect(() => {
    if (heroSlides.length <= 1 || isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
      setProgressKey((prev) => prev + 1);
    }, SPOTLIGHT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, isPaused, prefersReducedMotion]);

  const goToSlide = (idx: number) => {
    setHeroIndex(idx);
    setProgressKey((prev) => prev + 1);
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    setIsPaused(false);
    if (startX === null || endX === null || heroSlides.length <= 1) return;
    const delta = endX - startX;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) {
      goToSlide((safeHeroIndex + 1) % heroSlides.length);
    } else {
      goToSlide((safeHeroIndex - 1 + heroSlides.length) % heroSlides.length);
    }
  };

  const isSaved = (itemId: string) => watchlist.some((row) => row.item_id === itemId);

  const handleCardKeyDown = (event: React.KeyboardEvent, target: DetailModalItem) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenDetail(target);
    }
  };

  const scrollCarousel = (direction: "prev" | "next") => {
    if (!trendingRef.current) return;
    trendingRef.current.scrollBy({
      left: direction === "next" ? 360 : -360,
      behavior: "smooth",
    });
  };

  // Section 1: Live & Happening Now strip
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

    for (const evt of events.slice(0, 3)) {
      items.push({
        id: `live_evt_${evt.$id}`,
        badge: evt.category === "Sports Events" ? "Local Sports" : "Local Event",
        isLive: evt.start_date.slice(0, 10) === todayDate,
        title: evt.title,
        subtitle: `${evt.city} · ${
          typeof evt.entry_fee === "number"
            ? evt.entry_fee === 0
              ? "Free"
              : formatLocalCurrency(evt.entry_fee, evt.city)
            : evt.venue
        }`,
        target: { kind: "event", data: evt },
      });
    }

    for (const promo of promotions.slice(0, 2)) {
      items.push({
        id: `live_promo_${promo.$id}`,
        badge: "Closing Soon",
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

  // Section 3: Mood / Vibe Picker picks
  const moodPicks = useMemo(() => {
    const picks: Array<{
      id: string;
      eyebrow: string;
      title: string;
      meta: string;
      target: DetailModalItem;
    }> = [];

    if (selectedMood === "laugh") {
      const matched = entertainment.filter((e) =>
        (e.genres ?? []).some((g) => /comedy|slice|family|adventure|light/i.test(g))
      );
      const source = matched.length > 0 ? matched : entertainment;
      source.slice(0, 4).forEach((item) =>
        picks.push({
          id: `mood_${item.$id}`,
          eyebrow: (item.genres ?? [])[0] || item.type,
          title: item.title,
          meta: `Rating ${formatRating(item.rating)} · ${item.type}`,
          target: { kind: "entertainment", data: item },
        })
      );
    } else if (selectedMood === "binge") {
      const matched = entertainment.filter((e) =>
        ["series", "anime"].includes(e.type.toLowerCase())
      );
      const source = matched.length > 0 ? matched : entertainment;
      source.slice(0, 4).forEach((item) =>
        picks.push({
          id: `mood_${item.$id}`,
          eyebrow: item.type === "anime" ? "Anime Marathon" : "Series Binge",
          title: item.title,
          meta: `Rating ${formatRating(item.rating)} · ${(item.genres ?? [])[0] ?? "Top Pick"}`,
          target: { kind: "entertainment", data: item },
        })
      );
    } else if (selectedMood === "weekend") {
      events.slice(0, 4).forEach((evt) =>
        picks.push({
          id: `mood_${evt.$id}`,
          eyebrow: `${evt.category} · ${evt.city}`,
          title: evt.title,
          meta: `${evt.venue} · ${formatDateTime(evt.start_date)}`,
          target: { kind: "event", data: evt },
        })
      );
    } else {
      const freeEvents = events.filter((e) => e.entry_fee === 0);
      freeEvents.slice(0, 2).forEach((evt) =>
        picks.push({
          id: `mood_free_${evt.$id}`,
          eyebrow: `Free Entry · ${evt.city}`,
          title: evt.title,
          meta: evt.venue,
          target: { kind: "event", data: evt },
        })
      );
      const freePromos = promotions.filter((p) => p.min_bill === 0);
      (freePromos.length > 0 ? freePromos : promotions).slice(0, 2).forEach((promo) =>
        picks.push({
          id: `mood_promo_${promo.$id}`,
          eyebrow: promo.min_bill === 0 ? `Free Perk · ${promo.city}` : `Offer · ${promo.city}`,
          title: promo.title,
          meta: promo.brand,
          target: { kind: "promotion", data: promo },
        })
      );
    }

    return picks.slice(0, 4);
  }, [selectedMood, entertainment, events, promotions]);

  // Section 4: Map pins
  const mapItems = useMemo<MapPinItem[]>(() => {
    const eventPins: MapPinItem[] = events.slice(0, 8).map((data) => ({
      kind: "event",
      data,
    }));
    const promoPins: MapPinItem[] = promotions.slice(0, 4).map((data) => ({
      kind: "promotion",
      data,
    }));
    return [...eventPins, ...promoPins];
  }, [events, promotions]);

  const sortedNews = useMemo(() => {
    return [...newsFeed]
      .sort((a, b) => {
        const tA = new Date(a.published_at).getTime() || 0;
        const tB = new Date(b.published_at).getTime() || 0;
        return tB - tA;
      })
      .slice(0, 6);
  }, [newsFeed]);

  const handleShareHero = async (item: EntertainmentItemRow) => {
    const status = await shareSpotinItem({
      id: item.$id,
      title: item.title,
      text: item.synopsis ?? "Discover this on Spotin",
    });
    if (status === "shared") onNotify?.("Shared!");
    else if (status === "copied") onNotify?.("Share link copied to clipboard.");
    else onNotify?.("Could not share right now.");
  };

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
      {/* 1. Live & Happening Now Strip */}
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

      {/* 2. Auto-Sliding Featured Spotlight Carousel */}
      {heroItem ? (
        <section
          aria-label="Featured spotlight"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative min-h-[390px] overflow-hidden rounded-3xl border border-[var(--border)] bg-[#0f1420] shadow-2xl sm:min-h-[500px]"
        >
          {heroBackdrop ? (
            <img
              key={heroItem.$id}
              src={heroBackdrop}
              alt={`${heroItem.title} backdrop`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500"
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

          <div className="relative flex min-h-[390px] flex-col justify-end p-5 pb-14 sm:min-h-[500px] sm:p-10 sm:pb-14 lg:max-w-3xl lg:p-14">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Featured Spotlight</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-3 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                <Star
                  className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]"
                  aria-hidden={true}
                />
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

            <p className="mt-3 max-w-2xl line-clamp-3 text-sm leading-relaxed text-slate-200 sm:mt-4 sm:text-base">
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
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden={true} />
                    <span>Save</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleShareHero(heroItem)}
                aria-label={`Share ${heroItem.title}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-4 py-3 text-sm font-semibold text-white/95 backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:text-white whitespace-nowrap shrink-0"
              >
                <Share2 className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                <span>Share</span>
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
                    onClick={() => goToSlide(idx)}
                    aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                    aria-current={isActive ? "true" : undefined}
                    className={`relative h-2 overflow-hidden rounded-full transition-all duration-300 ${
                      isActive
                        ? "w-10 bg-white/30"
                        : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  >
                    {isActive && (
                      <span
                        key={`${slide.$id}_${progressKey}_${isPaused}`}
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent)]"
                        style={
                          !isPaused && !prefersReducedMotion
                            ? {
                                width: "100%",
                                animation: `spotin-progress ${SPOTLIGHT_INTERVAL_MS}ms linear forwards`,
                              }
                            : { width: "100%" }
                        }
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <style>{`
            @keyframes spotin-progress {
              from { transform: translateX(-100%); }
              to { transform: translateX(0%); }
            }
          `}</style>
        </section>
      ) : null}

      {/* 3. Mood / Vibe Picker */}
      <section aria-labelledby="mood-picker-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="mood-picker-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)]"
            >
              Pick Your Vibe
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Instant recommendations matched to how you feel right now.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Mood and vibe picker"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {MOOD_OPTIONS.map((mood) => {
            const Icon = mood.Icon;
            const active = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedMood(mood.id)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--text)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}
                  aria-hidden={true}
                />
                <span className="mt-2.5 font-display text-sm font-semibold text-[var(--text)]">
                  {mood.label}
                </span>
                <span className="mt-0.5 text-[11px] text-[var(--muted)]">
                  {mood.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {moodPicks.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {moodPicks.map((pick) => (
              <button
                key={pick.id}
                type="button"
                onClick={() => onOpenDetail(pick.target)}
                className="spotin-card flex flex-col items-start justify-between rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5"
              >
                <div>
                  <p className="text-[11px] font-semibold text-[var(--accent)]">
                    {pick.eyebrow}
                  </p>
                  <p className="mt-1 line-clamp-1 font-display text-base font-semibold text-[var(--text)]">
                    {pick.title}
                  </p>
                </div>
                <p className="mt-2 line-clamp-1 text-xs text-[var(--muted)]">{pick.meta}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. Events & Sports Near You Mini-Map Preview */}
      <section aria-labelledby="mini-map-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="mini-map-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Events &amp; Sports Near You
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
              <span>Explore local gatherings, tournaments, and screenings with one-tap navigation.</span>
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
            <span>Explore Map</span>
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <EventMap
              items={mapItems}
              compact
              heightClass="h-[340px]"
              onSelectItem={(pin) => onOpenDetail(pin)}
            />
          </div>

          <div className="flex flex-col gap-3.5 lg:col-span-5">
            {events.slice(0, 3).map((evt) => {
              const rsvp = rsvpMap[evt.$id];
              const goingCount =
                (evt.base_going_count ?? 12) + (rsvp?.status === "going" ? 1 : 0);
              const mapsUrl = buildGoogleMapsDirectionsUrl(
                evt.address ? `${evt.venue}, ${evt.address}, ${evt.city}` : `${evt.venue}, ${evt.city}`,
                evt.lat,
                evt.lng
              );
              return (
                <article
                  key={evt.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail({ kind: "event", data: evt })}
                  onKeyDown={(e) => handleCardKeyDown(e, { kind: "event", data: evt })}
                  className="spotin-card flex flex-1 cursor-pointer flex-col justify-between rounded-2xl p-4 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)]">
                        <span>{evt.category}</span>
                        {evt.is_verified_host && (
                          <BadgeCheck
                            className="h-3.5 w-3.5 text-emerald-400"
                            aria-label="Verified Host"
                          />
                        )}
                      </span>
                      <VerificationBadge status={evt.verification_status} />
                    </div>
                    <h3 className="mt-1.5 line-clamp-1 font-display text-base font-semibold text-[var(--text)]">
                      {evt.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden={true} />
                      <span className="truncate">
                        {evt.venue} · {evt.city}
                      </span>
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-xs">
                    <span className="font-mono tabular-nums text-[var(--muted)]">
                      {goingCount} going ·{" "}
                      {typeof evt.entry_fee === "number"
                        ? evt.entry_fee === 0
                          ? "Free"
                          : formatLocalCurrency(evt.entry_fee, evt.city)
                        : formatDateTime(evt.start_date)}
                    </span>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Navigate</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Trending Movies, Series & Anime */}
      <section aria-labelledby="trending-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="trending-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Trending Movies, Series &amp; Anime
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
              <span>Tap any title for community ratings, reviews, and official links.</span>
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
              onClick={() => scrollCarousel("prev")}
              aria-label="Scroll trending left"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel("next")}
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

        <div
          ref={trendingRef}
          className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {entertainment.slice(0, 12).map((item) => {
            const saved = isSaved(item.$id);
            const targetType =
              item.type.toLowerCase() === "movie"
                ? "movie"
                : item.type.toLowerCase() === "anime"
                  ? "anime"
                  : "series";
            const summary = getRatingSummary(targetType, item.$id);
            const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
            return (
              <article
                key={item.$id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(detailTarget)}
                onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                className="spotin-card group flex w-[235px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:w-[255px]"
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
                    <span>
                      {summary.average ? summary.average.toFixed(1) : formatRating(item.rating)}
                    </span>
                    {summary.count > 0 && (
                      <span className="text-[10px] text-white/75">({summary.count})</span>
                    )}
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
      </section>

      {/* 6. "Organizing an Event?" Spotlight Banner */}
      <section
        aria-labelledby="host-banner-heading"
        className="relative overflow-hidden rounded-3xl border border-[var(--accent)]/30 bg-[var(--surface)] p-6 sm:p-9"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full opacity-20 blur-3xl"
          style={{ background: "var(--accent-gradient)" }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Free for Local Hosts &amp; First-Time Organizers</span>
            </p>
            <h2
              id="host-banner-heading"
              className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
            >
              Hosting an Event or Gathering?
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              From terrace movie nights, picnics, and society potlucks to workshops, game nights,
              and public meetups—host for free with public listings or private invite-only links.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenSubmitEvent}
              className="spotin-btn-primary rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap"
            >
              List Your Event Free
            </button>
            <button
              type="button"
              onClick={() => onNavigate("review")}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60 whitespace-nowrap"
            >
              View Review Queue
            </button>
          </div>
        </div>
      </section>

      {/* 7. Latest News & Updates */}
      {sortedNews.length > 0 && (
        <section aria-labelledby="news-feed-heading" className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="news-feed-heading"
                className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
              >
                Latest News &amp; Updates
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
                <span>Fresh headlines and episode updates from trusted publishers.</span>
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
            {sortedNews.map((item) => {
              const safeSourceUrl = sanitizeExternalUrl(item.source_url);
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
                      ) : (
                        <span className="text-[11px] text-[var(--muted)]">
                          Details from Spotin feed
                        </span>
                      )}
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
