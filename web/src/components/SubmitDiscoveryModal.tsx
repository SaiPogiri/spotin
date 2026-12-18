import { useEffect, useState } from "react";
import { ShieldAlert, X } from "lucide-react";
import { resolveLocalCurrency } from "../lib/currency";
import { isSafeHttpsUrl } from "../lib/url";
import type { DiscoveryCategory, SubmitDiscoveryInput } from "../types/spotin";

interface SubmitDiscoveryModalProps {
  open: boolean;
  defaultCity?: string;
  isSignedIn: boolean;
  onClose: () => void;
  onSubmit: (input: SubmitDiscoveryInput) => Promise<void>;
}

const CATEGORIES: ReadonlyArray<DiscoveryCategory> = [
  "Events",
  "Restaurant Offers",
  "Goodies",
  "Places",
  "Community",
];

const QUICK_CITIES: ReadonlyArray<string> = [
  "Visakhapatnam",
  "Hyderabad",
  "Bengaluru",
];

export function SubmitDiscoveryModal({
  open,
  defaultCity = "",
  isSignedIn,
  onClose,
  onSubmit,
}: SubmitDiscoveryModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DiscoveryCategory>("Events");
  const [city, setCity] = useState(defaultCity || "Visakhapatnam");
  const [venue, setVenue] = useState("");
  const [address, setAddress] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minBill, setMinBill] = useState("");
  const [terms, setTerms] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (defaultCity && defaultCity !== "all") {
      setCity(defaultCity);
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, defaultCity, onClose]);

  if (!open) return null;

  const isPromoCategory =
    category === "Restaurant Offers" || category === "Goodies";

  const handleResetAndClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanCity = city.trim();
    const cleanVenue = venue.trim();
    const cleanUrl = sourceUrl.trim();

    if (cleanTitle.length < 3) {
      setError("Please enter a title (at least 3 characters).");
      return;
    }
    if (!cleanCity) {
      setError("Please enter a city.");
      return;
    }
    if (!cleanVenue) {
      setError("Please enter a venue or brand name.");
      return;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setError("End date must be on or after the start date.");
      return;
    }
    if (cleanUrl && !isSafeHttpsUrl(cleanUrl)) {
      setError("Source URL must be a valid https:// link.");
      return;
    }

    let parsedMinBill: number | null = null;
    if (minBill.trim()) {
      const n = Number(minBill);
      if (!Number.isFinite(n) || n < 0) {
        setError("Minimum purchase must be a valid non-negative number.");
        return;
      }
      parsedMinBill = n;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: cleanTitle,
        category,
        city: cleanCity,
        venue: cleanVenue,
        address: address.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        minBill: parsedMinBill,
        terms: terms.trim() || undefined,
        sourceUrl: cleanUrl || undefined,
      });

      setTitle("");
      setVenue("");
      setAddress("");
      setStartDate("");
      setEndDate("");
      setMinBill("");
      setTerms("");
      setSourceUrl("");
      onClose();
    } catch {
      setError("Could not submit listing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-discovery-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleResetAndClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-7">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />
        <button
          type="button"
          onClick={handleResetAndClose}
          aria-label="Close submission dialog"
          className="absolute right-3.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)] active:scale-[0.96] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="pr-10">
          <p className="text-xs font-semibold text-[var(--accent)]">
            Community Discovery
          </p>
          <h2
            id="submit-discovery-title"
            className="mt-1 font-display text-2xl font-bold text-[var(--text)]"
          >
            Submit a Local Discovery
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {isSignedIn
              ? "Submitted entries appear tagged as Community Reported and are never sent with GPS coordinates."
              : "Guest Mode: submissions save locally for this session with a Community Reported badge."}
          </p>
        </div>

        {/* Privacy Reminder Banner */}
        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/10 p-3.5 text-xs leading-relaxed text-indigo-800 dark:text-indigo-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden={true} />
          <span>
            If uploading or linking proof, hide phone numbers, payment details, and
            personal addresses.
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="disc-title"
              className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
            >
              Title *
            </label>
            <input
              id="disc-title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunset Film Club Screening or 20% Off Coffee"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="disc-category"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                Category *
              </label>
              <select
                id="disc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as DiscoveryCategory)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="disc-city"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                City *
              </label>
              <input
                id="disc-city"
                type="text"
                required
                maxLength={120}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Visakhapatnam, Hyderabad..."
                list="spotin-city-options"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <datalist id="spotin-city-options">
                {QUICK_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="disc-venue"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                {isPromoCategory ? "Brand / Cafe *" : "Venue / Organizer *"}
              </label>
              <input
                id="disc-venue"
                type="text"
                required
                maxLength={200}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder={isPromoCategory ? "Roastery or store name" : "Theater or park name"}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-address"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                Public Area / Address
              </label>
              <input
                id="disc-address"
                type="text"
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Neighborhood or street name"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="disc-start"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                Start Date
              </label>
              <input
                id="disc-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="disc-end"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                End / Expiry Date
              </label>
              <input
                id="disc-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {isPromoCategory && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="disc-minbill"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  Min Spend ({resolveLocalCurrency(city).symbol}) — 0 for Free
                </label>
                <input
                  id="disc-minbill"
                  type="number"
                  min={0}
                  step="0.01"
                  value={minBill}
                  onChange={(e) => setMinBill(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="disc-terms"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  Offer Terms
                </label>
                <input
                  id="disc-terms"
                  type="text"
                  maxLength={500}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="Show movie stub, weekdays only..."
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="disc-url"
              className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
            >
              Source URL (https:// only)
            </label>
            <input
              id="disc-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://example.com/official-announcement"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={handleResetAndClose}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="spotin-btn-primary rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Discovery"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
