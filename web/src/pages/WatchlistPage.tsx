import { useMemo, useState } from "react";
import {
  CalendarPlus,
  CloudUpload,
  Heart,
  ListPlus,
  Minus,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { PosterArtwork } from "../components/PosterArtwork";
import {
  createPublicList,
  deletePublicList,
  getPublicLists,
} from "../lib/data/SpotinDataAdapter";
import { buildGoogleCalendarUrl, shareSpotinItem } from "../lib/url";
import type {
  AuthUser,
  EntertainmentItemRow,
  PublicCollectionList,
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
  onNotify?: (message: string) => void;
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
  onNotify,
}: WatchlistPageProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | WatchlistStatus>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [publicLists, setPublicLists] = useState<PublicCollectionList[]>(() =>
    getPublicLists()
  );
  const [showListForm, setShowListForm] = useState(false);
  const [listTitle, setListTitle] = useState("");
  const [listDescription, setListDescription] = useState("");
  const [listTags, setListTags] = useState("");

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

  const handleCreateList = (event: React.FormEvent) => {
    event.preventDefault();
    if (!listTitle.trim()) return;
    const itemIds = watchlist.slice(0, 15).map((w) => w.item_id);
    const parsedTags = listTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    createPublicList({
      title: listTitle,
      description:
        listDescription.trim() ||
        "A personal Spotin collection curated from saved picks.",
      authorName: user?.name || user?.email?.split("@")[0] || "Spotin Member",
      itemIds,
      tags: parsedTags.length > 0 ? parsedTags : ["Curated"],
    });
    setPublicLists(getPublicLists());
    setListTitle("");
    setListDescription("");
    setListTags("");
    setShowListForm(false);
    onNotify?.("Collection created and ready to share.");
  };

  const handleDeleteList = (listId: string) => {
    deletePublicList(listId);
    setPublicLists(getPublicLists());
    onNotify?.("Collection removed.");
  };

  const handleShareList = async (list: PublicCollectionList) => {
    const result = await shareSpotinItem({
      id: list.id,
      title: list.title,
      text: list.description,
    });
    if (result === "shared") onNotify?.("Collection shared.");
    else if (result === "copied") onNotify?.("Collection link copied to clipboard.");
    else onNotify?.("Could not share right now.");
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Saved Queue &amp; Collections
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Watchlist
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            {user && storageMode === "appwrite"
              ? `Saved privately to your account (${user.email}) across all your devices.`
              : "Browsing as Guest — sign in to save your watchlist across devices."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="spotin-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Sign in to save
            </button>
          )}

          {user && pendingLocalCount > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="spotin-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <CloudUpload className="h-4 w-4" aria-hidden={true} />
              <span>
                {syncing
                  ? "Saving..."
                  : `Move saved items to account (${pendingLocalCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Guest / Notice */}
      {!user ? (
        <div
          role="note"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)]"
        >
          <span>
            Browsing as Guest — items saved here stay on this device. Sign in anytime to
            keep them across all your devices.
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
          className="rounded-2xl border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/10 px-4 py-3 text-xs text-indigo-800 dark:text-indigo-200"
        >
          Cloud backup is temporarily unavailable — your changes are safely saved on this
          device for now.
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
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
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
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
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
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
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
            className="spotin-btn-primary mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            Browse Entertainment
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRows.map((row) => {
            const linkedItem = itemsById.get(row.item_id);
            const title = linkedItem?.title ?? `Saved Title`;
            const subtitle = linkedItem
              ? `${linkedItem.type} · ${(linkedItem.genres ?? []).join(" / ") || linkedItem.source}`
              : "Saved item";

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

                    {linkedItem?.release_date && (
                      <a
                        href={buildGoogleCalendarUrl({
                          title: `${title} (${linkedItem.type})`,
                          startDate: linkedItem.release_date,
                          details: linkedItem.synopsis ?? "Saved on Spotin",
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/60"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                        <span>Google Calendar</span>
                      </a>
                    )}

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
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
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

      {/* Shareable Public Lists & Collections */}
      <section aria-labelledby="public-lists-heading" className="space-y-5 border-t border-[var(--border)] pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--accent)]">
              Curated &amp; Shareable
            </p>
            <h2
              id="public-lists-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--text)]"
            >
              Public Lists &amp; Collections
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Bundle your favorite titles or local hangouts into themed lists you can share in one tap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowListForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0"
          >
            {showListForm ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <ListPlus className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>Create List</span>
              </>
            )}
          </button>
        </div>

        {showListForm && (
          <form
            onSubmit={handleCreateList}
            className="spotin-card space-y-4 rounded-2xl p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-list-title"
                  className="text-xs font-semibold text-[var(--text)]"
                >
                  List Title
                </label>
                <input
                  id="new-list-title"
                  type="text"
                  required
                  maxLength={100}
                  value={listTitle}
                  onChange={(e) => setListTitle(e.target.value)}
                  placeholder="e.g. Best Weekend Hangouts"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="new-list-tags"
                  className="text-xs font-semibold text-[var(--text)]"
                >
                  Tags (comma separated)
                </label>
                <input
                  id="new-list-tags"
                  type="text"
                  maxLength={100}
                  value={listTags}
                  onChange={(e) => setListTags(e.target.value)}
                  placeholder="e.g. Sci-Fi, Weekend, Friends"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-list-description"
                className="text-xs font-semibold text-[var(--text)]"
              >
                Short Description
              </label>
              <textarea
                id="new-list-description"
                rows={2}
                maxLength={300}
                value={listDescription}
                onChange={(e) => setListDescription(e.target.value)}
                placeholder="Tell friends what makes this list worth checking out..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--muted)]">
                Includes {Math.min(15, watchlist.length)} item
                {watchlist.length === 1 ? "" : "s"} from your current watchlist.
              </span>
              <button
                type="submit"
                className="spotin-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Save Public List
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {publicLists.map((list) => {
            const isDefault = list.authorName === "Spotin Picks";
            return (
              <article
                key={list.id}
                className="spotin-card flex flex-col justify-between rounded-2xl p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {list.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h3 className="font-display text-lg font-semibold leading-snug text-[var(--text)]">
                    {list.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {list.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <span className="text-[var(--muted)] truncate">
                    By {list.authorName}
                    {list.itemIds.length > 0 ? ` · ${list.itemIds.length} saved` : ""}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleShareList(list)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-semibold text-[var(--accent)] hover:border-[var(--accent)]/60"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Share</span>
                    </button>
                    {!isDefault && (
                      <button
                        type="button"
                        aria-label={`Delete ${list.title}`}
                        onClick={() => handleDeleteList(list.id)}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5 text-[var(--muted)] hover:border-rose-500/50 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
