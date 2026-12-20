import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Calendar,
  Clock,
  ExternalLink,
  List,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Search,
  Tag,
  Users,
  X,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { EventMap } from "../components/EventMap";
import {
  SubmitDiscoveryModal,
  type SubmitDiscoveryOutcome,
} from "../components/SubmitDiscoveryModal";
import { VerificationBadge } from "../components/VerificationBadge";
import {
  DATE_FILTER_OPTIONS,
  type DateFilterId,
  INDIA_EVENT_CATEGORIES,
  type ModeFilterId,
  type PriceFilterId,
  matchesDateFilter,
  matchesIndiaCategory,
} from "../lib/categories";
import { formatLocalCurrency } from "../lib/currency";
import {
  getAllRsvps,
  getPrivateEventByInviteCode,
} from "../lib/data/SpotinDataAdapter";
import {
  type ActiveLocation,
  type Coordinates,
  clearSessionLocation,
  formatDistanceKm,
  haversineDistanceKm,
  loadSessionLocation,
  requestBrowserLocationAndGeocode,
  resolveItemCoordinates,
} from "../lib/geo";
import { resolveSourceInfo } from "../lib/sourceLinks";
import {
  buildGoogleMapsDirectionsUrl,
  formatDateTime,
  formatShortDate,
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
  activeLocation?: ActiveLocation | null;
  onOpenLocationPicker?: () => void;
  onClearActiveLocation?: () => void;
  onOpenDetail: (item: DetailModalItem) => void;
  onSubmitDiscovery: (
    input: SubmitDiscoveryInput
  ) => Promise<SubmitDiscoveryOutcome | void>;
}

const CITY_PILLS = [
  { id: "all", label: "All India" },
  { id: "Hyderabad", label: "Hyderabad" },
  { id: "Bengaluru", label: "Bengaluru" },
  { id: "Mumbai", label: "Mumbai" },
  { id: "Delhi NCR", label: "Delhi NCR" },
  { id: "Chennai", label: "Chennai" },
  { id: "Pune", label: "Pune" },
  { id: "Visakhapatnam", label: "Visakhapatnam" },
  { id: "Vijayawada", label: "Vijayawada" },
  { id: "Kolkata", label: "Kolkata" },
  { id: "Kochi", label: "Kochi" },
  { id: "Ahmedabad", label: "Ahmedabad" },
  { id: "Jaipur", label: "Jaipur" },
] as const;

const RADIUS_OPTIONS = [2, 5, 10, 25, 50] as const;

const CATEGORY_PILLS = [
  { id: "all", label: "All" },
  ...INDIA_EVENT_CATEGORIES.map((name) => ({ id: name, label: name })),
  { id: "Restaurant Offers", label: "Restaurant Offers" },
  { id: "Goodies", label: "Goodies" },
] as const;

interface UnifiedDiscoveryCard {
  id: string;
  target: DetailModalItem;
  title: string;
  category: string;
  rawCategory: string;
  city: string;
  venueOrBrand: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  minBill: number | null;
  entryFee: number | null;
  isVerifiedHost: boolean;
  goingCount: number | null;
  summary: string | null;
  primaryDateIso: string | null;
  expiryDateIso: string | null;
  lastCheckedIso: string | null;
  verificationStatus: string;
  sourceUrl: string | null;
  distanceKm: number | null;
  mode: "offline" | "online" | "hybrid" | null;
}

