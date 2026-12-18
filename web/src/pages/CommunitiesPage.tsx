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
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Local Circles
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Communities
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Film clubs, vinyl listening guilds, and urban walking circles anchored to
            verified neighborhood venues.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter communities by city"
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
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {visibleCommunities.map((circle) => {
          const isJoined = joinedIds.includes(circle.id);
          const count = circle.memberCount + (isJoined ? 1 : 0);

          return (
            <article
              key={circle.id}
              className="spotin-card flex flex-col justify-between rounded-2xl p-6 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span>
                    {circle.city} · {circle.focus}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>{count} members</span>
                  </span>
                </div>

                <h2 className="mt-3 font-display text-xl font-semibold text-[var(--text)]">
                  {circle.name}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  {circle.summary}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <span className="text-xs text-[var(--muted)]">{circle.cadence}</span>
                <button
                  type="button"
                  onClick={() => toggleJoin(circle.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    isJoined
                      ? "border border-[var(--accent)]/40 bg-[var(--accent)]/12 text-[var(--accent)]"
                      : "bg-[var(--accent)] text-white hover:brightness-110"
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
