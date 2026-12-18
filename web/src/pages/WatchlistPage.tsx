import { useMemo, useState } from "react";
import { Heart, Minus, Plus, Trash2 } from "lucide-react";
import { PosterArtwork } from "../components/PosterArtwork";
import type {
  AuthUser,
  EntertainmentItemRow,
  SpotinRoute,
  UpdateWatchlistInput,
  WatchlistRow,
  WatchlistStatus,
} from "../types/spotin";

interface WatchlistPageProps {
  user: AuthUser | null;
  watchlist: WatchlistRow[];
  entertainment: EntertainmentItemRow[];
  onUpdateRow: (rowId: string, patch: UpdateWatchlistInput) => void;
  onDeleteRow: (rowId: string) => void;
  onNavigate: (route: SpotinRoute) => void;
}

const STATUS_OPTIONS: ReadonlyArray<WatchlistStatus> = [
  "planned",
  "watching",
  "completed",
  "dropped",
];

export function WatchlistPage({
  user,
  watchlist,
  entertainment,
  onUpdateRow,
  onDeleteRow,
  onNavigate,
}: WatchlistPageProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | WatchlistStatus>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const itemsById = useMemo(() => {
    const map = new Map<string, EntertainmentItemRow>();
    entertainment.forEach((item) => map.set(item.$id, item));
    return map;
  }, [entertainment]);

  const filteredRows = useMemo(() => {
    return watchlist.filter((row) => {
      const matchesStatus = statusFilter === "all" || row.status === statusFilter;
      const matchesFavorite = !favoritesOnly || row.is_favorite;
      return matchesStatus && matchesFavorite;
    });
  }, [watchlist, statusFilter, favoritesOnly]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Personal Queue
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            {user
              ? `Synced privately to Appwrite TablesDB with owner-only row permissions for ${user.email}.`
              : "Guest Mode keeps watchlist selections in memory for this session only (no personal data written to localStorage). Sign in on Profile to sync persistently."}
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0"
          >
            Sign In to Sync Watchlist
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter watchlist by status"
          className="flex flex-wrap items-center gap-2"
        >
          {(["all", ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold capitalize transition-all whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setFavoritesOnly((prev) => !prev)}
          aria-pressed={favoritesOnly}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            favoritesOnly
              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]/50"
          }`}
        >
          <Heart className="h-3.5 w-3.5" aria-hidden={true} />
          <span>Favorites Only</span>
        </button>
      </div>

      {filteredRows.length === 0 ? (
        <div className="spotin-card rounded-2xl p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[var(--text)]">
            Your watchlist is empty
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
            Save films, series, or documentaries from Entertainment to track your
            progress here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("entertainment")}
            className="mt-6 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110"
          >
            Browse Entertainment
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRows.map((row) => {
            const linkedItem = itemsById.get(row.item_id);
            const title = linkedItem?.title ?? `Catalog Item (${row.item_id})`;
            const subtitle = linkedItem
              ? `${linkedItem.type} · ${(linkedItem.genres ?? []).join(" / ") || linkedItem.source}`
              : "Referenced item";

            return (
              <article
                key={row.$id}
                className="spotin-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl">
                    <PosterArtwork
                      title={title}
                      type={linkedItem?.type ?? "media"}
                      posterUrl={linkedItem?.poster_url}
                      aspect="portrait"
                      className="h-full w-full"
                    />
                  </div>
                  <div>
                    <p className="text-xs capitalize text-[var(--muted)]">{subtitle}</p>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[var(--text)]">
                      {title}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="sr-only" htmlFor={`status-${row.$id}`}>
                    Watchlist status
                  </label>
                  <select
                    id={`status-${row.$id}`}
                    value={row.status}
                    onChange={(e) =>
                      onUpdateRow(row.$id, {
                        status: e.target.value as WatchlistStatus,
                      })
                    }
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium capitalize text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]">
                    <button
                      type="button"
                      aria-label="Decrease progress"
                      onClick={() =>
                        onUpdateRow(row.$id, {
                          progress: Math.max(0, row.progress - 1),
                        })
                      }
                      className="px-2.5 py-2 text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden={true} />
                    </button>
                    <span className="min-w-[4.75rem] px-2 text-center font-mono text-xs tabular-nums text-[var(--text)]">
                      Ep / Ch {row.progress}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase progress"
                      onClick={() =>
                        onUpdateRow(row.$id, { progress: row.progress + 1 })
                      }
                      className="px-2.5 py-2 text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden={true} />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={
                      row.is_favorite ? "Remove from favorites" : "Mark as favorite"
                    }
                    onClick={() =>
                      onUpdateRow(row.$id, { is_favorite: !row.is_favorite })
                    }
                    className={`rounded-xl border p-2 transition-colors ${
                      row.is_favorite
                        ? "border-[var(--accent)]/50 bg-[var(--accent)]/12 text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--accent)]"
                    }`}
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={row.is_favorite ? "currentColor" : "none"}
                      aria-hidden={true}
                    />
                  </button>

                  <button
                    type="button"
                    aria-label="Remove from watchlist"
                    onClick={() => onDeleteRow(row.$id)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2 text-[var(--muted)] transition-colors hover:border-rose-500/50 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden={true} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
