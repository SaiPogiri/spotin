import { useEffect, useMemo, useState } from "react";
import { Check, LocateFixed, MapPin, Search, X } from "lucide-react";
import {
  type ActiveLocation,
  INDIA_LOCATION_GROUPS,
  INDIA_STATES,
  requestBrowserLocationAndGeocode,
} from "../lib/geo";

interface LocationPickerModalProps {
  open: boolean;
  activeLocation: ActiveLocation | null;
  onClose: () => void;
  onSelectLocation: (location: ActiveLocation) => void;
  onClearLocation: () => void;
}

export function LocationPickerModal({
  open,
  activeLocation,
  onClose,
  onSelectLocation,
  onClearLocation,
}: LocationPickerModalProps) {
  const [query, setQuery] = useState("");
  const [customPlace, setCustomPlace] = useState("");
  const [customState, setCustomState] = useState("");
  const [locating, setLocating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filteredGroups = useMemo(() => {
    const norm = query.trim().toLowerCase();
    if (!norm) return INDIA_LOCATION_GROUPS;
    return INDIA_LOCATION_GROUPS.map((group) => ({
      ...group,
      cities: group.cities.filter((city) => city.toLowerCase().includes(norm)),
    })).filter((group) => group.cities.length > 0);
  }, [query]);

  if (!open) return null;

  const handleUseMyLocation = async () => {
    setLocating(true);
    setFeedback(null);
    try {
      const detected = await requestBrowserLocationAndGeocode();
      onSelectLocation(detected);
      setFeedback(`Detected: ${detected.label}`);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : "Unable to detect your location right now."
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSelectPreset = (city: string) => {
    onSelectLocation({
      label: city,
      city,
      isDetected: false,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const handleUseCustomLocation = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = customPlace.trim();
    if (!trimmed) {
      setFeedback("Enter a city, town, or village name first.");
      return;
    }
    const label = customState ? `${trimmed}, ${customState}` : trimmed;
    onSelectLocation({
      label,
      city: trimmed,
      state: customState || undefined,
      isDetected: false,
      updatedAt: new Date().toISOString(),
    });
    setCustomPlace("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-picker-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-soft)]">
              <MapPin className="h-3.5 w-3.5" aria-hidden={true} />
              <span>India</span>
            </p>
            <h2
              id="location-picker-title"
              className="mt-0.5 font-display text-xl font-bold text-[var(--text)]"
            >
              Choose Your Location
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Detect your town on request, pick from India presets, or enter any village or area.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="spotin-icon-btn inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" aria-hidden={true} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-5 sm:px-6">
          {/* Use My Location button */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void handleUseMyLocation()}
              disabled={locating}
              className="spotin-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              <LocateFixed className="h-4 w-4" aria-hidden={true} />
              <span>{locating ? "Detecting your location..." : "Use My Location"}</span>
            </button>

            {feedback && (
              <p
                role="status"
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text)]"
              >
                {feedback}
              </p>
            )}
          </div>

          {/* Highlighted Active / Detected Location Row */}
          {activeLocation && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent)]/45 bg-[var(--accent)]/12 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
                  <LocateFixed className="h-4 w-4" aria-hidden={true} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-soft)]">
                    {activeLocation.isDetected
                      ? "Current Location (Detected)"
                      : "Selected Location"}
                  </p>
                  <p className="truncate text-sm font-semibold text-[var(--text)]">
                    {activeLocation.label}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClearLocation();
                  setFeedback(null);
                }}
                className="spotin-btn-secondary shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                Reset
              </button>
            </div>
          )}

          {/* Enter any city, town, or village */}
          <form
            onSubmit={handleUseCustomLocation}
            className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5"
          >
            <label
              htmlFor="custom-location-input"
              className="block text-xs font-semibold text-[var(--text)]"
            >
              Enter any city, town, or village
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                id="custom-location-input"
                type="text"
                maxLength={80}
                value={customPlace}
                onChange={(e) => setCustomPlace(e.target.value)}
                placeholder="e.g. Madhurawada, Palasa, Ooty..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <select
                aria-label="Optional state"
                value={customState}
                onChange={(e) => setCustomState(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">State (optional)</option>
                {INDIA_STATES.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="spotin-btn-secondary w-full rounded-xl px-4 py-2 text-xs font-semibold sm:w-auto"
            >
              Use this location
            </button>
          </form>

          {/* Search preset cities */}
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden={true}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cities & towns across India..."
                aria-label="Search preset Indian cities and towns"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {filteredGroups.map((group) => (
              <div key={group.id} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {group.label}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.cities.map((city) => {
                    const isSelected =
                      activeLocation?.city.toLowerCase() === city.toLowerCase();
                    return (
                      <button
                        key={`${group.id}-${city}`}
                        type="button"
                        onClick={() => handleSelectPreset(city)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                          isSelected
                            ? "spotin-chip-active"
                            : "spotin-chip-inactive"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" aria-hidden={true} />}
                        <span>{city}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {filteredGroups.length === 0 && (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-center text-xs text-[var(--muted)]">
                No preset matches &ldquo;{query}&rdquo;. Enter it in the box above and tap &ldquo;Use this location&rdquo;.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
