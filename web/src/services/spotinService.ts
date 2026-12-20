import { ID, Query } from "appwrite";
import {
  APPWRITE_CONFIG,
  TABLE_IDS,
  account,
  createPublicEventOwnerPermissions,
  createWatchlistOwnerPermissions,
  isAppwriteConfigured,
  tablesDB,
} from "../lib/appwrite";
import { setStoredJoinMode } from "./eventSocialService";
import { sanitizeExternalUrl, sanitizeSearchQuery } from "../lib/url";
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
  EventJoinMode,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SubmitDiscoveryInput,
  UpdateWatchlistInput,
  VerificationStatus,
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
        "Featured picks for you — browse movies, shows, anime, sports, and local deals anytime.",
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
        queries: [Query.limit(100), Query.orderAsc("start_date")],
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

    const finalEnt = useEntFallback
      ? PREVIEW_ENTERTAINMENT
      : (entRes.rows as unknown as EntertainmentItemRow[]);
    const finalEvents = useEvtFallback
      ? PREVIEW_EVENTS
      : (evtRes.rows as unknown as LocalEventRow[]);
    const finalPromos = usePromoFallback
      ? PREVIEW_PROMOTIONS
      : (promoRes.rows as unknown as PromotionRow[]);

    if (import.meta.env.DEV) {
      const movieCount = finalEnt.filter((r) => r.type.toLowerCase() === "movie").length;
      const seriesCount = finalEnt.filter((r) => r.type.toLowerCase() === "series").length;
      const animeCount = finalEnt.filter((r) => r.type.toLowerCase() === "anime").length;
      console.info(
        `[SpotinCatalog] Ent(${useEntFallback ? "fallback" : "appwrite"}): ${movieCount} movies, ${seriesCount} series, ${animeCount} anime | Events(${useEvtFallback ? "fallback" : "appwrite"}): ${finalEvents.length} | Promos(${usePromoFallback ? "fallback" : "appwrite"}): ${finalPromos.length} | News(${useNewsFallback ? "fallback" : "appwrite"}): ${newsFeed.length}`
      );
    }

    return {
      entertainment: finalEnt,
      events: finalEvents,
      promotions: finalPromos,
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
        "Showing featured picks for you while live updates refresh.",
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

export interface SubmitDiscoveryResult {
  kind: "event" | "promotion";
  row: LocalEventRow | PromotionRow;
  savedTo: "appwrite" | "session-local";
}

function toIsoStartOrDefault(raw?: string): string {
  if (raw && raw.trim()) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

export async function submitDiscoveryItem(
  userId: string | null,
  input: SubmitDiscoveryInput
): Promise<SubmitDiscoveryResult> {
  const isPromo =
    input.category === "Restaurant Offers" || input.category === "Goodies";
  const nowIso = new Date().toISOString();
  const cleanTitle = input.title.trim().slice(0, 200);
  const cleanCity = input.city.trim().slice(0, 120);
  const cleanVenue = input.venue.trim().slice(0, 200);
  const cleanAddress = (input.address ?? "").trim().slice(0, 240) || null;
  const cleanSourceUrl = sanitizeExternalUrl((input.sourceUrl ?? "").trim());

  if (isPromo) {
    const endDateIso = input.endDate ? toIsoStartOrDefault(input.endDate) : null;
    const minBillVal =
      typeof input.minBill === "number" && Number.isFinite(input.minBill) && input.minBill >= 0
        ? input.minBill
        : 0;
    const benefitText =
      (input.terms ?? "").trim().slice(0, 600) ||
      "Community-submitted local offer. Please confirm terms directly at the venue.";

    if (userId && isAppwriteConfigured) {
      try {
        // Store only non-GPS public metadata columns present in spotin_db schema.
        const created = await tablesDB.createRow({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.promotions,
          rowId: ID.unique(),
          data: {
            title: cleanTitle,
            brand: cleanVenue,
            category: input.category,
            city: cleanCity,
            min_bill: minBillVal,
            benefit_details: benefitText,
            end_date: endDateIso,
            source_url: cleanSourceUrl,
            verification_status: "community_reported",
            last_checked_at: nowIso,
          },
        });
        return {
          kind: "promotion",
          row: {
            ...(created as unknown as PromotionRow),
            address: cleanAddress,
          },
          savedTo: "appwrite",
        };
      } catch {
        // Fall back gracefully to session-local record if table permissions restrict writes.
      }
    }

    const localPromo: PromotionRow = {
      $id: `local_promo_${Date.now()}`,
      $sequence: "0",
      $tableId: TABLE_IDS.promotions,
      $databaseId: APPWRITE_CONFIG.databaseId,
      $createdAt: nowIso,
      $updatedAt: nowIso,
      $permissions: [],
      title: cleanTitle,
      brand: cleanVenue,
      category: input.category,
      city: cleanCity,
      address: cleanAddress,
      min_bill: minBillVal,
      benefit_details: benefitText,
      end_date: endDateIso,
      source_url: cleanSourceUrl,
      verification_status: "community_reported",
      last_checked_at: nowIso,
    };
    return { kind: "promotion", row: localPromo, savedTo: "session-local" };
  }

  const startDateIso = toIsoStartOrDefault(input.startDate);
  const endDateIso = input.endDate ? toIsoStartOrDefault(input.endDate) : null;
  const joinMode: EventJoinMode = input.joinMode === "approval" ? "approval" : "direct";

  if (userId && isAppwriteConfigured) {
    const baseData = {
      title: cleanTitle,
      category: input.category,
      city: cleanCity,
      venue: cleanVenue,
      start_date: startDateIso,
      end_date: endDateIso,
      source_url: cleanSourceUrl,
      verification_status: "community_submitted",
      last_checked_at: nowIso,
    };
    const permissions = createPublicEventOwnerPermissions(userId);
    try {
      let created: unknown;
      try {
        created = await tablesDB.createRow({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.localEvents,
          rowId: ID.unique(),
          data: { ...baseData, join_mode: joinMode },
          permissions,
        });
      } catch (innerErr) {
        const msg = String((innerErr as { message?: string })?.message ?? innerErr);
        if (/unknown attribute|join_mode/i.test(msg)) {
          created = await tablesDB.createRow({
            databaseId: APPWRITE_CONFIG.databaseId,
            tableId: TABLE_IDS.localEvents,
            rowId: ID.unique(),
            data: baseData,
            permissions,
          });
        } else {
          throw innerErr;
        }
      }
      const createdRow = created as unknown as LocalEventRow;
      setStoredJoinMode(createdRow.$id, joinMode);
      return {
        kind: "event",
        row: {
          ...createdRow,
          address: cleanAddress,
          state: input.state?.trim() || null,
          join_mode: joinMode,
          created_by: userId,
        },
        savedTo: "appwrite",
      };
    } catch (err) {
      console.error("[SpotinCreateEvent]", err);
      const detail =
        err instanceof Error && err.message ? err.message : "Permission denied or network error.";
      throw new Error(
        `Could not publish event to the live database (${detail}). Please verify you are signed in and try again.`
      );
    }
  }

  const localId = `local_evt_${Date.now()}`;
  setStoredJoinMode(localId, joinMode);
  const localEvent: LocalEventRow = {
    $id: localId,
    $sequence: "0",
    $tableId: TABLE_IDS.localEvents,
    $databaseId: APPWRITE_CONFIG.databaseId,
    $createdAt: nowIso,
    $updatedAt: nowIso,
    $permissions: [],
    title: cleanTitle,
    category: input.category,
    city: cleanCity,
    state: input.state?.trim() || null,
    venue: cleanVenue,
    address: cleanAddress,
    start_date: startDateIso,
    end_date: endDateIso,
    source_url: cleanSourceUrl,
    verification_status: "community_submitted",
    last_checked_at: nowIso,
    join_mode: joinMode,
    created_by: userId ?? null,
  };
  return { kind: "event", row: localEvent, savedTo: "session-local" };
}

export async function updatePublicEventRow(
  userId: string | null,
  rowId: string,
  patch: Partial<
    Pick<
      LocalEventRow,
      "title" | "city" | "venue" | "category" | "start_date" | "end_date" | "source_url" | "join_mode"
    >
  >
): Promise<LocalEventRow> {
  if (!userId || !isAppwriteConfigured) {
    throw new Error("Sign in to edit a published event.");
  }
  const nowIso = new Date().toISOString();
  const payload = { ...patch, last_checked_at: nowIso };
  if (patch.join_mode === "approval" || patch.join_mode === "direct") {
    setStoredJoinMode(rowId, patch.join_mode);
  }
  let updated: unknown;
  try {
    updated = await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: TABLE_IDS.localEvents,
      rowId,
      data: payload,
    });
  } catch (err) {
    const msg = String((err as { message?: string })?.message ?? err);
    if ("join_mode" in payload && /unknown attribute|join_mode/i.test(msg)) {
      const { join_mode: _ignored, ...fallbackPayload } = payload;
      updated = await tablesDB.updateRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.localEvents,
        rowId,
        data: fallbackPayload,
      });
    } else {
      throw err;
    }
  }
  const updatedRow = updated as unknown as LocalEventRow;
  return patch.join_mode ? { ...updatedRow, join_mode: patch.join_mode } : updatedRow;
}

