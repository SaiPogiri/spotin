import { useRef } from "react";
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
import { PosterArtwork } from "../components/PosterArtwork";
import { VerificationBadge } from "../components/VerificationBadge";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import {
  formatCurrency,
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
  onNavigate: (route: SpotinRoute) => void;
  onAddToWatchlist: (itemId: string) => void;
  onOpenInstall: () => void;
}

export function HomePage({
  entertainment,
  events,
  promotions,
  newsFeed,
  watchlist,
  loading,
  onNavigate,
  onAddToWatchlist,
  onOpenInstall,
}: HomePageProps) {
  const trendingRef = useRef<HTMLDivElement>(null);
  const upcomingRef = useRef<HTMLDivElement>(null);

  const heroItem = entertainment[0];
  const trendingItems = entertainment.slice(0);
  const upcomingItems = [...entertainment].sort((a, b) => {
    const tA = a.release_date ? new Date(a.release_date).getTime() : 0;
    const tB = b.release_date ? new Date(b.release_date).getTime() : 0;
    return tB - tA;
  });

  const leadEvent = events[0];
  const sideEvents = events.slice(1, 4);
  const topPromos = promotions.slice(0, 3);

  const isSaved = (itemId: string) => watchlist.some((row) => row.item_id === itemId);

  const scrollCarousel = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: "prev" | "next"
  ) => {
    if (!ref.current) return;
    const offset = direction === "next" ? 360 : -360;
    ref.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  if (loading && entertainment.length === 0) {
    return (
      <div className="space-y-12">
        <div className="h-[460px] w-full animate-pulse rounded-3xl bg-[var(--surface)]" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
    <div className="space-y-14">
      {/* Hero Spotlight */}
      {heroItem ? (
        <section
          aria-label="Featured spotlight"
          className="relative min-h-[460px] overflow-hidden rounded-3xl border border-[var(--border)] bg-[#0e121b] shadow-2xl sm:min-h-[520px]"
        >
          {heroBackdrop ? (
            <img
              src={heroBackdrop}
              alt={`${heroItem.title} backdrop`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#1b2232] via-[#121622] to-[#0b0d12]"
            />
          )}

          {/* Measured scrim for crisp WCAG AA readability in both themes */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0b0d12]/95 via-[#0b0d12]/72 to-[#0b0d12]/25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0b0d12]/95 via-transparent to-[#0b0d12]/30"
          />

          <div className="relative flex min-h-[460px] flex-col justify-end p-6 sm:min-h-[520px] sm:p-10 lg:max-w-3xl lg:p-14">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Featured Spotlight</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-3 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden={true} />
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

            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {heroItem.title}
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {heroItem.synopsis ??
                "Curated cinema, series, and neighborhood experiences selected for Spotin."}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("entertainment")}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition-all duration-150 hover:brightness-110 whitespace-nowrap shrink-0"
                style={{ boxShadow: "0 12px 32px -10px var(--accent-glow)" }}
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
        </section>
      ) : null}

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
            <p className="mt-1 text-sm text-[var(--muted)]">
              Curated films, series, documentaries, and animation worth planning around.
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

        <div
          ref={trendingRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {trendingItems.map((item) => {
            const saved = isSaved(item.$id);
            return (
              <article
                key={item.$id}
                className="spotin-card group flex w-[240px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl shadow-lg hover:-translate-y-1 sm:w-[260px]"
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
                    onClick={() => onAddToWatchlist(item.$id)}
                    disabled={saved}
                    className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                      saved
                        ? "border border-[var(--border)] bg-[var(--surface-elevated)] text-emerald-600 dark:text-emerald-300"
                        : "bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--accent)] hover:text-white"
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
              Premiering dates across theaters, broadcast, and specialty showcases.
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
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {upcomingItems.map((item) => (
            <article
              key={`up_${item.$id}`}
              className="spotin-card group flex w-[320px] shrink-0 snap-start overflow-hidden rounded-2xl hover:-translate-y-0.5 sm:w-[360px]"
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
                    onClick={() => onAddToWatchlist(item.$id)}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    {isSaved(item.$id) ? "Saved" : "Remind me"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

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
            <p className="mt-1 text-sm text-[var(--muted)]">
              Verified city gatherings and partner perks checked with transparent status labels.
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
          {/* Featured Event Bento Tile */}
          {leadEvent ? (
            <article className="spotin-card relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 lg:col-span-7 sm:p-8">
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
                <button
                  type="button"
                  onClick={() => onNavigate("explore")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--accent)] hover:text-white"
                >
                  <span>View Details</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                </button>
              </div>
            </article>
          ) : null}

          {/* Stacked Side Events */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {sideEvents.map((evt) => (
              <article
                key={evt.$id}
                className="spotin-card flex flex-1 flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5"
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
            ))}
          </div>

          {/* Bottom Row: Offers & Goodies */}
          {topPromos.map((promo) => (
            <article
              key={promo.$id}
              className="spotin-card flex flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5 lg:col-span-4"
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
                  Min {formatCurrency(promo.min_bill)}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live Synced News & Feed Updates */}
      {newsFeed.length > 0 && (
        <section aria-labelledby="news-feed-heading" className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="news-feed-heading"
                className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl"
              >
                Latest News &amp; Feed Updates
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Scheduled updates from AniList, TMDB, and public RSS feeds with full source attribution.
              </p>
            </div>
            <span className="hidden items-center gap-1.5 text-xs font-medium text-[var(--muted)] sm:inline-flex shrink-0">
              <Newspaper className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
              <span>Refreshed every 6h</span>
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {newsFeed.slice(0, 6).map((item) => {
              const safeSourceUrl = isSafeHttpsUrl(item.source_url)
                ? item.source_url
                : null;
              return (
                <article
                  key={item.$id}
                  className="spotin-card group flex flex-col justify-between overflow-hidden rounded-2xl hover:-translate-y-0.5"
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
    </div>
  );
}
