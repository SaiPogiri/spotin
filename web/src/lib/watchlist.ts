import { useCallback, useEffect, useMemo, useState } from "react";
import { ID, Query } from "appwrite";
import {
  APPWRITE_CONFIG,
  TABLE_IDS,
  createWatchlistOwnerPermissions,
  isAppwriteConfigured,
  tablesDB,
} from "./appwrite";
import type {
  UpdateWatchlistInput,
  WatchlistRow,
  WatchlistStatus,
} from "../types/spotin";

export const GUEST_WATCHLIST_STORAGE_KEY = "spotin-guest-watchlist";

const VALID_STATUSES: ReadonlySet<WatchlistStatus> = new Set([
  "planned",
  "watching",
  "completed",
  "dropped",
]);

function normalizeStatus(status?: string): WatchlistStatus {
  if (status && VALID_STATUSES.has(status as WatchlistStatus)) {
    return status as WatchlistStatus;
  }
  return "planned";
}

function normalizeProgress(value?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(9999, Math.floor(value)));
}

function readGuestWatchlist(): WatchlistRow[] {
  try {
    const raw = localStorage.getItem(GUEST_WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.item_id === "string" && item.item_id.trim())
      .map((item) => {
        const now = new Date().toISOString();
        const itemId = String(item.item_id).trim().slice(0, 64);
        return {
          $id: typeof item.$id === "string" ? item.$id : `guest_${itemId}`,
          $sequence: "0",
          $tableId: TABLE_IDS.watchlists,
          $databaseId: APPWRITE_CONFIG.databaseId,
          $createdAt: typeof item.$createdAt === "string" ? item.$createdAt : now,
          $updatedAt: typeof item.$updatedAt === "string" ? item.$updatedAt : now,
          $permissions: [],
          user_id: "guest",
          item_id: itemId,
          status: normalizeStatus(item.status),
          progress: normalizeProgress(item.progress),
          is_favorite: Boolean(item.is_favorite),
        };
      });
  } catch {
    return [];
  }
}