export async function deletePublicEventRow(
  userId: string | null,
  rowId: string
): Promise<void> {
  if (!userId || !isAppwriteConfigured) {
    throw new Error("Sign in to delete a published event.");
  }
  await tablesDB.deleteRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: TABLE_IDS.localEvents,
    rowId,
  });
}

export async function updateDiscoveryVerification(
  userId: string | null,
  kind: "event" | "promotion",
  rowId: string,
  status: VerificationStatus
): Promise<{ savedTo: "appwrite" | "session-local"; lastCheckedAt: string }> {
  const nowIso = new Date().toISOString();
  const isLocalPreviewId =
    rowId.startsWith("local_") || rowId.startsWith("evt_") || rowId.startsWith("promo_");

  if (userId && isAppwriteConfigured && !isLocalPreviewId) {
    try {
      await tablesDB.updateRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: kind === "event" ? TABLE_IDS.localEvents : TABLE_IDS.promotions,
        rowId,
        data: {
          verification_status: status,
          last_checked_at: nowIso,
        },
      });
      return { savedTo: "appwrite", lastCheckedAt: nowIso };
    } catch {
      // Fall back to session-local feedback if permissions prevent direct updates.
    }
  }

  return { savedTo: "session-local", lastCheckedAt: nowIso };
}
