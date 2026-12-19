import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { extendLeaflet } from "@india-boundary-corrector/leaflet-layer";
import { ExternalLink, Navigation, X } from "lucide-react";
import { formatLocalCurrency } from "../lib/currency";
import { CITY_COORDINATES, resolveItemCoordinates } from "../lib/geo";
import { buildGoogleMapsDirectionsUrl, formatShortDate } from "../lib/url";
import type { LocalEventRow, PromotionRow } from "../types/spotin";

let leafletExtended = false;
function ensureIndiaBoundaryLeaflet() {
  if (!leafletExtended) {
    extendLeaflet(L);
    leafletExtended = true;
  }
}

export type MapPinItem =
  | { kind: "event"; data: LocalEventRow }
  | { kind: "promotion"; data: PromotionRow };

interface EventMapProps {
  items: MapPinItem[];
  heightClass?: string;
  onSelectItem?: (item: MapPinItem) => void;
  compact?: boolean;
  selectedCity?: string;
}

interface ResolvedPin {
  id: string;
  title: string;
  subtitle: string;
  city: string;
  lat: number;
  lng: number;
  isSports: boolean;
  isOffer: boolean;
  meta: string;
  item: MapPinItem;
}

export function EventMap({
  items,
  heightClass = "h-[340px] sm:h-[400px]",
  onSelectItem,
  compact = false,
  selectedCity,
}: EventMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const pins = useMemo<ResolvedPin[]>(() => {
    return items
      .map((entry, idx) => {
        const raw = entry.data;
        const baseCoords = resolveItemCoordinates(raw.city, raw.lat, raw.lng);
        if (!baseCoords) return null;
        // Subtle deterministic offset when multiple items share a city center so pins stay clickable.
        const hasExact = typeof raw.lat === "number" && typeof raw.lng === "number";
        const offsetLat = hasExact ? 0 : ((idx % 5) - 2) * 0.008;
        const offsetLng = hasExact ? 0 : ((Math.floor(idx / 5) % 5) - 2) * 0.009;
        const isOffer = entry.kind === "promotion";
        const isSports =
          entry.kind === "event" &&
          entry.data.category.toLowerCase().includes("sport");

        return {
          id: `${entry.kind}_${raw.$id}`,
          title: raw.title,
          subtitle: isOffer ? entry.data.brand : entry.data.venue,
          city: raw.city,
          lat: baseCoords.lat + offsetLat,
          lng: baseCoords.lng + offsetLng,
          isSports,
          isOffer,
          meta: isOffer
            ? entry.data.min_bill === 0
              ? "Free"
              : `Min ${formatLocalCurrency(entry.data.min_bill, raw.city)}`
            : `${formatShortDate(entry.data.start_date)}${
                typeof entry.data.entry_fee === "number"
                  ? entry.data.entry_fee === 0
                    ? " · Free"
                    : ` · ${formatLocalCurrency(entry.data.entry_fee, raw.city)}`
                  : ""
              }`,
          item: entry,
        };
      })
      .filter((p): p is ResolvedPin => p !== null);
  }, [items]);

  const selectedPin = useMemo(
    () =>
      pins.find((p) => p.id === selectedId) ?? (compact ? null : pins[0] ?? null),
    [pins, selectedId, compact]
  );

  useEffect(() => {
    const targetEl = containerRef.current;
    if (!targetEl) return;

    const normalizedCity = selectedCity?.trim().toLowerCase() ?? "";
    const cityFallback =
      normalizedCity && CITY_COORDINATES[normalizedCity]
        ? CITY_COORDINATES[normalizedCity]
        : null;

    if (pins.length === 0 && !cityFallback) return;

    ensureIndiaBoundaryLeaflet();

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const defaultCenter: [number, number] = cityFallback
      ? [cityFallback.lat, cityFallback.lng]
      : pins[0]
        ? [pins[0].lat, pins[0].lng]
        : [17.7231, 83.3145];

    const map = L.map(targetEl, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 19,
    }).setView(defaultCenter, 12);

    L.tileLayer
      .indiaBoundaryCorrected("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
        pmtilesUrl: "/india_boundary_corrections.pmtiles",
        layerConfig: "osm-carto",
        fallbackOnCorrectionFailure: true,
      })
      .addTo(map);

    const bounds: Array<[number, number]> = [];
    for (const pin of pins) {
      bounds.push([pin.lat, pin.lng]);
      const fillColor = pin.isSports
        ? "#FB7185"
        : pin.isOffer
          ? "#C084FC"
          : "#34D399";
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 9,
        color: "#F4F7FB",
        weight: 2,
        fillColor,
        fillOpacity: 0.94,
      }).addTo(map);

      marker.bindTooltip(pin.title, {
        direction: "top",
        offset: [0, -8],
      });
      marker.on("click", () => {
        setSelectedId(pin.id);
      });
    }

    if (bounds.length > 1) {
      const cityPins = cityFallback
        ? pins.filter((p) => p.city.trim().toLowerCase() === normalizedCity)
        : [];
      const targetBounds: Array<[number, number]> =
        cityPins.length > 1
          ? cityPins.map((p) => [p.lat, p.lng])
          : bounds;
      map.fitBounds(targetBounds, { padding: [36, 36], maxZoom: 13 });
    } else if (cityFallback) {
      map.setView([cityFallback.lat, cityFallback.lng], 12);
    } else if (bounds.length === 1 && bounds[0]) {
      map.setView(bounds[0], 13);
    }

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [pins, selectedCity]);

  const normalizedCity = selectedCity?.trim().toLowerCase() ?? "";
  const hasCityFallback = Boolean(normalizedCity && CITY_COORDINATES[normalizedCity]);

  if (pins.length === 0 && !hasCityFallback) {
    return (
      <div className="spotin-card rounded-2xl p-6 text-center text-xs text-[var(--muted)]">
        No mapped locations match these filters yet.
      </div>
    );
  }

  const directionsUrl = selectedPin
    ? buildGoogleMapsDirectionsUrl(
        `${selectedPin.subtitle}, ${selectedPin.city}`,
        selectedPin.lat,
        selectedPin.lng
      )
    : null;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className={`relative w-full ${heightClass} bg-[#0b101b]`}>
        <div ref={containerRef} className="h-full w-full z-0" />
      </div>

      {/* Selected Pin Mini-Card (or compact legend until a pin is selected) */}
      {selectedPin ? (
        <div className="flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-[var(--muted)]">
              <span
                className="font-semibold"
                style={{
                  color: selectedPin.isSports
                    ? "var(--accent-live)"
                    : selectedPin.isOffer
                      ? "var(--accent-community)"
                      : "var(--accent-events)",
                }}
              >
                {selectedPin.isSports
                  ? "Sports Event"
                  : selectedPin.isOffer
                    ? "Local Offer"
                    : "Local Event"}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{selectedPin.city}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{selectedPin.meta}</span>
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-semibold text-[var(--text)]">
              {selectedPin.title}
            </h3>
            {!compact && (
              <p className="truncate text-xs text-[var(--muted)]">{selectedPin.subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSelectItem && (
              <button
                type="button"
                onClick={() => onSelectItem(selectedPin.item)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60"
              >
                <span>Details</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
              </button>
            )}
            {directionsUrl && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="spotin-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Get Directions</span>
              </a>
            )}
            {compact && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Clear selected pin"
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#34D399" }}
              />
              <span>Events</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#FB7185" }}
              />
              <span>Sports</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#C084FC" }}
              />
              <span>Offers</span>
            </span>
          </div>
          <span className="font-mono text-[11px] tabular-nums">
            {pins.length} mapped · Tap any pin for details
          </span>
        </div>
      )}
    </div>
  );
}