function writeGuestWatchlist(rows: WatchlistRow[]): void {
  try {
    const compact = rows.map((row) => ({
      $id: row.$id,
      item_id: row.item_id,
      status: row.status,
      progress: row.progress,
      is_favorite: row.is_favorite,
      $createdAt: row.$createdAt,
      $updatedAt: row.$updatedAt,
    }));
    localStorage.setItem(GUEST_WATCHLIST_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

export interface UseWatchlistResult {
  items: WatchlistRow[];
  loading: boolean;
  storageMode: "appwrite" | "local";
  pendingLocalCount: number;
  isSaved: (itemId: string) => boolean;
  addItem: (itemId: string) => Promise<"appwrite" | "local">;
  updateItem: (rowId: string, patch: UpdateWatchlistInput) => Promise<void>;
  removeItem: (rowId: string) => Promise<void>;
  syncLocalToAccount: () => Promise<number>;
}

export function useWatchlist(userId: string | null): UseWatchlistResult {
  const [items, setItems] = useState<WatchlistRow[]>(() => readGuestWatchlist());
  const [loading, setLoading] = useState(false);
  const [storageMode, setStorageMode] = useState<"appwrite" | "local">("local");
  const [localSnapshot, setLocalSnapshot] = useState<WatchlistRow[]>(() =>
    readGuestWatchlist()
  );

  // Load watchlist whenever auth identity changes.
  useEffect(() => {
    let active = true;

    async function load() {
      const localItems = readGuestWatchlist();
      setLocalSnapshot(localItems);

      if (!userId || !isAppwriteConfigured) {
        if (!active) return;
        setItems(localItems);
        setStorageMode("local");
        return;
      }

      setLoading(true);
      try {
        const res = await tablesDB.listRows({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.watchlists,
          queries: [Query.equal("user_id", [userId]), Query.limit(100)],
        });
        if (!active) return;
        setItems(res.rows as unknown as WatchlistRow[]);
        setStorageMode("appwrite");
      } catch {
        // Gracefully fall back to local state if table is missing or unavailable.
        if (!active) return;
        setItems(localItems);
        setStorageMode("local");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [userId]);

  const savedItemIds = useMemo(
    () => new Set(items.map((row) => row.item_id)),
    [items]
  );

  const pendingLocalCount = useMemo(() => {
    if (!userId || storageMode !== "appwrite") return 0;
    return localSnapshot.filter((row) => !savedItemIds.has(row.item_id)).length;
  }, [userId, storageMode, localSnapshot, savedItemIds]);

  const isSaved = useCallback(
    (itemId: string) => savedItemIds.has(itemId),
    [savedItemIds]
  );

  const addItem = useCallback(
    async (itemId: string): Promise<"appwrite" | "local"> => {
      const cleanItemId = itemId.trim().slice(0, 64);
      if (!cleanItemId) throw new Error("Invalid item identifier.");

      if (savedItemIds.has(cleanItemId)) {
        return storageMode;
      }

      const now = new Date().toISOString();

      if (userId && isAppwriteConfigured && storageMode === "appwrite") {
        try {
          const created = await tablesDB.createRow({
            databaseId: APPWRITE_CONFIG.databaseId,
            tableId: TABLE_IDS.watchlists,
            rowId: ID.unique(),
            data: {
              user_id: userId,
              item_id: cleanItemId,
              status: "planned",
              progress: 0,
              is_favorite: false,
            },
            permissions: createWatchlistOwnerPermissions(userId),
          });
          setItems((prev) =>
            prev.some((r) => r.item_id === cleanItemId)
              ? prev
              : [created as unknown as WatchlistRow, ...prev]
          );
          return "appwrite";
        } catch {
          // Fall through to local save if remote write fails.
        }
      }

      const guestRow: WatchlistRow = {
        $id: `guest_${cleanItemId}`,
        $sequence: "0",
        $tableId: TABLE_IDS.watchlists,
        $databaseId: APPWRITE_CONFIG.databaseId,
        $createdAt: now,
        $updatedAt: now,
        $permissions: [],
        user_id: "guest",
        item_id: cleanItemId,
        status: "planned",
        progress: 0,
        is_favorite: false,
      };
      setItems((prev) => {
        const next = prev.some((r) => r.item_id === cleanItemId)
          ? prev
          : [guestRow, ...prev];
        writeGuestWatchlist(next);
        setLocalSnapshot(next);
        return next;
      });
      return "local";
    },
    [userId, savedItemIds, storageMode]
  );

  const updateItem = useCallback(
    async (rowId: string, patch: UpdateWatchlistInput) => {
      const cleanPatch: UpdateWatchlistInput = {};
      if (patch.status !== undefined) cleanPatch.status = normalizeStatus(patch.status);
      if (patch.progress !== undefined) cleanPatch.progress = normalizeProgress(patch.progress);
      if (patch.is_favorite !== undefined) cleanPatch.is_favorite = Boolean(patch.is_favorite);

      if (userId && isAppwriteConfigured && storageMode === "appwrite" && !rowId.startsWith("guest_")) {
        try {
          const updated = await tablesDB.updateRow({
            databaseId: APPWRITE_CONFIG.databaseId,
            tableId: TABLE_IDS.watchlists,
            rowId,
            data: cleanPatch,
          });
          setItems((prev) =>
            prev.map((row) =>
              row.$id === rowId ? (updated as unknown as WatchlistRow) : row
            )
          );
          return;
        } catch {
          // Fall back to local state update below.
        }
      }

      setItems((prev) => {
        const next = prev.map((row) =>
          row.$id === rowId
            ? { ...row, ...cleanPatch, $updatedAt: new Date().toISOString() }
            : row
        );
        if (!userId || storageMode === "local") {
          writeGuestWatchlist(next);
          setLocalSnapshot(next);
        }
        return next;
      });
    },
    [userId, storageMode]
  );

  const removeItem = useCallback(
    async (rowId: string) => {
      if (userId && isAppwriteConfigured && storageMode === "appwrite" && !rowId.startsWith("guest_")) {
        try {
          await tablesDB.deleteRow({
            databaseId: APPWRITE_CONFIG.databaseId,
            tableId: TABLE_IDS.watchlists,
            rowId,
          });
        } catch {
          // Remove from view even if row was already deleted remotely.
        }
      }

      setItems((prev) => {
        const next = prev.filter((row) => row.$id !== rowId);
        if (!userId || storageMode === "local") {
          writeGuestWatchlist(next);
          setLocalSnapshot(next);
        }
        return next;
      });
    },
    [userId, storageMode]
  );

  const syncLocalToAccount = useCallback(async (): Promise<number> => {
    if (!userId || !isAppwriteConfigured || storageMode !== "appwrite") {
      return 0;
    }
    const localRows = readGuestWatchlist();
    const toSync = localRows.filter((row) => !savedItemIds.has(row.item_id));
    if (toSync.length === 0) return 0;

    let synced = 0;
    const newlyCreated: WatchlistRow[] = [];

    for (const row of toSync) {
      try {
        const created = await tablesDB.createRow({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.watchlists,
          rowId: ID.unique(),
          data: {
            user_id: userId,
            item_id: row.item_id,
            status: normalizeStatus(row.status),
            progress: normalizeProgress(row.progress),
            is_favorite: Boolean(row.is_favorite),
          },
          permissions: createWatchlistOwnerPermissions(userId),
        });
        newlyCreated.push(created as unknown as WatchlistRow);
        synced += 1;
      } catch {
        // Keep unsynced local item so nothing is lost.
      }
    }

    if (newlyCreated.length > 0) {
      setItems((prev) => [...newlyCreated, ...prev]);
      const syncedIds = new Set(newlyCreated.map((r) => r.item_id));
      const remaining = localRows.filter((r) => !syncedIds.has(r.item_id));
      writeGuestWatchlist(remaining);
      setLocalSnapshot(remaining);
    }

    return synced;
  }, [userId, storageMode, savedItemIds]);

  return {
    items,
    loading,
    storageMode,
    pendingLocalCount,
    isSaved,
    addItem,
    updateItem,
    removeItem,
    syncLocalToAccount,
  };
}
