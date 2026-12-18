import { ID, Query } from "appwrite";
import {
  APPWRITE_CONFIG,
  TABLE_IDS,
  account,
  createWatchlistOwnerPermissions,
  isAppwriteConfigured,
  tablesDB,
} from "../lib/appwrite";
import { sanitizeSearchQuery } from "../lib/url";
import {
  PREVIEW_ENTERTAINMENT,
  PREVIEW_EVENTS,
  PREVIEW_NEWS,
  PREVIEW_PROMOTIONS,
} from "../data/curatedPreview";
import type {
  AuthUser,
  CreateWatchlistInput,
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  UpdateWatchlistInput,
  WatchlistRow,
  WatchlistStatus,
} from "../types/spotin";

// Session-only in-memory store for Guest Mode (no user data persisted in localStorage).
let guestSessionWatchlist: WatchlistRow[] = [];

const VALID_STATUSES: ReadonlySet<WatchlistStatus> = new Set([
  "planned",
  "watching",
  "completed",
  "dropped",
]);

function normalizeStatus(status?: WatchlistStatus): WatchlistStatus {
  if (status && VALID_STATUSES.has(status)) return status;
  return "planned";
}

function normalizeProgress(value?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(9999, Math.floor(value)));
}

export interface CatalogFallbackFlags {
  entertainment: boolean;
  events: boolean;
  promotions: boolean;
  newsFeed: boolean;
}

export interface CatalogBundle {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  newsFeed: NewsFeedRow[];
  sourceMode: "appwrite" | "guest-preview";
  fallbackFlags: CatalogFallbackFlags;
  notice?: string;
}

export async function fetchDiscoveryCatalog(searchQuery?: string): Promise<CatalogBundle> {
  const safeQuery = sanitizeSearchQuery(searchQuery ?? "");

  if (!isAppwriteConfigured) {
    return {
      entertainment: filterPreviewEntertainment(PREVIEW_ENTERTAINMENT, safeQuery),
      events: PREVIEW_EVENTS,
      promotions: PREVIEW_PROMOTIONS,
      newsFeed: PREVIEW_NEWS,
      sourceMode: "guest-preview",
      fallbackFlags: {
        entertainment: true,
        events: true,
        promotions: true,
        newsFeed: true,
      },
      notice:
        "Preview Mode active — showing curated public catalog. Connect Appwrite environment variables for live database sync.",
    };
  }

  try {
    const entertainmentQueries = [Query.limit(100), Query.orderDesc("$createdAt")];
    if (safeQuery.length > 0) {
      entertainmentQueries.push(Query.search("title", safeQuery));
    }

    const [entRes, evtRes, promoRes] = await Promise.all([
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.entertainmentItems,
        queries: entertainmentQueries,
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.localEvents,
        queries: [Query.limit(50), Query.orderAsc("start_date")],
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.promotions,
        queries: [Query.limit(50), Query.orderAsc("city")],
      }),
    ]);

    const useEntFallback = entRes.rows.length === 0 && safeQuery.length === 0;
    const useEvtFallback = evtRes.rows.length === 0;
    const usePromoFallback = promoRes.rows.length === 0;

    let newsFeed: NewsFeedRow[] = PREVIEW_NEWS;
    let useNewsFallback = true;
    try {
      const newsRes = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.newsFeed,
        queries: [Query.limit(40), Query.orderDesc("published_at")],
      });
      if (newsRes.rows.length > 0) {
        newsFeed = newsRes.rows as unknown as NewsFeedRow[];
        useNewsFallback = false;
      }
    } catch {
      newsFeed = PREVIEW_NEWS;
      useNewsFallback = true;
    }

    return {
      entertainment: useEntFallback
        ? PREVIEW_ENTERTAINMENT
        : (entRes.rows as unknown as EntertainmentItemRow[]),
      events: useEvtFallback
        ? PREVIEW_EVENTS
        : (evtRes.rows as unknown as LocalEventRow[]),
      promotions: usePromoFallback
        ? PREVIEW_PROMOTIONS
        : (promoRes.rows as unknown as PromotionRow[]),
      newsFeed,
      sourceMode: "appwrite",
      fallbackFlags: {
        entertainment: useEntFallback,
        events: useEvtFallback,
        promotions: usePromoFallback,
        newsFeed: useNewsFallback,
      },
    };
  } catch {
    return {
      entertainment: filterPreviewEntertainment(PREVIEW_ENTERTAINMENT, safeQuery),
      events: PREVIEW_EVENTS,
      promotions: PREVIEW_PROMOTIONS,
      newsFeed: PREVIEW_NEWS,
      sourceMode: "guest-preview",
      fallbackFlags: {
        entertainment: true,
        events: true,
        promotions: true,
        newsFeed: true,
      },
      notice:
        "Live catalog temporarily unavailable. Showing curated preview listings instead.",
    };
  }
}