function normalizeDiscoveryCategory(raw: string, isPromo: boolean): string {
  const lower = raw.trim().toLowerCase();
  if (lower.includes("sport")) return "Sports Events";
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
  if (
    lower === "events" ||
    lower === "cinema" ||
    lower === "music" ||
    lower.includes("movie") ||
    lower.includes("picnic") ||
    lower.includes("potluck") ||
    lower.includes("game") ||
    lower.includes("jam") ||
    lower.includes("workshop") ||
    lower.includes("festival") ||
    lower === "other"
  ) {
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
  activeLocation = null,
  onOpenLocationPicker,
  onClearActiveLocation,
  onOpenDetail,
  onSubmitDiscovery,
}: ExploreNearbyPageProps) {
  const [areaSearch, setAreaSearch] = useState("");
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<DateFilterId>("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilterId>("all");
  const [modeFilter, setModeFilter] = useState<ModeFilterId>("all");
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number>(25);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  // Restore only tab-scoped sessionStorage coords; never triggers geolocation on load.
  const [userLocation, setUserLocation] = useState<Coordinates | null>(() =>
    loadSessionLocation()
  );
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const rsvpMap = useMemo(() => getAllRsvps(), [submitOpen]);

  // Automatically filter Nearby listings when the user picks or clears an active location.
  useEffect(() => {
    if (activeLocation?.city) {
      setSelectedCity(activeLocation.city);
      if (
        typeof activeLocation.lat === "number" &&
        typeof activeLocation.lng === "number" &&
        activeLocation.isDetected
      ) {
        setUserLocation({ lat: activeLocation.lat, lng: activeLocation.lng });
      }
    } else {
      setSelectedCity("all");
    }
  }, [activeLocation?.city, activeLocation?.lat, activeLocation?.lng, activeLocation?.isDetected]);

  const handleOpenInvite = (event: React.FormEvent) => {
    event.preventDefault();
    setInviteError(null);
    const found = getPrivateEventByInviteCode(inviteCodeInput);
    if (!found) {
      setInviteError("No private invite matches that code on this device.");
      return;
    }
    setInviteOpen(false);
    setInviteCodeInput("");
    onOpenDetail({ kind: "event", data: found });
  };

  const showPreviewBadge = isEventsFallback || isPromotionsFallback;

  const handleRequestLocation = async () => {
    setLocating(true);
    setLocationNote(null);
    try {
      const detected = await requestBrowserLocationAndGeocode();
      setLocating(false);
      if (typeof detected.lat === "number" && typeof detected.lng === "number") {
        setUserLocation({ lat: detected.lat, lng: detected.lng });
      }
      setSelectedCity("all");
      setLocationNote(
        `Detected location: ${detected.label}. Never tracked in the background.`
      );
    } catch (err) {
      setLocating(false);
      setLocationNote(
        err instanceof Error
          ? err.message
          : "Location permission was denied. Choose a city or town manually instead."
      );
    }
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    clearSessionLocation();
    onClearActiveLocation?.();
    setLocationNote("Location cleared. Showing all India discoveries.");
  };

  const visibleItems = useMemo<UnifiedDiscoveryCard[]>(() => {
    const query = areaSearch.trim().toLowerCase();

    const eventCards: UnifiedDiscoveryCard[] = events.map((evt) => {
      const coords = resolveItemCoordinates(evt.city, evt.lat, evt.lng);
      const distanceKm =
        userLocation && coords ? haversineDistanceKm(userLocation, coords) : null;
      const rsvp = rsvpMap[evt.$id];
      return {
        id: evt.$id,
        target: { kind: "event", data: evt },
        title: evt.title,
        category: normalizeDiscoveryCategory(evt.category, false),
        rawCategory: evt.category,
        city: evt.city,
        venueOrBrand: evt.venue,
        address: evt.address ?? null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        minBill: null,
        entryFee: typeof evt.entry_fee === "number" ? evt.entry_fee : null,
        isVerifiedHost: Boolean(evt.is_verified_host),
        goingCount: (evt.base_going_count ?? 12) + (rsvp?.status === "going" ? 1 : 0),
        summary: null,
        primaryDateIso: evt.start_date,
        expiryDateIso: evt.end_date ?? evt.start_date,
        lastCheckedIso: evt.last_checked_at ?? evt.$updatedAt,
        verificationStatus: evt.verification_status,
        sourceUrl: evt.source_url ?? null,
        distanceKm,
        mode: evt.mode ?? "offline",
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
        rawCategory: promo.category,
        city: promo.city,
        venueOrBrand: promo.brand,
        address: promo.address ?? null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        minBill: typeof promo.min_bill === "number" ? promo.min_bill : null,
        entryFee: null,
        isVerifiedHost: false,
        goingCount: null,
        summary: promo.benefit_details,
        primaryDateIso: null,
        expiryDateIso: promo.end_date ?? null,
        lastCheckedIso: promo.last_checked_at ?? promo.$updatedAt,
        verificationStatus: promo.verification_status,
        sourceUrl: promo.source_url ?? null,
        distanceKm,
        mode: "offline",
      };
    });

    const seenCardKeys = new Set<string>();
    const merged = [...eventCards, ...promoCards].filter((card) => {
      const cityQuery = selectedCity.toLowerCase();
      const matchesCity =
        selectedCity === "all" ||
        card.city.toLowerCase().includes(cityQuery) ||
        (card.address ?? "").toLowerCase().includes(cityQuery) ||
        card.venueOrBrand.toLowerCase().includes(cityQuery);
      const matchesCategory =
        selectedCategory === "all" ||
        card.category.toLowerCase() === selectedCategory.toLowerCase() ||
        matchesIndiaCategory(card.rawCategory, selectedCategory);
      const matchesDate = matchesDateFilter(
        card.primaryDateIso ?? card.expiryDateIso,
        dateFilter
      );
      const isFree =
        card.target.kind === "event"
          ? (card.entryFee ?? 0) === 0
          : (card.minBill ?? 0) === 0;
      const matchesPrice =
        priceFilter === "all" ||
        (priceFilter === "free" && isFree) ||
        (priceFilter === "paid" && !isFree);
      const matchesMode =
        modeFilter === "all" ||
        (modeFilter === "online" &&
          (card.mode === "online" || card.mode === "hybrid")) ||
        (modeFilter === "offline" &&
          (card.mode === "offline" || card.mode === "hybrid" || !card.mode));
      const matchesSearch =
        !query ||
        card.city.toLowerCase().includes(query) ||
        card.title.toLowerCase().includes(query) ||
        card.venueOrBrand.toLowerCase().includes(query) ||
        (card.address ?? "").toLowerCase().includes(query) ||
        card.rawCategory.toLowerCase().includes(query);
      const matchesRadius =
        !userLocation ||
        card.distanceKm === null ||
        card.distanceKm <= selectedRadiusKm;
      if (
        !(
          matchesCity &&
          matchesCategory &&
          matchesDate &&
          matchesPrice &&
          matchesMode &&
          matchesSearch &&
          matchesRadius
        )
      ) {
        return false;
      }
      const key = `${card.target.kind}::${card.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}::${card.city.toLowerCase().trim()}`;
      if (seenCardKeys.has(key)) return false;
      seenCardKeys.add(key);
      return true;
    });

    if (userLocation) {
      return merged.sort(
        (a, b) =>
          (a.distanceKm ?? Number.MAX_SAFE_INTEGER) -
          (b.distanceKm ?? Number.MAX_SAFE_INTEGER)
      );
    }

    return merged.sort((a, b) => {
      const tA = a.expiryDateIso
        ? new Date(a.expiryDateIso).getTime()
        : Number.MAX_SAFE_INTEGER;
      const tB = b.expiryDateIso
        ? new Date(b.expiryDateIso).getTime()
        : Number.MAX_SAFE_INTEGER;
      return tA - tB;
    });
  }, [
    events,
    promotions,
    selectedCity,
    selectedCategory,
    dateFilter,
    priceFilter,
    modeFilter,
    areaSearch,
    userLocation,
    selectedRadiusKm,
    rsvpMap,
  ]);

  const mapItems = useMemo(() => {
    const pins: Array<
      | { kind: "event"; data: LocalEventRow }
      | { kind: "promotion"; data: PromotionRow }
    > = [];
    for (const card of visibleItems) {
      if (card.target.kind === "event") {
        pins.push({ kind: "event", data: card.target.data });
      } else if (card.target.kind === "promotion") {
        pins.push({ kind: "promotion", data: card.target.data });
      }
    }
    return pins;
  }, [visibleItems]);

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
              Browse events, local sports, dining offers, goodies, places, and community
              gatherings. Location stays strictly in your session when opted in.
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

          {onOpenLocationPicker ? (
            <button
              type="button"
              onClick={onOpenLocationPicker}
              className="spotin-btn-secondary inline-flex max-w-[230px] items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
              <span className="truncate">
                {activeLocation?.label ?? "Location: India"}
              </span>
            </button>
          ) : userLocation ? (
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
              onClick={() => void handleRequestLocation()}
              disabled={locating}
              className="spotin-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LocateFixed className="h-4 w-4 text-[var(--accent-soft)]" aria-hidden={true} />
              <span>{locating ? "Locating..." : "Use My Location"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setInviteError(null);
              setInviteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent-secondary)]/60 whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5 text-[var(--accent-secondary)]" aria-hidden={true} />
            <span>Have an Invite?</span>
          </button>

          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            className="spotin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden={true} />
            <span>Host or Submit an Event</span>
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
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">City</span>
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
                    active ? "spotin-chip-active" : "spotin-chip-inactive"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
            {onOpenLocationPicker && (
              <button
                type="button"
                onClick={onOpenLocationPicker}
                className="spotin-btn-secondary inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <MapPin className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                <span>More towns...</span>
              </button>
            )}
          </div>
        </div>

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

        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">
            Date
          </span>
          <div
            role="group"
            aria-label="Filter by date window"
            className="flex flex-wrap items-center gap-2"
          >
            {DATE_FILTER_OPTIONS.map((opt) => {
              const active = dateFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateFilter(opt.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0">
            Entry &amp; Mode
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "free", label: "Free Entry" },
                { id: "paid", label: "Paid" },
              ] as const
            ).map((opt) => {
              const active = priceFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setPriceFilter((prev) => (prev === opt.id ? "all" : opt.id))
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {(
              [
                { id: "online", label: "Online" },
                { id: "offline", label: "Offline" },
              ] as const
            ).map((opt) => {
              const active = modeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setModeFilter((prev) => (prev === opt.id ? "all" : opt.id))
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "border-violet-400/60 bg-violet-500/15 text-violet-600 dark:text-violet-300"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-start sm:justify-between">
          <span className="text-xs font-semibold text-[var(--muted)] shrink-0 sm:pt-1.5">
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
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="nearby-results-heading"
              className="font-display text-2xl font-bold text-[var(--text)]"
            >
              Nearby Discoveries ({visibleItems.length})
            </h2>
            <p className="text-xs text-[var(--muted)]">
              {userLocation
                ? `Sorted nearest first within ${selectedRadiusKm} km`
                : "Sorted soonest / upcoming first"}
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden={true} />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === "map"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Map</span>
            </button>
          </div>
        </div>

        {viewMode === "map" ? (
          <EventMap
            items={mapItems}
            heightClass="h-[480px]"
            selectedCity={selectedCity !== "all" ? selectedCity : undefined}
            onSelectItem={(pin) => onOpenDetail(pin)}
          />
        ) : visibleItems.length === 0 ? (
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
                  setDateFilter("all");
                  setPriceFilter("all");
                  setModeFilter("all");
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
                + Host or Submit an Event
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visibleItems.map((card) => {
              const sourceInfo = resolveSourceInfo(card.target);
              const safeUrl = sourceInfo.url;
              const mapsUrl = buildGoogleMapsDirectionsUrl(
                card.address
                  ? `${card.venueOrBrand}, ${card.address}, ${card.city}`
                  : `${card.venueOrBrand}, ${card.city}`,
                card.lat,
                card.lng
              );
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                          <Tag className="h-3 w-3" aria-hidden={true} />
                          <span>{card.category}</span>
                        </span>
                        {card.isVerifiedHost && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-500">
                            <BadgeCheck className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Verified Host</span>
                          </span>
                        )}
                      </div>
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
                        {card.entryFee !== null && (
                          <span className="font-semibold text-[var(--text)]">
                            {card.entryFee === 0
                              ? "Free entry"
                              : formatLocalCurrency(card.entryFee, card.city)}
                          </span>
                        )}
                        {card.minBill !== null && (
                          <span>
                            {card.minBill === 0
                              ? "Free"
                              : `Min ${formatLocalCurrency(card.minBill, card.city)}`}
                          </span>
                        )}
                        {card.goingCount !== null && (
                          <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                            <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                            <span>{card.goingCount} going</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>
                        Last checked{" "}
                        {card.lastCheckedIso
                          ? formatShortDate(card.lastCheckedIso)
                          : "recently"}
                        {card.mode && card.mode !== "offline"
                          ? ` · ${card.mode === "online" ? "Online" : "Hybrid"}`
                          : ""}
                      </span>
                    </span>

                    <div className="flex items-center gap-3">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--text)] hover:text-[var(--accent)] whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                        <span>Get Directions</span>
                      </a>
                      {safeUrl && !sourceInfo.isMapFallback ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={`Go directly to ${sourceInfo.sourceName}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-2.5 py-1 font-semibold text-[var(--accent-soft)] transition-colors hover:bg-[var(--accent)]/25 whitespace-nowrap shrink-0"
                        >
                          <span>{sourceInfo.actionLabel}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden={true} />
                        </a>
                      ) : (
                        <span className="text-[11px] text-[var(--muted)]">
                          Community Hosted
                        </span>
                      )}
                    </div>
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
        onOpenEventDetail={(row) => onOpenDetail({ kind: "event", data: row })}
      />

      {inviteOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-lookup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInviteOpen(false);
          }}
        >
          <form
            onSubmit={handleOpenInvite}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--accent-secondary)]">
                  Private Gathering
                </p>
                <h2
                  id="invite-lookup-title"
                  className="mt-0.5 font-display text-xl font-bold text-[var(--text)]"
                >
                  Enter Invite Code
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invite dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)]"
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              Paste the short code shared by your apartment, friend group, or organizer to view
              details and RSVP.
            </p>
            <input
              type="text"
              required
              autoFocus
              maxLength={20}
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g., ABCD-2345"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-widest text-[var(--text)] placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {inviteError && (
              <p role="alert" className="text-xs font-medium text-rose-500">
                {inviteError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="spotin-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Open Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
