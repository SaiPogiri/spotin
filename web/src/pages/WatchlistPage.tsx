import { useMemo, useState } from "react";
import { Heart, Minus, Plus, Trash2 } from "lucide-react";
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
      <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            Personal Queue
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
            Watchlist
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
            {user
              ? `Synced to Appwrite TablesDB with owner-only row permissions for ${user.email}.`
              : "Browsing in Guest Mode. Entries are stored locally in this browser until you sign in on Profile."}
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="rounded-lg border border-[#9A3412] bg-white px-4 py-2 text-xs font-medium text-[#9A3412] hover:bg-[#9A3412] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Sign In to Sync Watchlist
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter watchlist by status"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
        >
          {(["all", ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? "bg-white text-[#181615] shadow-xs"
                  : "text-[#57524C] hover:text-[#181615]"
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
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            favoritesOnly
              ? "border-[#9A3412] bg-[#9A3412] text-white"
              : "border-[#D6CEBE] bg-white text-[#181615] hover:border-[#9A3412]"
          }`}
        >
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Favorites Only</span>
        </button>
      </div>

      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-10 text-center">
          <p className="font-display text-xl font-semibold text-[#181615]">
            Your watchlist is empty
          </p>
          <p className="mt-2 text-sm text-[#57524C]">
            Save films, series, or documentaries from the Entertainment directory to track
            your viewing progress.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("entertainment")}
            className="mt-5 rounded-lg bg-[#9A3412] px-4 py-2 text-sm font-medium text-white hover:bg-[#7C2D12]"
          >
            Browse Entertainment
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E7E2D8] rounded-xl border border-[#E7E2D8] bg-white">
          {filteredRows.map((row) => {
            const linkedItem = itemsById.get(row.item_id);
            const title = linkedItem?.title ?? `Catalog Item (${row.item_id})`;
            const subtitle = linkedItem
              ? `${linkedItem.type} · ${(linkedItem.genres ?? []).join(" / ") || linkedItem.source}`
              : "Referenced item";

            return (
              <div
                key={row.$id}
                className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="text-xs capitalize text-[#6B645C]">{subtitle}</p>
                  <h2 className="mt-0.5 font-display text-lg font-semibold text-[#181615]">
                    {title}
                  </h2>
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
                    className="rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium capitalize text-[#181615] focus:border-[#9A3412] focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center rounded-lg border border-[#D6CEBE] bg-[#FBF9F5]">
                    <button
                      type="button"
                      aria-label="Decrease progress"
                      onClick={() =>
                        onUpdateRow(row.$id, {
                          progress: Math.max(0, row.progress - 1),
                        })
                      }
                      className="px-2.5 py-1.5 text-[#57524C] hover:text-[#181615]"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-[4.5rem] px-2 text-center font-mono text-xs tabular-nums text-[#181615]">
                      Ep / Ch {row.progress}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase progress"
                      onClick={() =>
                        onUpdateRow(row.$id, { progress: row.progress + 1 })
                      }
                      className="px-2.5 py-1.5 text-[#57524C] hover:text-[#181615]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
                    className={`rounded-lg border p-2 transition-colors ${
                      row.is_favorite
                        ? "border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412]"
                        : "border-[#D6CEBE] bg-white text-[#6B645C] hover:text-[#9A3412]"
                    }`}
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={row.is_favorite ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    aria-label="Remove from watchlist"
                    onClick={() => onDeleteRow(row.$id)}
                    className="rounded-lg border border-[#D6CEBE] bg-white p-2 text-[#6B645C] transition-colors hover:border-[#991B1B] hover:text-[#991B1B]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