function filterPreviewEntertainment(
  items: EntertainmentItemRow[],
  searchQuery?: string
): EntertainmentItemRow[] {
  const q = sanitizeSearchQuery(searchQuery ?? "").toLowerCase();
  if (!q) return items;
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      (item.synopsis ?? "").toLowerCase().includes(q)
  );
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!isAppwriteConfigured) return null;
  try {
    return await account.get();
  } catch {
    return null;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  await account.createEmailPasswordSession({
    email: email.trim(),
    password,
  });
  return account.get();
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string
): Promise<AuthUser> {
  const cleanName = name.trim().slice(0, 128);
  const cleanEmail = email.trim();
  await account.create({
    userId: ID.unique(),
    email: cleanEmail,
    password,
    name: cleanName,
  });
  await account.createEmailPasswordSession({ email: cleanEmail, password });
  return account.get();
}

export async function signOutCurrentUser(): Promise<void> {
  if (!isAppwriteConfigured) return;
  await account.deleteSession({ sessionId: "current" });
}

export async function fetchUserWatchlist(userId: string | null): Promise<WatchlistRow[]> {
  if (!userId || !isAppwriteConfigured) {
    return [...guestSessionWatchlist];
  }

  const response = await tablesDB.listRows({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    queries: [Query.equal("user_id", [userId]), Query.limit(100)],
  });
  return response.rows as unknown as WatchlistRow[];
}

export async function createWatchlistRow(
  userId: string | null,
  input: CreateWatchlistInput
): Promise<WatchlistRow> {
  const cleanItemId = input.item_id.trim().slice(0, 64);
  if (!cleanItemId) {
    throw new Error("Invalid catalog item reference.");
  }

  const safeStatus = normalizeStatus(input.status);
  const safeProgress = normalizeProgress(input.progress);
  const safeFavorite = Boolean(input.is_favorite);

  if (!userId || !isAppwriteConfigured) {
    const duplicate = guestSessionWatchlist.find((row) => row.item_id === cleanItemId);
    if (duplicate) return duplicate;

    const now = new Date().toISOString();
    const guestRow: WatchlistRow = {
      $id: `guest_${cleanItemId}`,
      $sequence: String(guestSessionWatchlist.length + 1),
      $tableId: TABLE_IDS.watchlists,
      $databaseId: APPWRITE_CONFIG.databaseId,
      $createdAt: now,
      $updatedAt: now,
      $permissions: [],
      user_id: "guest",
      item_id: cleanItemId,
      status: safeStatus,
      progress: safeProgress,
      is_favorite: safeFavorite,
    };
    guestSessionWatchlist = [guestRow, ...guestSessionWatchlist];
    return guestRow;
  }

  const created = await tablesDB.createRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId: ID.unique(),
    data: {
      user_id: userId,
      item_id: cleanItemId,
      status: safeStatus,
      progress: safeProgress,
      is_favorite: safeFavorite,
    },
    permissions: createWatchlistOwnerPermissions(userId),
  });

  return created as unknown as WatchlistRow;
}

export async function updateWatchlistRow(
  userId: string | null,
  rowId: string,
  patch: UpdateWatchlistInput
): Promise<WatchlistRow> {
  const cleanPatch: UpdateWatchlistInput = {};
  if (patch.status !== undefined) cleanPatch.status = normalizeStatus(patch.status);
  if (patch.progress !== undefined) cleanPatch.progress = normalizeProgress(patch.progress);
  if (patch.is_favorite !== undefined) cleanPatch.is_favorite = Boolean(patch.is_favorite);

  if (!userId || !isAppwriteConfigured) {
    const next = guestSessionWatchlist.map((row) =>
      row.$id === rowId
        ? {
            ...row,
            ...cleanPatch,
            $updatedAt: new Date().toISOString(),
          }
        : row
    );
    guestSessionWatchlist = next;
    const found = next.find((row) => row.$id === rowId);
    if (!found) {
      throw new Error("Watchlist item not found.");
    }
    return found;
  }

  const updated = await tablesDB.updateRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId,
    data: cleanPatch,
  });

  return updated as unknown as WatchlistRow;
}

export async function deleteWatchlistRow(
  userId: string | null,
  rowId: string
): Promise<void> {
  if (!userId || !isAppwriteConfigured) {
    guestSessionWatchlist = guestSessionWatchlist.filter((row) => row.$id !== rowId);
    return;
  }

  await tablesDB.deleteRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId,
  });
}
