import { useMemo, useState } from "react";
import { CloudUpload, Heart, Minus, Plus, Trash2 } from "lucide-react";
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
  storageMode: "appwrite" | "local";
  pendingLocalCount: number;
  onUpdateRow: (rowId: string, patch: UpdateWatchlistInput) => void;
  onDeleteRow: (rowId: string) => void;
  onSyncLocalToAccount: () => Promise<void>;
  onOpenAuth: () => void;
  onNavigate: (route: SpotinRoute) => void;
}

const STATUS_PILLS: ReadonlyArray<{ id: WatchlistStatus; label: string }> = [
  { id: "planned", label: "Plan to Watch" },
  { id: "watching", label: "Watching" },
  { id: "completed", label: "Completed" },
];

export function WatchlistPage({
  user,
  watchlist,
  entertainment,
  storageMode,
  pendingLocalCount,
  onUpdateRow,
  onDeleteRow,
  onSyncLocalToAccount,
  onOpenAuth,
  onNavigate,
}: WatchlistPageProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | WatchlistStatus>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [syncing, setSyncing] = useState(false);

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

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncLocalToAccount();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Cross-Device Queue
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            {user && storageMode === "appwrite"
              ? `Synced privately to Appwrite TablesDB with owner-only permissions for ${user.email}.`
              : "Guest Mode saves your watchlist locally on this device only (not synced across devices). Sign in for private cloud sync."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap shrink-0"
            >
              Sign in to sync
            </button>
          )}

          {user && pendingLocalCount > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <CloudUpload className="h-4 w-4" aria-hidden={true} />
              <span>
                {syncing
                  ? "Syncing..."
                  : `Sync local items to account (${pendingLocalCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Guest / Merge Notice */}
      {!user ? (
        <div
          role="note"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)]"
        >
          <span>
            Items below are stored locally in this browser (device-only). Create a free
            account anytime to merge and sync them across devices.
          </span>
          <button
            type="button"
            onClick={onOpenAuth}
            className="font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
          >
            Sign in / Register
          </button>
        </div>
      ) : user && storageMode === "local" ? (
        <div
          role="note"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
        >
          Cloud watchlist table is currently unavailable — changes are safely kept on
          this device until Appwrite sync reconnects.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter watchlist by status"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              statusFilter === "all"
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
            }`}
          >
            All
          </button>
          {STATUS_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                statusFilter === pill.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {pill.label}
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
            Save movies, series, or anime from Home, Entertainment, or the Release
            Calendar to track your progress here.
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
                className="spotin-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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

                  <div className="flex flex-wrap items-center gap-2.5">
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
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-rose-500/50 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                {/* Simple Status Toggles */}
                <div
                  role="group"
                  aria-label={`Set status for ${title}`}
                  className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3"
                >
                  {STATUS_PILLS.map((pill) => {
                    const active = row.status === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => onUpdateRow(row.$id, { status: pill.id })}
                        className={`rounded-full border px-3.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
