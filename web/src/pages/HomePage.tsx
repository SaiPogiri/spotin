import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Film,
  Flame,
  MapPin,
  Moon,
  Navigation,
  Newspaper,
  PartyPopper,
  Play,
  RefreshCw,
  Share2,
  Smile,
  Sparkles,
  Star,
  Ticket,
  Tv,
  Users,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { EventMap, type MapPinItem } from "../components/EventMap";
import { PosterArtwork } from "../components/PosterArtwork";
import { VerificationBadge } from "../components/VerificationBadge";
import { eventMatchesInterests } from "../lib/categories";
import { formatLocalCurrency } from "../lib/currency";
import {
  getAllRsvps,
  getRatingSummary,
  getWatchedEpisode,
  setEventRsvp,
} from "../lib/data/SpotinDataAdapter";
import type { ActiveLocation } from "../lib/geo";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
import {
  buildGoogleMapsDirectionsUrl,
  cleanDisplayText,
  formatDateTime,
  formatRating,
  formatRelativeTime,
  getEventCountdown,
  isCleanMediaTitle,
  isSafeImageSrc,
  sanitizeExternalUrl,
  shareSpotinItem,
} from "../lib/url";
import type { CatalogFallbackFlags } from "../services/spotinService";
import type {
  EntertainmentItemRow,
  EventRsvpRecord,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  RsvpStatus,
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
  refreshing?: boolean;
  onRefresh?: () => void;
  fallbackFlags: CatalogFallbackFlags;
  userInterests?: string[];
  followAnimeHub?: boolean;
  activeLocation?: ActiveLocation | null;
  onOpenLocationPicker?: () => void;
  onOpenInterestPicker?: () => void;
  onNavigate: (route: SpotinRoute) => void;
  onAddToWatchlist: (itemId: string) => void;
  onOpenInstall: () => void;
  onOpenSubmitEvent: () => void;
  onOpenDetail: (item: DetailModalItem) => void;
  onNotify?: (message: string) => void;
}

type CategoryMoodId =
  | "movies"
  | "anime"
  | "series"
  | "sports"
  | "events"
  | "community"
  | "laugh"
  | "binge"
  | "free";

const QUICK_PILLS: ReadonlyArray<{
  id: CategoryMoodId;
  label: string;
  accent: string;
  Icon: typeof Film;
  route?: SpotinRoute;
}> = [
  { id: "events", label: "Nearby Events", accent: "var(--accent-events)", Icon: PartyPopper, route: "explore" },
  { id: "sports", label: "Live Sports", accent: "var(--accent-live)", Icon: Flame, route: "sports" },
  { id: "movies", label: "Movies", accent: "var(--accent-movies)", Icon: Film, route: "entertainment" },
  { id: "anime", label: "Anime", accent: "var(--accent-anime)", Icon: Sparkles, route: "entertainment" },
  { id: "series", label: "TV Series", accent: "var(--accent-series)", Icon: Tv, route: "entertainment" },
  { id: "community", label: "Groups", accent: "var(--accent-community)", Icon: Users, route: "communities" },
  { id: "laugh", label: "Need a Laugh", accent: "var(--accent-movies)", Icon: Smile },
  { id: "binge", label: "Late Night Binge", accent: "var(--accent-series)", Icon: Moon },
  { id: "free", label: "Free Tonight", accent: "var(--accent-events)", Icon: Ticket },
];

const SPOTLIGHT_INTERVAL_MS = 5000;

function extractYear(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const match = /^(\d{4})/.exec(dateStr.trim());
  return match?.[1] ?? null;
}

function getCategoryAccent(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("sport") || lower.includes("live")) return "var(--accent-live)";
  if (lower.includes("movie") || lower.includes("film")) return "var(--accent-movies)";
  if (lower.includes("anime")) return "var(--accent-anime)";
  if (lower.includes("series") || lower.includes("schedule") || lower.includes("tv")) {
    return "var(--accent-series)";
  }
  if (lower.includes("offer") || lower.includes("event") || lower.includes("local")) {
    return "var(--accent-events)";
  }
  return "var(--accent-community)";
}

