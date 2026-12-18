import { useMemo, useState } from "react";
import { ExternalLink, MapPin, ShieldCheck, Tag } from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  formatShortDate,
  isSafeHttpUrl,
} from "../lib/url";
import type { LocalEventRow, PromotionRow } from "../types/spotin";

interface ExploreNearbyPageProps {
  events: LocalEventRow[];
  promotions: PromotionRow[];
}

export function ExploreNearbyPage({
  events,
  promotions,
}: ExploreNearbyPageProps) {
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedPromoCategory, setSelectedPromoCategory] = useState<string>("all");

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

  const visibleEvents = useMemo(
    () =>
      events.filter(
        (evt) => selectedCity === "all" || evt.city === selectedCity
      ),
    [events, selectedCity]
  );

  const visiblePromotions = useMemo(
    () =>
      promotions.filter((promo) => {
        const matchesCity =
          selectedCity === "all" || promo.city === selectedCity;
        const matchesCategory =
          selectedPromoCategory === "all" ||
          promo.category === selectedPromoCategory;
        return matchesCity && matchesCategory;
      }),
    [promotions, selectedCity, selectedPromoCategory]
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            Local Discovery
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
            Explore Nearby Events &amp; Perks
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
            City-indexed screenings, listening rooms, neighborhood walks, and verified
            partner offers with transparent verification timestamps.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="city-filter" className="text-xs text-[#6B645C]">
            City
          </label>
          <select
            id="city-filter"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm font-medium text-[#181615] focus:border-[#9A3412] focus:outline-none"
          >
            {cities.map((city) => (
              <option key={city} value={city}>
                {city === "all" ? "All Cities" : city}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section aria-labelledby="nearby-events-heading" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2
            id="nearby-events-heading"
            className="font-display text-2xl font-semibold text-[#181615]"
          >
            Local Events ({visibleEvents.length})
          </h2>
        </div>

        {visibleEvents.length === 0 ? (
          <div className="rounded-xl border border-[#E7E2D8] bg-white p-8 text-center text-sm text-[#57524C]">
            No local events listed for {selectedCity}.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {visibleEvents.map((evt) => (
              <article
                key={evt.$id}
                className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B645C]">
                    <span>
                      {evt.category} · {evt.city}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        evt.verification_status === "verified"
                          ? "text-[#14532D]"
                          : "text-[#78350F]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="capitalize">{evt.verification_status}</span>
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-xl font-semibold text-[#181615]">
                    {evt.title}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-sm text-[#57524C]">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-[#9A3412]" aria-hidden="true" />
                      <span>{evt.venue}</span>
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[#57524C]">
                      Starts {formatDateTime(evt.start_date)}
                      {evt.end_date ? ` · Ends ${formatDateTime(evt.end_date)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#F0ECE3] pt-4 text-xs text-[#6B645C]">
                  <span className="font-mono tabular-nums">
                    Checked {formatShortDate(evt.last_checked_at)}
                  </span>
                  {isSafeHttpUrl(evt.source_url) && evt.source_url ? (
                    <a
                      href={evt.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#9A3412] hover:underline"
                    >
                      <span>Source Details</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="nearby-promotions-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id="nearby-promotions-heading"
            className="font-display text-2xl font-semibold text-[#181615]"
          >
            Verified Promotions ({visiblePromotions.length})
          </h2>

          <div
            role="group"
            aria-label="Filter promotions by category"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
          >
            {promoCategories.map((cat) => {
              const active = selectedPromoCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedPromoCategory(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-[#181615] shadow-xs"
                      : "text-[#57524C] hover:text-[#181615]"
                  }`}
                >
                  {cat === "all" ? "All Categories" : cat}
                </button>
              );
            })}
          </div>
        </div>

        {visiblePromotions.length === 0 ? (
          <div className="rounded-xl border border-[#E7E2D8] bg-white p-8 text-center text-sm text-[#57524C]">
            No promotions match the selected city and category.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {visiblePromotions.map((promo) => (
              <article
                key={promo.$id}
                className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B645C]">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-[#9A3412]" aria-hidden="true" />
                      <span>
                        {promo.brand} · {promo.category} · {promo.city}
                      </span>
                    </span>
                    <span
                      className={
                        promo.verification_status === "verified"
                          ? "font-medium text-[#14532D]"
                          : "text-[#78350F]"
                      }
                    >
                      {promo.verification_status}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-xl font-semibold text-[#181615]">
                    {promo.title}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-[#57524C]">
                    {promo.benefit_details}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0ECE3] pt-4 text-xs text-[#6B645C]">
                  <div className="font-mono tabular-nums">
                    <span>Min Bill {formatCurrency(promo.min_bill)}</span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>Valid until {formatShortDate(promo.end_date)}</span>
                  </div>

                  {isSafeHttpUrl(promo.source_url) && promo.source_url ? (
                    <a
                      href={promo.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#9A3412] hover:underline"
                    >
                      <span>Terms</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
