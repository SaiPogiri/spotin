import { ArrowRight, Bookmark, Calendar, Compass, Film, MapPin } from "lucide-react";
import { PosterArtwork } from "../components/PosterArtwork";
import { formatCurrency, formatDateTime, formatRating } from "../lib/url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  PromotionRow,
  SpotinRoute,
  WatchlistRow,
} from "../types/spotin";

interface HomePageProps {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  watchlist: WatchlistRow[];
  onNavigate: (route: SpotinRoute) => void;
  onAddToWatchlist: (itemId: string) => void;
}

export function HomePage({
  entertainment,
  events,
  promotions,
  watchlist,
  onNavigate,
  onAddToWatchlist,
}: HomePageProps) {
  const leadFeature = entertainment[0];
  const secondaryFeatures = entertainment.slice(1, 4);
  const upcomingEvents = events.slice(0, 3);
  const featuredPerks = promotions.slice(0, 2);

  const isSaved = (itemId: string) => watchlist.some((row) => row.item_id === itemId);

  return (
    <div className="space-y-12">
      <section className="grid gap-8 border-b border-[#E7E2D8] pb-10 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
              Editorial Dispatch · Cinema &amp; City Guide
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#181615] sm:text-5xl">
              Screen stories and verified neighborhood gatherings in one calm index.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#57524C]">
              Spotin pairs curated film and series discovery with verified local screenings,
              listening rooms, and neighborhood dining perks—built for distraction-free
              planning in Guest Mode or synced to your personal watchlist.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate("entertainment")}
              className="inline-flex items-center gap-2 rounded-lg bg-[#9A3412] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#7C2D12] whitespace-nowrap shrink-0"
            >
              <span>Browse Entertainment</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("explore")}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-5 py-2.5 text-sm font-medium text-[#181615] transition-colors duration-150 hover:border-[#9A3412] hover:text-[#9A3412] whitespace-nowrap shrink-0"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Explore Nearby</span>
            </button>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-[#E7E2D8] pt-6">
            <div>
              <dt className="text-xs text-[#6B645C]">Catalog Titles</dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#181615]">
                {entertainment.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B645C]">Local Events</dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#181615]">
                {events.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6B645C]">Active Perks</dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#181615]">
                {promotions.length}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          {leadFeature ? (
            <article className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-[#E7E2D8] bg-white">
              <PosterArtwork
                title={leadFeature.title}
                type={leadFeature.type}
                posterUrl={leadFeature.poster_url}
                releaseDate={leadFeature.release_date}
                aspect="wide"
              />
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6B645C]">
                    <span className="uppercase tracking-wider text-[#9A3412]">
                      Lead Selection
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{leadFeature.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatRating(leadFeature.rating)} / 10
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-[#181615]">
                    {leadFeature.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#57524C]">
                    {leadFeature.synopsis ?? "Curated feature selection on Spotin."}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#F0ECE3] pt-4">
                  <span className="text-xs text-[#6B645C]">
                    {(leadFeature.genres ?? []).join(" · ") || "Featured"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddToWatchlist(leadFeature.$id)}
                    disabled={isSaved(leadFeature.$id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSaved(leadFeature.$id)
                        ? "border border-[#E7E2D8] bg-[#F3EFE7] text-[#57524C]"
                        : "bg-[#181615] text-white hover:bg-[#9A3412]"
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSaved(leadFeature.$id) ? "In Watchlist" : "Save Title"}</span>
                  </button>
                </div>
              </div>
            </article>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="home-entertainment-heading">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E7E2D8] pb-3">
          <div>
            <h2
              id="home-entertainment-heading"
              className="font-display text-2xl font-semibold text-[#181615]"
            >
              Curated Entertainment
            </h2>
            <p className="mt-1 text-sm text-[#57524C]">
              Recent cinema, series, documentary, and animation dispatches.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("entertainment")}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9A3412] hover:underline whitespace-nowrap shrink-0"
          >
            <span>All titles</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {secondaryFeatures.map((item) => (
            <article
              key={item.$id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E7E2D8] bg-white"
            >
              <PosterArtwork
                title={item.title}
                type={item.type}
                posterUrl={item.poster_url}
                releaseDate={item.release_date}
                aspect="wide"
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
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#181615]">
                    {item.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#57524C]">
                    {item.synopsis ?? "Editorial listing."}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F0ECE3] pt-3">
                  <span className="text-xs text-[#6B645C] truncate">
                    {(item.genres ?? []).join(" / ") || "General"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddToWatchlist(item.$id)}
                    disabled={isSaved(item.$id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9A3412] hover:underline disabled:text-[#6B645C] disabled:no-underline whitespace-nowrap shrink-0"
                  >
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSaved(item.$id) ? "Saved" : "Watchlist"}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#E7E2D8] pb-3">
            <h2 className="font-display text-2xl font-semibold text-[#181615]">
              Upcoming Nearby Events
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("calendar")}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9A3412] hover:underline whitespace-nowrap shrink-0"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Full calendar</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#E7E2D8] rounded-xl border border-[#E7E2D8] bg-white">
            {upcomingEvents.map((evt) => (
              <div
                key={evt.$id}
                className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B645C]">
                    <span>{evt.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{evt.city}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        evt.verification_status === "verified"
                          ? "font-medium text-[#14532D]"
                          : "text-[#78350F]"
                      }
                    >
                      {evt.verification_status === "verified"
                        ? "Verified venue"
                        : "Pending verification"}
                    </span>
                  </div>
                  <h3 className="mt-1 font-medium text-[#181615]">{evt.title}</h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#57524C]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{evt.venue}</span>
                  </p>
                </div>
                <div className="font-mono text-xs tabular-nums text-[#57524C] shrink-0">
                  {formatDateTime(evt.start_date)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#E7E2D8] pb-3">
            <h2 className="font-display text-2xl font-semibold text-[#181615]">
              Neighborhood Perks
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("explore")}
              className="text-sm font-medium text-[#9A3412] hover:underline whitespace-nowrap shrink-0"
            >
              See all
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {featuredPerks.map((promo) => (
              <article
                key={promo.$id}
                className="rounded-xl border border-[#E7E2D8] bg-white p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B645C]">
                  <span>
                    {promo.brand} · {promo.city}
                  </span>
                  <span className="font-mono tabular-nums">
                    Min {formatCurrency(promo.min_bill)}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-[#181615]">
                  {promo.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#57524C]">
                  {promo.benefit_details}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