export function HomePage({
  entertainment,
  events,
  promotions,
  newsFeed,
  watchlist,
  loading,
  refreshing = false,
  onRefresh,
  userInterests = [],
  followAnimeHub = false,
  activeLocation = null,
  onOpenLocationPicker,
  onNavigate,
  onAddToWatchlist,
  onOpenSubmitEvent,
  onOpenDetail,
  onNotify,
}: HomePageProps) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  const [activePill, setActivePill] = useState<CategoryMoodId>("movies");
  const [liveSports, setLiveSports] = useState<SportsFixture[]>([]);
  const [sportsRefreshing, setSportsRefreshing] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [rsvpMap, setRsvpMap] = useState<Record<string, EventRsvpRecord>>(() => getAllRsvps());
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const [minutesAgo, setMinutesAgo] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const moviesRef = useRef<HTMLDivElement>(null);
  const animeSeriesRef = useRef<HTMLDivElement>(null);
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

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
      if (active) {
        setLiveSports(res.fixtures);
        setLastUpdatedAt(new Date());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loading && entertainment.length > 0) {
      setLastUpdatedAt(new Date());
    }
  }, [loading, entertainment.length, newsFeed.length]);

  useEffect(() => {
    const updateElapsed = () => {
      const diff = Math.max(0, Math.floor((Date.now() - lastUpdatedAt.getTime()) / 60000));
      setMinutesAgo(diff);
    };
    updateElapsed();
    const interval = window.setInterval(updateElapsed, 30000);
    return () => window.clearInterval(interval);
  }, [lastUpdatedAt]);

  const handleManualRefresh = () => {
    if (refreshing || sportsRefreshing) return;
    onRefresh?.();
    setSportsRefreshing(true);
    void fetchSportsFixtures()
      .then((res) => {
        setLiveSports(res.fixtures);
        setLastUpdatedAt(new Date());
        setMinutesAgo(0);
      })
      .finally(() => setSportsRefreshing(false));
    onNotify?.("Refreshed latest updates and live scores.");
  };

  // Build 7-12 curated, non-duplicate spotlight slides mixing movies, anime, series, sports, and events.
  const heroSlides = useMemo(() => {
    const slides: Array<{
      id: string;
      badge: string;
      title: string;
      synopsis: string;
      ratingLabel: string | null;
      chips: string[];
      imageUrl: string | null;
      target: DetailModalItem;
      saveId?: string;
    }> = [];
    const seen = new Set<string>();
    const pushUnique = (entry: (typeof slides)[number]) => {
      const key = entry.title.trim().toLowerCase();
      if (!key || seen.has(key) || slides.length >= 10) return;
      seen.add(key);
      const seenChips = new Set<string>();
      const uniqueChips = entry.chips.filter((c) => {
        const norm = (c ?? "").trim().toLowerCase();
        if (!norm || seenChips.has(norm)) return false;
        seenChips.add(norm);
        return true;
      });
      slides.push({ ...entry, chips: uniqueChips });
    };

    const NEWS_OUTLET_RE = /(variety|deadline|hollywood reporter|indiewire|firstshowing|collider|screen rant|google news)/i;
    const movies = entertainment.filter(
      (e) =>
        e.type.toLowerCase() === "movie" &&
        isCleanMediaTitle(e.title) &&
        !NEWS_OUTLET_RE.test(e.source || "") &&
        !(e.genres ?? []).some((g) => g.toLowerCase() === "film news")
    );
    const anime = entertainment.filter((e) => e.type.toLowerCase() === "anime" && isCleanMediaTitle(e.title));
    const series = entertainment.filter((e) => e.type.toLowerCase() === "series" && isCleanMediaTitle(e.title));

    const maxRounds = 4;
    for (let i = 0; i < maxRounds && slides.length < 10; i++) {
      const m = movies[i];
      if (m) {
        pushUnique({
          id: m.$id,
          badge: "Trending Movie",
          title: cleanDisplayText(m.title, 100),
          synopsis: cleanDisplayText(m.synopsis, 180) || "Discover ratings, reviews, and official details on Spotin.",
          ratingLabel: formatRating(m.rating),
          chips: (m.genres ?? []).slice(0, 2),
          imageUrl: m.backdrop_url || m.poster_url || null,
          target: { kind: "entertainment", data: m },
          saveId: m.$id,
        });
      }
      const a = anime[i];
      if (a) {
        pushUnique({
          id: a.$id,
          badge: "Airing Anime",
          title: cleanDisplayText(a.title, 100),
          synopsis: cleanDisplayText(a.synopsis, 180) || "Track upcoming episodes and fan discussions.",
          ratingLabel: formatRating(a.rating),
          chips: (a.genres ?? []).slice(0, 2),
          imageUrl: a.backdrop_url || a.poster_url || null,
          target: { kind: "entertainment", data: a },
          saveId: a.$id,
        });
      }
      const s = series[i];
      if (s) {
        pushUnique({
          id: s.$id,
          badge: "Series Spotlight",
          title: cleanDisplayText(s.title, 100),
          synopsis: cleanDisplayText(s.synopsis, 180) || "New episodes and community ratings on Spotin.",
          ratingLabel: formatRating(s.rating),
          chips: (s.genres ?? []).slice(0, 2),
          imageUrl: s.backdrop_url || s.poster_url || null,
          target: { kind: "entertainment", data: s },
          saveId: s.$id,
        });
      }
      const ev = events[i];
      if (ev) {
        pushUnique({
          id: ev.$id,
          badge: ev.category,
          title: cleanDisplayText(ev.title, 100),
          synopsis: `${ev.venue}, ${ev.city} · ${ev.entry_fee === 0 ? "Free Entry" : "Check details"}`,
          ratingLabel: null,
          chips: [ev.city, ev.mode === "online" ? "Online" : "In Person"],
          imageUrl: null,
          target: { kind: "event", data: ev },
        });
      }
      const sp = liveSports[i];
      if (sp) {
        pushUnique({
          id: sp.id,
          badge: sp.status === "live" ? "Live Sports" : sp.sport,
          title: `${sp.homeTeam} vs ${sp.awayTeam}`,
          synopsis: sp.scoreLabel || formatDateTime(sp.startTimeIso),
          ratingLabel: null,
          chips: [sp.sport, sp.status === "live" ? "Live Now" : "Upcoming"],
          imageUrl: null,
          target: { kind: "sport", data: sp },
        });
      }
    }

    return slides;
  }, [entertainment, events, liveSports]);
  const safeHeroIndex = heroSlides.length > 0 ? heroIndex % heroSlides.length : 0;
  const heroItem = heroSlides[safeHeroIndex];

  useEffect(() => {
    if (heroSlides.length <= 1 || isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
      setProgressKey((prev) => prev + 1);
    }, SPOTLIGHT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, isPaused, prefersReducedMotion, progressKey]);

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
    if (delta < 0) goToSlide((safeHeroIndex + 1) % heroSlides.length);
    else goToSlide((safeHeroIndex - 1 + heroSlides.length) % heroSlides.length);
  };

  const isSaved = (itemId: string) => watchlist.some((row) => row.item_id === itemId);

  const handleCardKeyDown = (event: React.KeyboardEvent, target: DetailModalItem) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenDetail(target);
    }
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, direction: "prev" | "next") => {
    if (!ref.current) return;
    ref.current.scrollBy({
      left: direction === "next" ? 360 : -360,
      behavior: "smooth",
    });
  };

  const handleToggleRsvp = (eventId: string, desired: RsvpStatus) => {
    const current = rsvpMap[eventId]?.status ?? "none";
    const nextStatus: RsvpStatus = current === desired ? "none" : desired;
    const updated = setEventRsvp(eventId, nextStatus);
    setRsvpMap((prev) => ({ ...prev, [eventId]: updated }));
    if (nextStatus === "going") onNotify?.("Marked as Going!");
    else if (nextStatus === "interested") onNotify?.("Saved as Interested.");
    else onNotify?.("RSVP removed.");
  };

  // 1. Compact Live Ticker Strip items
  const liveTickerItems = useMemo(() => {
    const items: Array<{
      id: string;
      badge: string;
      accent: string;
      isLive: boolean;
      title: string;
      meta: string;
      target: DetailModalItem;
    }> = [];

    for (const fixture of liveSports
      .filter((f) => f.status === "live" || f.status === "scheduled")
      .slice(0, 3)) {
      items.push({
        id: `tick_sport_${fixture.id}`,
        badge: fixture.status === "live" ? "LIVE" : fixture.sport,
        accent: "var(--accent-live)",
        isLive: fixture.status === "live",
        title: `${fixture.homeTeam} vs ${fixture.awayTeam}`,
        meta: fixture.scoreLabel || formatDateTime(fixture.startTimeIso),
        target: { kind: "sport", data: fixture },
      });
    }

    for (const ent of entertainment
      .filter((e) => e.release_date?.slice(0, 10) === todayDate)
      .slice(0, 2)) {
      const isAnime = ent.type.toLowerCase() === "anime";
      items.push({
        id: `tick_ent_${ent.$id}`,
        badge: isAnime ? "Airing Today" : "New Today",
        accent: isAnime ? "var(--accent-anime)" : "var(--accent-series)",
        isLive: true,
        title: ent.title,
        meta: ent.genres?.[0] || "Streaming now",
        target: { kind: "entertainment", data: ent },
      });
    }

    for (const promo of promotions.slice(0, 2)) {
      items.push({
        id: `tick_promo_${promo.$id}`,
        badge: "Closing Soon",
        accent: "var(--accent-events)",
        isLive: false,
        title: promo.title,
        meta: `${promo.city} · ${
          promo.min_bill === 0
            ? "Free"
            : `Min ${formatLocalCurrency(promo.min_bill, promo.city)}`
        }`,
        target: { kind: "promotion", data: promo },
      });
    }

    const spotlightEventIds = new Set(events.slice(0, 3).map((e) => e.$id));
    for (const evt of events
      .filter((e) => !spotlightEventIds.has(e.$id))
      .slice(0, 2)) {
      const isSports = evt.category.toLowerCase().includes("sport");
      items.push({
        id: `tick_evt_${evt.$id}`,
        badge: isSports ? "Sports Event" : "Nearby",
        accent: isSports ? "var(--accent-live)" : "var(--accent-events)",
        isLive: evt.start_date.slice(0, 10) === todayDate,
        title: evt.title,
        meta: evt.city,
        target: { kind: "event", data: evt },
      });
    }

    return items.slice(0, 8);
  }, [liveSports, entertainment, events, promotions, todayDate]);

  // Split entertainment cleanly into Movies vs Anime & Series
  const movieItems = useMemo(() => {
    const movies = entertainment.filter((item) => item.type.toLowerCase() === "movie");
    return (movies.length > 0 ? movies : entertainment).slice(0, 12);
  }, [entertainment]);

  const animeAndSeriesItems = useMemo(() => {
    const shows = entertainment.filter((item) =>
      ["anime", "series"].includes(item.type.toLowerCase())
    );
    return (shows.length > 0 ? shows : entertainment).slice(0, 12);
  }, [entertainment]);

  // Quick mood/filter preview when user taps non-nav mood pill
  const moodInlinePicks = useMemo(() => {
    if (activePill !== "laugh" && activePill !== "binge" && activePill !== "free") {
      return [];
    }
    const picks: Array<{
      id: string;
      tag: string;
      accent: string;
      title: string;
      meta: string;
      target: DetailModalItem;
    }> = [];

    if (activePill === "laugh") {
      const matched = entertainment.filter((e) =>
        (e.genres ?? []).some((g) => /comedy|slice|family|adventure|light/i.test(g))
      );
      (matched.length > 0 ? matched : entertainment).slice(0, 4).forEach((item) =>
        picks.push({
          id: `mood_${item.$id}`,
          tag: (item.genres ?? [])[0] || item.type,
          accent: "var(--accent-movies)",
          title: item.title,
          meta: `★ ${formatRating(item.rating)} · ${item.type}`,
          target: { kind: "entertainment", data: item },
        })
      );
    } else if (activePill === "binge") {
      const matched = entertainment.filter((e) =>
        ["series", "anime"].includes(e.type.toLowerCase())
      );
      (matched.length > 0 ? matched : entertainment).slice(0, 4).forEach((item) => {
        const isAnime = item.type.toLowerCase() === "anime";
        picks.push({
          id: `mood_${item.$id}`,
          tag: isAnime ? "Anime Binge" : "Series Binge",
          accent: isAnime ? "var(--accent-anime)" : "var(--accent-series)",
          title: item.title,
          meta: `★ ${formatRating(item.rating)} · ${(item.genres ?? [])[0] ?? "Top Pick"}`,
          target: { kind: "entertainment", data: item },
        });
      });
    } else {
      const freeEvents = events.filter((e) => e.entry_fee === 0);
      freeEvents.slice(0, 2).forEach((evt) =>
        picks.push({
          id: `mood_evt_${evt.$id}`,
          tag: `Free · ${evt.city}`,
          accent: "var(--accent-events)",
          title: evt.title,
          meta: evt.venue,
          target: { kind: "event", data: evt },
        })
      );
      const freePromos = promotions.filter((p) => p.min_bill === 0);
      (freePromos.length > 0 ? freePromos : promotions).slice(0, 2).forEach((promo) =>
        picks.push({
          id: `mood_promo_${promo.$id}`,
          tag: promo.min_bill === 0 ? `Free Perk · ${promo.city}` : `Offer · ${promo.city}`,
          accent: "var(--accent-community)",
          title: promo.title,
          meta: promo.brand,
          target: { kind: "promotion", data: promo },
        })
      );
    }

    return picks.slice(0, 4);
  }, [activePill, entertainment, events, promotions]);

  const prioritizedEvents = useMemo(() => {
    if (userInterests.length === 0 && !followAnimeHub) return events;
    return [...events].sort((a, b) => {
      const aMatch = eventMatchesInterests(a, userInterests, followAnimeHub) ? 1 : 0;
      const bMatch = eventMatchesInterests(b, userInterests, followAnimeHub) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [events, userInterests, followAnimeHub]);

  const mapItems = useMemo<MapPinItem[]>(() => {
    const eventPins: MapPinItem[] = prioritizedEvents
      .slice(0, 8)
      .map((data) => ({ kind: "event", data }));
    const promoPins: MapPinItem[] = promotions.slice(0, 4).map((data) => ({
      kind: "promotion",
      data,
    }));
    return [...eventPins, ...promoPins];
  }, [prioritizedEvents, promotions]);

  const sortedNews = useMemo(() => {
    return [...newsFeed]
      .sort((a, b) => {
        const tA = new Date(a.published_at).getTime() || 0;
        const tB = new Date(b.published_at).getTime() || 0;
        return tB - tA;
      })
      .slice(0, 6);
  }, [newsFeed]);

  const handleShareHero = async (slide: (typeof heroSlides)[number]) => {
    const status = await shareSpotinItem({
      id: slide.id,
      title: slide.title,
      text: slide.synopsis || "Discover. Rate. Gather. on Spotin",
    });
    if (status === "shared") onNotify?.("Shared!");
    else if (status === "copied") onNotify?.("Share link copied to clipboard.");
    else onNotify?.("Could not share right now.");
  };

  if (loading && entertainment.length === 0) {
    return (
      <div className="space-y-10 sm:space-y-12">
        <div className="spotin-shimmer h-11 w-full rounded-2xl border border-[var(--border)]" />
        <div className="spotin-shimmer h-[360px] w-full rounded-3xl border border-[var(--border)] sm:h-[460px]" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="spotin-shimmer aspect-[3/4] rounded-2xl border border-[var(--border)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const heroBackdrop =
    heroItem?.imageUrl && isSafeImageSrc(heroItem.imageUrl) ? heroItem.imageUrl : null;

  const updatedLabel = minutesAgo === 0 ? "Updated just now" : `Updated ${minutesAgo} min ago`;

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 1. Compact Live Now Strip */}
      {liveTickerItems.length > 0 && (
        <section aria-label="Live now" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--text)] whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="spotin-live-dot inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--accent-live)" }}
                />
                <span>Live Now</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[var(--muted)] whitespace-nowrap">
                <Clock className="h-2.5 w-2.5" aria-hidden={true} />
                <span>{updatedLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenLocationPicker ? onOpenLocationPicker() : onNavigate("explore")
                }
                title="Pick city or use your location"
                aria-label={`Location: ${activeLocation?.label ?? "India"}. Tap to change`}
                className={`inline-flex max-w-[180px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeLocation?.isDetected
                    ? "border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--text)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]/60"
                }`}
              >
                <MapPin className="h-3 w-3 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
                <span className="truncate">{activeLocation?.label ?? "India"}</span>
              </button>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing || sportsRefreshing}
                aria-label="Refresh latest updates and live scores"
                title="Refresh latest updates"
                className="spotin-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--text)] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing || sportsRefreshing ? "animate-spin text-[var(--accent-soft)]" : ""}`}
                  aria-hidden={true}
                />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("sports")}
                className="text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
                style={{ color: "var(--accent-live)" }}
              >
                Live Scores
              </button>
            </div>
          </div>

          <div className="no-scrollbar momentum-scroll flex snap-x snap-mandatory items-center gap-2.5 overflow-x-auto pb-1">
            {liveTickerItems.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onOpenDetail(entry.target)}
                className="spotin-card flex shrink-0 snap-start items-center gap-2.5 rounded-full px-3.5 py-2 text-left active:scale-[0.98]"
              >
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wide uppercase whitespace-nowrap"
                  style={{ color: entry.accent }}
                >
                  {entry.isLive && (
                    <span
                      aria-hidden="true"
                      className="spotin-live-dot inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: entry.accent }}
                    />
                  )}
                  <span>{entry.badge}</span>
                </span>
                <span className="max-w-[170px] truncate text-xs font-semibold text-[var(--text)]">
                  {entry.title}
                </span>
                <span className="hidden font-mono text-[11px] tabular-nums text-[var(--muted)] sm:inline whitespace-nowrap">
                  {entry.meta}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 2. Auto-Sliding Featured Spotlight */}
      {heroItem ? (
        <section
          aria-label="Featured spotlight"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative aspect-[16/11] max-h-[500px] min-h-[340px] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[#140e24] shadow-2xl sm:aspect-[21/9]"
        >
          {heroBackdrop ? (
            <img
              key={heroItem.id}
              src={heroBackdrop}
              alt={`${heroItem.title} backdrop`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#1c1433] via-[#140e24] to-[#0b0714]"
            />
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0b0714]/95 via-[#0b0714]/70 to-[#0b0714]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0b0714]/95 via-transparent to-[#0b0714]/25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
            style={{ background: "var(--accent-gradient)" }}
          />
          <div
            aria-hidden="true"
            className="spotin-accent-bar absolute inset-x-0 top-0 h-[3px] opacity-90"
          />

          <div className="relative flex h-full flex-col justify-end p-5 pb-16 sm:p-10 sm:pb-12 lg:max-w-3xl lg:p-12">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ background: "var(--accent-gradient)" }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                <span>{heroItem.badge}</span>
              </span>
              {heroItem.ratingLabel && heroItem.ratingLabel !== "—" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white backdrop-blur-md">
                  <Star
                    className="h-3.5 w-3.5"
                    style={{ color: "var(--accent-movies)", fill: "var(--accent-movies)" }}
                    aria-hidden={true}
                  />
                  <span>{heroItem.ratingLabel}</span>
                </span>
              )}
              {heroItem.chips.map((chip, chipIdx) => (
                <span
                  key={`${heroItem.id}-${chip}-${chipIdx}`}
                  className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-md"
                >
                  {chip}
                </span>
              ))}
            </div>

            <h1 className="mt-3.5 font-display text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
              {heroItem.title}
            </h1>

            <p className="mt-2.5 max-w-2xl line-clamp-2 text-sm leading-relaxed text-slate-200 sm:text-base">
              {heroItem.synopsis}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6">
              <button
                type="button"
                onClick={() => onOpenDetail(heroItem.target)}
                className="spotin-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0"
              >
                <span>Explore</span>
                <ArrowRight className="h-4 w-4" aria-hidden={true} />
              </button>

              {heroItem.saveId && (
                <button
                  type="button"
                  onClick={() => heroItem.saveId && onAddToWatchlist(heroItem.saveId)}
                  disabled={isSaved(heroItem.saveId)}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/12 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 disabled:text-emerald-300 whitespace-nowrap shrink-0"
                >
                  {isSaved(heroItem.saveId) ? (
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
              )}

              <button
                type="button"
                onClick={() => void handleShareHero(heroItem)}
                aria-label={`Share ${heroItem.title}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-4 py-2.5 text-sm font-semibold text-white/95 backdrop-blur-md transition-colors hover:border-[var(--accent)] whitespace-nowrap shrink-0"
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
              className="absolute bottom-3.5 left-5 right-5 z-10 flex items-center justify-between gap-2 sm:bottom-5 sm:left-auto sm:right-6 sm:justify-end"
            >
              <button
                type="button"
                onClick={() => goToSlide((safeHeroIndex - 1 + heroSlides.length) % heroSlides.length)}
                aria-label="Previous slide"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/90 backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:bg-black/70 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden={true} />
              </button>

              <div className="flex items-center gap-0.5 rounded-full border border-white/15 bg-black/40 px-2 py-1 backdrop-blur-md">
                {heroSlides.map((slide, idx) => {
                  const isActive = idx === safeHeroIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goToSlide(idx)}
                      aria-label={`Show slide: ${slide.title}`}
                      aria-current={isActive ? "true" : undefined}
                      className="group flex h-5 items-center justify-center px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-full"
                    >
                      <span
                        className={`relative block h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                          isActive
                            ? "w-7 bg-white/30"
                            : "w-2 bg-white/45 group-hover:bg-white/85"
                        }`}
                      >
                        {isActive && (
                          <span
                            key={`${slide.id}_${progressKey}_${isPaused}`}
                            aria-hidden="true"
                            className="spotin-accent-bar absolute inset-y-0 left-0 rounded-full"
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
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => goToSlide((safeHeroIndex + 1) % heroSlides.length)}
                aria-label="Next slide"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/90 backdrop-blur-md transition-colors hover:border-[var(--accent)] hover:bg-black/70 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" aria-hidden={true} />
              </button>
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

      {/* 3. Quick Category & Mood Bar */}
      <section aria-label="Quick categories and moods" className="space-y-4">
        <div className="no-scrollbar momentum-scroll flex items-center gap-2.5 overflow-x-auto pb-1">
          {QUICK_PILLS.map((pill) => {
            const Icon = pill.Icon;
            const active = activePill === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActivePill(pill.id);
                  if (pill.route) onNavigate(pill.route);
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all hover:-translate-y-0.5 active:scale-[0.98] whitespace-nowrap"
                style={{
                  borderColor: active
                    ? pill.accent
                    : "var(--border)",
                  backgroundColor: active
                    ? `color-mix(in srgb, ${pill.accent} 16%, var(--surface))`
                    : "var(--surface)",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: pill.accent }}
                  aria-hidden={true}
                />
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        {moodInlinePicks.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {moodInlinePicks.map((pick) => (
              <button
                key={pick.id}
                type="button"
                onClick={() => onOpenDetail(pick.target)}
                className="spotin-card flex flex-col items-start justify-between rounded-2xl p-4 text-left"
              >
                <div>
                  <p className="text-[11px] font-bold" style={{ color: pick.accent }}>
                    {pick.tag}
                  </p>
                  <p className="mt-1 line-clamp-1 font-display text-sm font-semibold text-[var(--text)]">
                    {pick.title}
                  </p>
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs text-[var(--muted)]">{pick.meta}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. Movies Row (Amber Accent) */}
      <section aria-labelledby="movies-row-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-movies) 40%, transparent)",
                backgroundColor: "color-mix(in srgb, var(--accent-movies) 14%, transparent)",
              }}
            >
              <Film
                className="h-4 w-4"
                style={{ color: "var(--accent-movies)" }}
                aria-hidden={true}
              />
            </span>
            <div>
              <h2
                id="movies-row-heading"
                className="font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl"
              >
                Movies Spotlight
              </h2>
              <p className="text-xs text-[var(--muted)] sm:text-sm">
                Latest releases, film picks, ratings, and community reviews.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollRow(moviesRef, "prev")}
              aria-label="Scroll movies left"
              className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent-movies)] sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(moviesRef, "next")}
              aria-label="Scroll movies right"
              className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent-movies)] sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("entertainment")}
              className="ml-1 inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap"
              style={{ color: "var(--accent-movies)" }}
            >
              <span>See all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
            </button>
          </div>
        </div>

        <div
          ref={moviesRef}
          className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
        >
          {movieItems.map((item) => {
            const saved = isSaved(item.$id);
            const summary = getRatingSummary("movie", item.$id);
            const year = extractYear(item.release_date);
            const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
            return (
              <article
                key={item.$id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(detailTarget)}
                onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                className="spotin-card group flex w-[210px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-[235px]"
              >
                <div className="relative">
                  <PosterArtwork
                    title={item.title}
                    type={item.type}
                    posterUrl={item.poster_url}
                    releaseDate={item.release_date}
                    aspect="portrait"
                  />
                  <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-black/70 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-white backdrop-blur-md">
                    <Star
                      className="h-3 w-3"
                      style={{ color: "var(--accent-movies)", fill: "var(--accent-movies)" }}
                      aria-hidden={true}
                    />
                    <span>
                      {summary.average ? summary.average.toFixed(1) : formatRating(item.rating)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold" style={{ color: "var(--accent-movies)" }}>
                        {year ?? "Movie"}
                      </span>
                      <span className="font-mono tabular-nums text-[var(--muted)]">
                        {summary.count > 0 ? `${summary.count} reviews` : (item.genres ?? [])[0] ?? "Film"}
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--text)]">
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
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-[11px] font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent-movies)] disabled:text-emerald-400"
                  >
                    {saved ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>In Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Save Movie</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. Anime & Series Row (Magenta / Indigo Accents) */}
      <section aria-labelledby="anime-series-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-anime) 40%, transparent)",
                backgroundColor: "color-mix(in srgb, var(--accent-anime) 14%, transparent)",
              }}
            >
              <Tv
                className="h-4 w-4"
                style={{ color: "var(--accent-anime)" }}
                aria-hidden={true}
              />
            </span>
            <div>
              <h2
                id="anime-series-heading"
                className="font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl"
              >
                Anime &amp; Series
              </h2>
              <p className="text-xs text-[var(--muted)] sm:text-sm">
                Currently airing episodes, seasonal anime, and quick episode check-ins.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollRow(animeSeriesRef, "prev")}
              aria-label="Scroll anime and series left"
              className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent-anime)] sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(animeSeriesRef, "next")}
              aria-label="Scroll anime and series right"
              className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent-anime)] sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="ml-1 inline-flex items-center gap-1 text-xs font-semibold hover:underline whitespace-nowrap"
              style={{ color: "var(--accent-anime)" }}
            >
              <span>Schedule</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
            </button>
          </div>
        </div>

        <div
          ref={animeSeriesRef}
          className="no-scrollbar momentum-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
        >
          {animeAndSeriesItems.map((item) => {
            const isAnime = item.type.toLowerCase() === "anime";
            const accent = isAnime ? "var(--accent-anime)" : "var(--accent-series)";
            const airingToday = item.release_date?.slice(0, 10) === todayDate;
            const watchedEp = getWatchedEpisode(item.$id);
            const summary = getRatingSummary(isAnime ? "anime" : "series", item.$id);
            const detailTarget: DetailModalItem = { kind: "entertainment", data: item };
            return (
              <article
                key={item.$id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(detailTarget)}
                onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                className="spotin-card group flex w-[210px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl sm:w-[235px]"
              >
                <div className="relative">
                  <PosterArtwork
                    title={item.title}
                    type={item.type}
                    posterUrl={item.poster_url}
                    releaseDate={item.release_date}
                    aspect="portrait"
                  />
                  <span
                    className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-md"
                    style={{ borderWidth: 1, borderColor: accent }}
                  >
                    {airingToday && (
                      <span
                        aria-hidden="true"
                        className="spotin-live-dot h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                    )}
                    <span style={{ color: accent }}>
                      {airingToday ? "Airing" : isAnime ? "Anime" : "Series"}
                    </span>
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[var(--text)]">
                        <Star
                          className="h-3 w-3"
                          style={{ color: accent, fill: accent }}
                          aria-hidden={true}
                        />
                        <span>
                          {summary.average ? summary.average.toFixed(1) : formatRating(item.rating)}
                        </span>
                      </span>
                      <span className="truncate text-[var(--muted)]">
                        {(item.genres ?? [])[0] ?? (isAnime ? "Anime" : "TV")}
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--text)]">
                      {item.title}
                    </h3>
                  </div>

                  <div
                    className="mt-3 flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-semibold"
                    style={{
                      borderColor: `color-mix(in srgb, ${accent} 32%, transparent)`,
                      backgroundColor: `color-mix(in srgb, ${accent} 10%, transparent)`,
                      color: accent,
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Play className="h-3 w-3 fill-current" aria-hidden={true} />
                      <span>{watchedEp > 0 ? `Watched Ep ${watchedEp}` : "Episode Check-In"}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden={true} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 6. Events & Sports Near You (Emerald / Coral Split) */}
      <section aria-labelledby="nearby-split-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                borderColor: "color-mix(in srgb, var(--accent-events) 40%, transparent)",
                backgroundColor: "color-mix(in srgb, var(--accent-events) 14%, transparent)",
              }}
            >
              <MapPin
                className="h-4 w-4"
                style={{ color: "var(--accent-events)" }}
                aria-hidden={true}
              />
            </span>
            <div>
              <h2
                id="nearby-split-heading"
                className="font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl"
              >
                Events &amp; Sports Near You
              </h2>
              <p className="text-xs text-[var(--muted)] sm:text-sm">
                Local gatherings, match screenings, and perks with one-tap navigation.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("explore")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap shrink-0"
            style={{ color: "var(--accent-events)" }}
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
            {prioritizedEvents.slice(0, 3).map((evt) => {
              const isSports = evt.category.toLowerCase().includes("sport");
              const accent = isSports ? "var(--accent-live)" : "var(--accent-events)";
              const rsvpStatus = rsvpMap[evt.$id]?.status ?? "none";
              const goingCount =
                (evt.base_going_count ?? 12) + (rsvpStatus === "going" ? 1 : 0);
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
                  className="spotin-card flex flex-1 cursor-pointer flex-col justify-between rounded-2xl p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                        style={{ color: accent }}
                      >
                        <span>{evt.category}</span>
                        {evt.is_verified_host && (
                          <BadgeCheck
                            className="h-3.5 w-3.5"
                            style={{ color: "var(--accent-events)" }}
                            aria-label="Verified Host"
                          />
                        )}
                      </span>
                      <VerificationBadge status={evt.verification_status} />
                    </div>
                    <h3 className="mt-1.5 line-clamp-1 font-display text-base font-semibold text-[var(--text)]">
                      {cleanDisplayText(evt.title, 100)}
                    </h3>
                    {(() => {
                      const cd = getEventCountdown(evt.start_date, evt.registration_deadline);
                      if (!cd) return null;
                      return (
                        <p
                          className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                            cd.expired
                              ? "text-[var(--muted)]"
                              : cd.urgent
                                ? "text-amber-400"
                                : "text-emerald-400"
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden={true} />
                          <span>{cd.label}</span>
                        </p>
                      );
                    })()}
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: accent }}
                        aria-hidden={true}
                      />
                      <span className="truncate">
                        {evt.venue} · {evt.city} ·{" "}
                        {typeof evt.entry_fee === "number"
                          ? evt.entry_fee === 0
                            ? "Free"
                            : formatLocalCurrency(evt.entry_fee, evt.city)
                          : `${goingCount} going`}
                      </span>
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleRsvp(evt.$id, "interested");
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          rsvpStatus === "interested"
                            ? "border-[var(--accent-events)] bg-[var(--accent-events)]/15 text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        Interested
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleRsvp(evt.$id, "going");
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          rsvpStatus === "going"
                            ? "border border-emerald-400/60 bg-emerald-500 text-[#0b0714]"
                            : "spotin-chip-inactive"
                        }`}
                      >
                        {rsvpStatus === "going" ? "Going ✓" : `Going (${goingCount})`}
                      </button>
                    </div>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-semibold hover:underline whitespace-nowrap shrink-0"
                      style={{ color: accent }}
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Get Directions</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Sleek Single-Row Host Public or Private Event Banner */}
      <section
        aria-labelledby="host-banner-heading"
        className="relative overflow-hidden rounded-3xl border bg-[var(--surface)] p-6 sm:px-8 sm:py-7"
        style={{ borderColor: "color-mix(in srgb, var(--accent-community) 35%, var(--border))" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full opacity-20 blur-3xl"
          style={{ background: "var(--accent-gradient)" }}
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p
              className="inline-flex items-center gap-1.5 text-xs font-bold"
              style={{ color: "var(--accent-community)" }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Public &amp; Private Invite-Only Events</span>
            </p>
            <h2
              id="host-banner-heading"
              className="font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl"
            >
              Hosting an Event or Gathering?
            </h2>
            <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              Terrace movie nights, picnics, society potlucks, game nights, or open meetups—always free to host.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSubmitEvent}
              className="spotin-btn-primary rounded-xl px-5 py-2.5 text-sm font-bold whitespace-nowrap"
            >
              Host an Event
            </button>
          </div>
        </div>
      </section>

      {/* 8. Latest News Feed */}
      {sortedNews.length > 0 && (
        <section aria-labelledby="news-feed-heading" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl border"
                style={{
                  borderColor: "color-mix(in srgb, var(--accent-series) 40%, transparent)",
                  backgroundColor: "color-mix(in srgb, var(--accent-series) 14%, transparent)",
                }}
              >
                <Newspaper
                  className="h-4 w-4"
                  style={{ color: "var(--accent-series)" }}
                  aria-hidden={true}
                />
              </span>
              <div>
                <h2
                  id="news-feed-heading"
                  className="font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl"
                >
                  Latest News Feed
                </h2>
                <p className="text-xs text-[var(--muted)] sm:text-sm">
                  Fresh headlines and airing highlights from verified publishers.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sortedNews.map((item) => {
              const safeSourceUrl = sanitizeExternalUrl(item.source_url);
              const catAccent = getCategoryAccent(item.category);
              const detailTarget: DetailModalItem = { kind: "news", data: item };
              return (
                <article
                  key={item.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(detailTarget)}
                  onKeyDown={(e) => handleCardKeyDown(e, detailTarget)}
                  className="spotin-card group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl"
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
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold truncate" style={{ color: catAccent }}>
                          {item.source_name}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--muted)] shrink-0">
                          {formatRelativeTime(item.published_at)}
                        </span>
                      </div>
                      <h3 className="mt-2 line-clamp-2 font-display text-base font-semibold leading-snug text-[var(--text)]">
                        {cleanDisplayText(item.title, 140)}
                      </h3>
                      {item.summary && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                          {cleanDisplayText(item.summary, 200)}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                      <span
                        className="capitalize font-semibold"
                        style={{ color: catAccent }}
                      >
                        {item.category}
                      </span>
                      {safeSourceUrl ? (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 font-semibold hover:underline whitespace-nowrap shrink-0"
                          style={{ color: "var(--accent)" }}
                        >
                          <span>Read Source</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                        </a>
                      ) : (
                        <span className="text-[11px] text-[var(--muted)]">
                          Spotin editorial feed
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
