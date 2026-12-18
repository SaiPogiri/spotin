import { ID, Query } from "appwrite";
import {
  APPWRITE_CONFIG,
  TABLE_IDS,
  account,
  createWatchlistOwnerPermissions,
  isAppwriteConfigured,
  tablesDB,
} from "../lib/appwrite";
import {
  PREVIEW_ENTERTAINMENT,
  PREVIEW_EVENTS,
  PREVIEW_PROMOTIONS,
} from "../data/curatedPreview";
import type {
  AuthUser,
  CreateWatchlistInput,
  EntertainmentItemRow,
  LocalEventRow,
  PromotionRow,
  UpdateWatchlistInput,
  WatchlistRow,
} from "../types/spotin";

const GUEST_WATCHLIST_KEY = "spotin_guest_watchlist_v1";

export interface CatalogBundle {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  sourceMode: "appwrite" | "guest-preview";
  notice?: string;
}

export async function fetchDiscoveryCatalog(searchQuery?: string): Promise<CatalogBundle> {
  if (!isAppwriteConfigured) {
    return {
      entertainment: filterPreviewEntertainment(PREVIEW_ENTERTAINMENT, searchQuery),
      events: PREVIEW_EVENTS,
      promotions: PREVIEW_PROMOTIONS,
      sourceMode: "guest-preview",
      notice:
        "Guest Mode preview catalog active. Configure VITE_APPWRITE_* environment variables to query live Appwrite TablesDB rows.",
    };
  }

  try {
    const entertainmentQueries = [Query.limit(50), Query.orderDesc("$createdAt")];
    if (searchQuery && searchQuery.trim().length > 0) {
      entertainmentQueries.push(Query.search("title", searchQuery.trim()));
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

    const entertainment = entRes.rows as unknown as EntertainmentItemRow[];
    const events = evtRes.rows as unknown as LocalEventRow[];
    const promotions = promoRes.rows as unknown as PromotionRow[];

    return {
      entertainment,
      events,
      promotions,
      sourceMode: "appwrite",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reach Appwrite TablesDB.";
    return {
      entertainment: filterPreviewEntertainment(PREVIEW_ENTERTAINMENT, searchQuery),
      events: PREVIEW_EVENTS,
      promotions: PREVIEW_PROMOTIONS,
      sourceMode: "guest-preview",
      notice: `Showing preview catalog (${message}).`,
    };
  }
}

function filterPreviewEntertainment(
  items: EntertainmentItemRow[],
  searchQuery?: string
): EntertainmentItemRow[] {
  const q = searchQuery?.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => item.title.toLowerCase().includes(q));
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
  await account.createEmailPasswordSession({ email, password });
  return account.get();
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string
): Promise<AuthUser> {
  await account.create({
    userId: ID.unique(),
    email,
    password,
    name,
  });
  await account.createEmailPasswordSession({ email, password });
  return account.get();
}

export async function signOutCurrentUser(): Promise<void> {
  if (!isAppwriteConfigured) return;
  await account.deleteSession({ sessionId: "current" });
}

export async function fetchUserWatchlist(userId: string | null): Promise<WatchlistRow[]> {
  if (!userId || !isAppwriteConfigured) {
    return readGuestWatchlist();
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
  if (!userId || !isAppwriteConfigured) {
    const existing = readGuestWatchlist();
    const duplicate = existing.find((row) => row.item_id === input.item_id);
    if (duplicate) return duplicate;

    const now = new Date().toISOString();
    const guestRow: WatchlistRow = {
      $id: `guest_${input.item_id}`,
      $sequence: String(existing.length + 1),
      $tableId: TABLE_IDS.watchlists,
      $databaseId: APPWRITE_CONFIG.databaseId,
      $createdAt: now,
      $updatedAt: now,
      $permissions: [],
      user_id: "guest",
      item_id: input.item_id,
      status: input.status ?? "planned",
      progress: input.progress ?? 0,
      is_favorite: input.is_favorite ?? false,
    };
    const next = [guestRow, ...existing];
    writeGuestWatchlist(next);
    return guestRow;
  }

  const created = await tablesDB.createRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId: ID.unique(),
    data: {
      user_id: userId,
      item_id: input.item_id,
      status: input.status ?? "planned",
      progress: input.progress ?? 0,
      is_favorite: input.is_favorite ?? false,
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
  if (!userId || !isAppwriteConfigured) {
    const rows = readGuestWatchlist();
    const updated = rows.map((row) =>
      row.$id === rowId
        ? {
            ...row,
            ...patch,
            $updatedAt: new Date().toISOString(),
          }
        : row
    );
    writeGuestWatchlist(updated);
    const found = updated.find((row) => row.$id === rowId);
    if (!found) {
      throw new Error("Watchlist item not found.");
    }
    return found;
  }

  const updated = await tablesDB.updateRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId,
    data: patch,
  });

  return updated as unknown as WatchlistRow;
}

export async function deleteWatchlistRow(
  userId: string | null,
  rowId: string
): Promise<void> {
  if (!userId || !isAppwriteConfigured) {
    const rows = readGuestWatchlist().filter((row) => row.$id !== rowId);
    writeGuestWatchlist(rows);
    return;
  }

  await tablesDB.deleteRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.watchlists,
    rowId,
  });
}

function readGuestWatchlist(): WatchlistRow[] {
  try {
    const raw = localStorage.getItem(GUEST_WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WatchlistRow[]) : [];
  } catch {
    return [];
  }
}

function writeGuestWatchlist(rows: WatchlistRow[]): void {
  try {
    localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(rows));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}
