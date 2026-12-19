import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin, Navigation } from "lucide-react";
import { formatLocalCurrency } from "../lib/currency";
import { resolveItemCoordinates } from "../lib/geo";
import { buildGoogleMapsDirectionsUrl, formatShortDate } from "../lib/url";
import type { LocalEventRow, PromotionRow } from "../types/spotin";

export type MapPinItem =
  | { kind: "event"; data: LocalEventRow }
  | { kind: "promotion"; data: PromotionRow };

interface EventMapProps {
  items: MapPinItem[];
  heightClass?: string;
  onSelectItem?: (item: MapPinItem) => void;
  compact?: boolean;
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

interface LeafletLayer {
  addTo: (target: unknown) => LeafletLayer;
  on: (event: string, cb: () => void) => LeafletLayer;
  bindTooltip: (text: string, opts?: Record<string, unknown>) => LeafletLayer;
  remove: () => void;
}

interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
  fitBounds: (bounds: Array<[number, number]>, opts?: Record<string, unknown>) => void;
  remove: () => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMapInstance;
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (m: LeafletMapInstance) => void };
  circleMarker: (latlng: [number, number], opts?: Record<string, unknown>) => LeafletLayer;
  layerGroup: () => { addTo: (m: LeafletMapInstance) => { clearLayers: () => void } };
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

let leafletLoadPromise: Promise<LeafletGlobal | null> | null = null;

function loadLeaflet(): Promise<LeafletGlobal | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.L) return Promise.resolve(window.L);
  if (leafletLoadPromise) return leafletLoadPromise;

  leafletLoadPromise = new Promise((resolve) => {
    const cssId = "spotin-leaflet-css";
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.crossOrigin = "anonymous";
      document.head.appendChild(link);
    }

    const existingScript = document.getElementById("spotin-leaflet-js") as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.L ?? null));
      existingScript.addEventListener("error", () => resolve(null));
      return;
    }

    const script = document.createElement("script");
    script.id = "spotin-leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve(window.L ?? null);
    script.onerror = () => resolve(null);
    document.body.appendChild(script);

    window.setTimeout(() => {
      if (!window.L) resolve(null);
    }, 6500);
  });

  return leafletLoadPromise;
}

export function EventMap({
  items,
  heightClass = "h-[340px] sm:h-[400px]",
  onSelectItem,
  compact = false,
}: EventMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMapInstance | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);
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
    () => pins.find((p) => p.id === selectedId) ?? pins[0] ?? null,
    [pins, selectedId]
  );

  useEffect(() => {
    let active = true;
    const targetEl = containerRef.current;
    if (!targetEl || pins.length === 0) return;

    void loadLeaflet().then((L) => {
      if (!active || !containerRef.current) return;
      if (!L) {
        setMapUnavailable(true);
        return;
      }

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const first = pins[0];
      if (!first) return;

      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: false,
      }).setView([first.lat, first.lng], 12);

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const bounds: Array<[number, number]> = [];
      for (const pin of pins) {
        bounds.push([pin.lat, pin.lng]);
        const strokeColor = pin.isSports ? "#FB7185" : pin.isOffer ? "#C084FC" : "#34D399";
        const marker = L.circleMarker([pin.lat, pin.lng], {
          radius: 9,
          color: "#F4F7FB",
          weight: 2,
          fillColor: strokeColor,
          fillOpacity: 0.92,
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
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      }

      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [pins]);

  if (pins.length === 0) {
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

        {!mapReady && !mapUnavailable && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0b101b] text-xs text-[var(--muted)]">
            <MapPin className="h-5 w-5 text-[var(--accent)]" aria-hidden={true} />
            <span>Loading interactive map...</span>
          </div>
        )}

        {mapUnavailable && (
          <div className="absolute inset-0 flex flex-col justify-center gap-2 overflow-y-auto p-4">
            <p className="text-xs font-medium text-[var(--muted)]">
              Interactive map tiles are offline right now — browse pins below:
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {pins.slice(0, 6).map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setSelectedId(pin.id)}
                  className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                    selectedPin?.id === pin.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--text)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)]"
                  }`}
                >
                  <p className="font-semibold text-[var(--text)] line-clamp-1">{pin.title}</p>
                  <p className="mt-0.5 line-clamp-1">
                    {pin.subtitle} · {pin.city}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Pin Mini-Card */}
      {selectedPin && (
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
          </div>
        </div>
      )}
    </div>
  );
}
