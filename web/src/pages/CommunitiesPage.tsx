import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { PREVIEW_COMMUNITIES } from "../data/curatedPreview";

export function CommunitiesPage() {
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [joinedIds, setJoinedIds] = useState<string[]>([]);

  const cities = useMemo(() => {
    const set = new Set(PREVIEW_COMMUNITIES.map((c) => c.city));
    return ["all", ...Array.from(set).sort()];
  }, []);

  const visibleCommunities = useMemo(
    () =>
      PREVIEW_COMMUNITIES.filter(
        (circle) => selectedCity === "all" || circle.city === selectedCity
      ),
    [selectedCity]
  );

  const toggleJoin = (id: string) => {
    setJoinedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            Local Circles
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
            Neighborhood Communities
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
            Small-group film clubs, listening collectives, and urban walking
            circles anchored to verified city venues.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="community-city" className="text-xs text-[#6B645C]">
            City
          </label>
          <select
            id="community-city"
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

      <div className="grid gap-6 md:grid-cols-2">
        {visibleCommunities.map((circle) => {
          const isJoined = joinedIds.includes(circle.id);
          const count = circle.memberCount + (isJoined ? 1 : 0);

          return (
            <article
              key={circle.id}
              className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B645C]">
                  <span>
                    {circle.city} · {circle.focus}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{count} members</span>
                  </span>
                </div>

                <h2 className="mt-2 font-display text-xl font-semibold text-[#181615]">
                  {circle.name}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#57524C]">
                  {circle.summary}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#F0ECE3] pt-4">
                <span className="text-xs text-[#6B645C]">{circle.cadence}</span>
                <button
                  type="button"
                  onClick={() => toggleJoin(circle.id)}
                  className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isJoined
                      ? "border border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412]"
                      : "bg-[#181615] text-white hover:bg-[#9A3412]"
                  }`}
                >
                  {isJoined ? "Joined Circle" : "Follow Circle"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
