import { useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  ExternalLink,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { SubmitDiscoveryModal } from "../components/SubmitDiscoveryModal";
import { VerificationBadge } from "../components/VerificationBadge";
import {
  type Coordinates,
  clearSessionLocation,
  formatDistanceKm,
  haversineDistanceKm,
  loadSessionLocation,
  resolveItemCoordinates,
  saveSessionLocation,
} from "../lib/geo";
import { formatLocalCurrency } from "../lib/currency";
import {
  formatDateTime,
  formatRelativeTime,
  formatShortDate,
  isSafeHttpsUrl,
} from "../lib/url";
import type {
  LocalEventRow,
  PromotionRow,
  SubmitDiscoveryInput,
} from "../types/spotin";

interface ExploreNearbyPageProps {
  events: LocalEventRow[];
  promotions: PromotionRow[];
  isSignedIn: boolean;
  isEventsFallback?: boolean;
  isPromotionsFallback?: boolean;
  onOpenDetail: (item: DetailModalItem) => void;
  onSubmitDiscovery: (input: SubmitDiscoveryInput) => Promise<void>;
}

const CITY_PILLS = [
  { id: "all", label: "All Cities" },
  { id: "Visakhapatnam", label: "Visakhapatnam" },
  { id: "Hyderabad", label: "Hyderabad" },
  { id: "Bengaluru", label: "Bengaluru" },
] as const;

const RADIUS_OPTIONS = [1, 5, 10, 25, 50] as const;

const CATEGORY_PILLS = [
  { id: "all", label: "All" },
  { id: "Events", label: "Events" },
  { id: "Restaurant Offers", label: "Restaurant Offers" },
  { id: "Goodies", label: "Goodies" },
  { id: "Places", label: "Places" },
  { id: "Community", label: "Community" },
] as const;

interface UnifiedDiscoveryCard {
  id: string;
  target: DetailModalItem;
  title: string;
  category: string;
  city: string;
  venueOrBrand: string;
  address: string | null;
  minBill: number | null;
  summary: string | null;
  primaryDateIso: string | null;
  expiryDateIso: string | null;
  lastCheckedIso: string | null;
  verificationStatus: string;
  sourceUrl: string | null;
  distanceKm: number | null;
}

function normalizeDiscoveryCategory(raw: string, isPromo: boolean): string {
  const lower = raw.trim().toLowerCase();
  if (lower === "restaurant offers" || lower === "dining" || lower === "food") {
    return "Restaurant Offers";
  }
  if (lower === "goodies" || lower === "culture" || lower === "perks") {
    return "Goodies";
  }
  if (lower === "places" || lower === "arts") {
    return "Places";
  }
  if (lower === "community" || lower === "theater" || lower === "meetup") {
    return "Community";
  }
  if (lower === "events" || lower === "cinema" || lower === "music") {
    return isPromo ? "Restaurant Offers" : "Events";
  }
  return raw;
}

export function ExploreNearbyPage({
  events,
  promotions,
  isSignedIn,
  isEventsFallback = false,
  isPromotionsFallback = false,
  onOpenDetail,
  onSubmitDiscovery,
}: ExploreNearbyPageProps) {
  const [areaSearch, setAreaSearch] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number>(25);
  // Restore only tab-scoped sessionStorage coords; never triggers geolocation on load.
  const [userLocation, setUserLocation] = useState<Coordinates | null>(() =>
    loadSessionLocation()
  );
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);

  const showPreviewBadge = isEventsFallback || isPromotionsFallback;

  // Explicit opt-in location action (never invoked automatically on mount).
  const handleRequestLocation = () => {
    if (!("geolocation" in navigator)) {
      setLocationNote(
        "Browser geolocation is unavailable in this browser. Use manual city selection instead."
      );
      return;
    }

    setLocating(true);
    setLocationNote(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setLocating(false);
        setUserLocation(coords);
        saveSessionLocation(coords);
        setSelectedCity("all");
        setLocationNote(
          "Using your location for this session only. It is never saved or tracked in the background."
        );
      },
      () => {
        setLocating(false);
        setLocationNote(
          "Location permission was denied. Stay in manual mode by choosing a city pill or typing an area."
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    clearSessionLocation();
    setLocationNote("Location cleared. Showing manual city discovery mode.");
  };

  const visibleItems = useMemo<UnifiedDiscoveryCard[]>(() => {
    const query = areaSearch.trim().toLowerCase();

    const eventCards: UnifiedDiscoveryCard[] = events.map((evt) => {
      const coords = resolveItemCoordinates(evt.city, evt.lat, evt.lng);
      const distanceKm =
        userLocation && coords ? haversineDistanceKm(userLocation, coords) : null;
      return {
        id: evt.$id,
        target: { kind: "event", data: evt },
        title: evt.title,
        category: normalizeDiscoveryCategory(evt.category, false),
        city: evt.city,
        venueOrBrand: evt.venue,
        address: evt.address ?? null,
        minBill: null,
        summary: null,
        primaryDateIso: evt.start_date,
        expiryDateIso: evt.end_date ?? evt.start_date,
        lastCheckedIso: evt.last_checked_at ?? evt.$updatedAt,
        verificationStatus: evt.verification_status,
        sourceUrl: evt.source_url ?? null,
        distanceKm,
      };
    });

    const promoCards: UnifiedDiscoveryCard[] = promotions.map((promo) => {
      const coords = resolveItemCoordinates(promo.city, promo.lat, promo.lng);
      const distanceKm =
        userLocation && coords ? haversineDistanceKm(userLocation, coords) : null;
      return {
        id: promo.$id,
        target: { kind: "promotion", data: promo },
        title: promo.title,
        category: normalizeDiscoveryCategory(promo.category, true),
        city: promo.city,
        venueOrBrand: promo.brand,
        address: promo.address ?? null,
        minBill: typeof promo.min_bill === "number" ? promo.min_bill : null,
        summary: promo.benefit_details,
        primaryDateIso: null,
        expiryDateIso: promo.end_date ?? null,
        lastCheckedIso: promo.last_checked_at ?? promo.$updatedAt,
        verificationStatus: promo.verification_status,
        sourceUrl: promo.source_url ?? null,
        distanceKm,
      };
    });

    const merged = [...eventCards, ...promoCards].filter((card) => {
      const matchesCity =
        selectedCity === "all" ||
        card.city.toLowerCase() === selectedCity.toLowerCase();

      const matchesCategory =
        selectedCategory === "all" ||
        card.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchesSearch =
        !query ||
        card.city.toLowerCase().includes(query) ||
        card.title.toLowerCase().includes(query) ||
        card.venueOrBrand.toLowerCase().includes(query) ||
        (card.address ?? "").toLowerCase().includes(query);

      const matchesRadius =
        !userLocation ||
        card.distanceKm === null ||
        card.distanceKm <= selectedRadiusKm;

      return matchesCity && matchesCategory && matchesSearch && matchesRadius;
    });

    if (userLocation) {
      return merged.sort((a, b) => {
        const dA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
        const dB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
        return dA - dB;
      });
    }

    return merged.sort((a, b) => {
      const tA = a.expiryDateIso ? new Date(a.expiryDateIso).getTime() : Number.MAX_SAFE_INTEGER;
      const tB = b.expiryDateIso ? new Date(b.expiryDateIso).getTime() : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    });
  }, [
    events,
    promotions,
    selectedCity,
    selectedCategory,
    areaSearch,
    userLocation,
    selectedRadiusKm,
  ]);

  return (
    <div className="space-y-8">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Privacy-First Local Discovery
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Explore Nearby
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 max-w-2xl text-sm text-[var(--muted)]">
            <span>
              Browse events, dining offers, goodies, places, and community circles.
              Location stays strictly in your browser session when opted in.
            </span>
            {showPreviewBadge && (
              <span className="text-[11px] font-medium text-[var(--accent)]">
                · Featured picks for you
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full min-w-0 flex-1 sm:w-auto sm:min-w-[220px] sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden={true}
            />
            <input
              type="search"
              value={areaSearch}
              maxLength={80}
              onChange={(e) => setAreaSearch(e.target.value)}
              placeholder="Search city or area..."
              aria-label="Search city or area manually"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {userLocation ? (
            <button
              type="button"
              onClick={handleClearLocation}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <X className="h-4 w-4" aria-hidden={true} />
              <span>Clear Location</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestLocation}
              disabled={locating}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LocateFixed className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
              <span>{locating ? "Locating..." : "Use My Location"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            className="spotin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden={true} />
            <span>Submit Discovery</span>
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

      {/* Controls Grid: City, Radius, Category */}
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        {/* Manual City Selector */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">
            City
          </span>
          <div
            role="group"
            aria-label="Quick select city"
            className="flex flex-wrap items-center gap-2"
          >
            {CITY_PILLS.map((pill) => {
              const active = selectedCity === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setSelectedCity(pill.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Radius Filter */}
        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">
            Radius {userLocation ? "(active)" : "(enable location)"}
          </span>
          <div
            role="group"
            aria-label="Filter by radius"
            className="flex flex-wrap items-center gap-2"
          >
            {RADIUS_OPTIONS.map((km) => {
              const active = selectedRadiusKm === km;
              return (
                <button
                  key={km}
                  type="button"
                  onClick={() => setSelectedRadiusKm(km)}
                  className={`rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  }`}
                >
                  {km} km
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">
            Category
          </span>
          <div
            role="group"
            aria-label="Filter by discovery category"
            className="flex flex-wrap items-center gap-2"
          >
            {CATEGORY_PILLS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Section */}
      <section aria-labelledby="nearby-results-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="nearby-results-heading"
            className="font-display text-2xl font-bold text-[var(--text)]"
          >
            Nearby Discoveries ({visibleItems.length})
          </h2>
          <span className="text-xs text-[var(--muted)]">
            {userLocation
              ? `Sorted nearest first within ${selectedRadiusKm} km`
              : "Sorted soonest / upcoming first"}
          </span>
        </div>

        {visibleItems.length === 0 ? (
          <div className="spotin-card rounded-2xl p-10 text-center space-y-3">
            <p className="font-display text-xl font-semibold text-[var(--text)]">
              No listings match these filters
            </p>
            <p className="mx-auto max-w-md text-sm text-[var(--muted)]">
              {userLocation
                ? "Try widening your radius filter or clearing your location to browse all cities."
                : "Try selecting All Cities, switching categories, or submitting a new local discovery."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCity("all");
                  setSelectedCategory("all");
                  setAreaSearch("");
                  setSelectedRadiusKm(50);
                }}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/50"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setSubmitOpen(true)}
                className="spotin-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                + Submit Discovery
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visibleItems.map((card) => {
              const safeUrl = isSafeHttpsUrl(card.sourceUrl) ? card.sourceUrl : null;
              return (
                <article
                  key={`${card.target.kind}_${card.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(card.target)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(card.target);
                    }
                  }}
                  className="spotin-card flex cursor-pointer flex-col justify-between rounded-2xl p-6 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                        <Tag className="h-3 w-3" aria-hidden={true} />
                        <span>{card.category}</span>
                      </span>
                      <VerificationBadge status={card.verificationStatus} />
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold leading-snug text-[var(--text)]">
                      {card.title}
                    </h3>

                    <div className="mt-3 space-y-1.5 text-sm text-[var(--muted)]">
                      <p className="flex items-start gap-2">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                          aria-hidden={true}
                        />
                        <span>
                          <strong className="font-medium text-[var(--text)]">
                            {card.venueOrBrand}
                          </strong>
                          {card.address ? ` — ${card.address}` : `, ${card.city}`}
                        </span>
                      </p>

                      {card.summary && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                          {card.summary}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-mono text-xs tabular-nums">
                        {card.distanceKm !== null && (
                          <span className="font-semibold text-[var(--accent)]">
                            {formatDistanceKm(card.distanceKm)}
                          </span>
                        )}
                        {card.expiryDateIso && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>
                              {card.target.kind === "event"
                                ? formatDateTime(card.primaryDateIso ?? card.expiryDateIso)
                                : `Ends ${formatShortDate(card.expiryDateIso)}`}
                            </span>
                          </span>
                        )}
                        {card.minBill !== null && (
                          <span>
                            {card.minBill === 0
                              ? "Free"
                              : `Min ${formatLocalCurrency(card.minBill, card.city)}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>
                        Checked{" "}
                        {card.lastCheckedIso
                          ? formatRelativeTime(card.lastCheckedIso)
                          : "recently"}
                      </span>
                    </span>

                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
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

      <SubmitDiscoveryModal
        open={submitOpen}
        defaultCity={selectedCity !== "all" ? selectedCity : "Visakhapatnam"}
        isSignedIn={isSignedIn}
        onClose={() => setSubmitOpen(false)}
        onSubmit={onSubmitDiscovery}
      />
    </div>
  );
}
