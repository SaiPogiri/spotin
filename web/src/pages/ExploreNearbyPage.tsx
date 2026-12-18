import { useMemo, useState } from "react";
import { ExternalLink, LocateFixed, MapPin, Search, Tag } from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { VerificationBadge } from "../components/VerificationBadge";
import {
  formatCurrency,
  formatDateTime,
  formatShortDate,
  isSafeHttpsUrl,
} from "../lib/url";
import type { LocalEventRow, PromotionRow } from "../types/spotin";

interface ExploreNearbyPageProps {
  events: LocalEventRow[];
  promotions: PromotionRow[];
  isEventsFallback?: boolean;
  isPromotionsFallback?: boolean;
  onOpenDetail: (item: DetailModalItem) => void;
}

export function ExploreNearbyPage({
  events,
  promotions,
  isEventsFallback = false,
  isPromotionsFallback = false,
  onOpenDetail,
}: ExploreNearbyPageProps) {
  const [citySearch, setCitySearch] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedPromoCategory, setSelectedPromoCategory] = useState<string>("all");
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const cities = useMemo(() => {
    const citySet = new Set<string>();
    events.forEach((e) => citySet.add(e.city));
    promotions.forEach((p) => citySet.add(p.city));
    return ["all", ...Array.from(citySet).sort()];
  }, [events, promotions]);

  const promoCategories = useMemo(() => {
    const catSet = new Set<string>();
    promotions.forEach((p) => catSet.add(p.category));
    return ["all", ...Array.from(catSet).sort()];
  }, [promotions]);

  const matchesCityFilter = (city: string) => {
    const query = citySearch.trim().toLowerCase();
    const matchesSelect = selectedCity === "all" || city === selectedCity;
    const matchesQuery = !query || city.toLowerCase().includes(query);
    return matchesSelect && matchesQuery;
  };

  const visibleEvents = useMemo(
    () => events.filter((evt) => matchesCityFilter(evt.city)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, selectedCity, citySearch]
  );

  const visiblePromotions = useMemo(
    () =>
      promotions.filter((promo) => {
        const matchesCategory =
          selectedPromoCategory === "all" ||
          promo.category === selectedPromoCategory;
        return matchesCityFilter(promo.city) && matchesCategory;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [promotions, selectedCity, citySearch, selectedPromoCategory]
  );

  // Explicit opt-in location action (never invoked automatically on load).
  const handleRequestLocation = () => {
    if (!("geolocation" in navigator)) {
      setLocationNote("Browser geolocation is not available. Use manual city search.");
      return;
    }

    setLocating(true);
    setLocationNote(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const lat = position.coords.latitude.toFixed(2);
        const lon = position.coords.longitude.toFixed(2);
        setLocationNote(
          `Location acquired (${lat}, ${lon}) locally in memory only. Select a city chip below to browse listings.`
        );
      },
      () => {
        setLocating(false);
        setLocationNote(
          "Location access was declined. You can filter manually by typing or choosing a city."
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Local Discovery
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Explore Nearby
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            City-indexed screenings, listening rooms, and neighborhood perks. Location
            is private by default—search manually or opt in below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden={true}
            />
            <input
              type="search"
              value={citySearch}
              maxLength={80}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="Search city..."
              aria-label="Search city manually"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={handleRequestLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <LocateFixed className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
            <span>{locating ? "Locating..." : "Use My Location"}</span>
          </button>
        </div>
      </div>

      {locationNote && (
        <div
          role="status"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)]"
        >
          {locationNote}
        </div>
      )}

      {/* Pill-style city filter bar */}
      <div
        role="group"
        aria-label="Filter by city"
        className="flex flex-wrap items-center gap-2"
      >
        {cities.map((city) => {
          const active = selectedCity === city;
          return (
            <button
              key={city}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {city === "all" ? "All Cities" : city}
            </button>
          );
        })}
      </div>

      {/* Events Section */}
      <section aria-labelledby="nearby-events-heading" className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2
            id="nearby-events-heading"
            className="font-display text-2xl font-bold text-[var(--text)]"
          >
            Local Events ({visibleEvents.length})
          </h2>
          {isEventsFallback && (
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
              Showing curated preview
            </span>
          )}
        </div>

        {visibleEvents.length === 0 ? (
          <div className="spotin-card rounded-2xl p-10 text-center text-sm text-[var(--muted)]">
            No local events match your city filter.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visibleEvents.map((evt) => {
              const target: DetailModalItem = { kind: "event", data: evt };
              return (
                <article
                  key={evt.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(target)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(target);
                    }
                  }}
                  className="spotin-card flex cursor-pointer flex-col justify-between rounded-2xl p-6 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--muted)]">
                        {evt.category} · {evt.city}
                      </span>
                      <VerificationBadge status={evt.verification_status} />
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold text-[var(--text)]">
                      {evt.title}
                    </h3>

                    <div className="mt-3 space-y-1.5 text-sm text-[var(--muted)]">
                      <p className="flex items-center gap-2">
                        <MapPin
                          className="h-4 w-4 shrink-0 text-[var(--accent)]"
                          aria-hidden={true}
                        />
                        <span>{evt.venue}</span>
                      </p>
                      <p className="font-mono text-xs tabular-nums">
                        Starts {formatDateTime(evt.start_date)}
                        {evt.end_date ? ` · Ends ${formatDateTime(evt.end_date)}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
                    <span className="font-mono tabular-nums">
                      Checked {formatShortDate(evt.last_checked_at)}
                    </span>
                    {isSafeHttpsUrl(evt.source_url) && evt.source_url ? (
                      <a
                        href={evt.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline"
                      >
                        <span>Source Details</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Promotions & Goodies Section */}
      <section aria-labelledby="nearby-promotions-heading" className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="nearby-promotions-heading"
              className="font-display text-2xl font-bold text-[var(--text)]"
            >
              Offers &amp; Goodies ({visiblePromotions.length})
            </h2>
            {isPromotionsFallback && (
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                Showing curated preview
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter promotions by category"
            className="flex flex-wrap items-center gap-2"
          >
            {promoCategories.map((cat) => {
              const active = selectedPromoCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedPromoCategory(cat)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  }`}
                >
                  {cat === "all" ? "All Categories" : cat}
                </button>
              );
            })}
          </div>
        </div>

        {visiblePromotions.length === 0 ? (
          <div className="spotin-card rounded-2xl p-10 text-center text-sm text-[var(--muted)]">
            No promotions match your selected city and category.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visiblePromotions.map((promo) => {
              const target: DetailModalItem = { kind: "promotion", data: promo };
              return (
                <article
                  key={promo.$id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(target)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(target);
                    }
                  }}
                  className="spotin-card flex cursor-pointer flex-col justify-between rounded-2xl p-6 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                        <Tag
                          className="h-3.5 w-3.5 text-[var(--accent)]"
                          aria-hidden={true}
                        />
                        <span>
                          {promo.brand} · {promo.category} · {promo.city}
                        </span>
                      </span>
                      <VerificationBadge status={promo.verification_status} />
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold text-[var(--text)]">
                      {promo.title}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                      {promo.benefit_details}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
                    <div className="font-mono tabular-nums">
                      <span>Min Bill {formatCurrency(promo.min_bill)}</span>
                      <span className="mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span>Valid until {formatShortDate(promo.end_date)}</span>
                    </div>

                    {isSafeHttpsUrl(promo.source_url) && promo.source_url ? (
                      <a
                        href={promo.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline"
                      >
                        <span>Terms</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
