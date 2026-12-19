import { PROVIDER_CONFIG } from "../../config/appConfig";
import {
  type CatalogBundle,
  type SubmitDiscoveryResult,
  createWatchlistRow,
  deleteWatchlistRow,
  fetchDiscoveryCatalog,
  fetchUserWatchlist,
  submitDiscoveryItem,
  updateDiscoveryVerification,
  updateWatchlistRow,
} from "../../services/spotinService";
import type {
  CreateWatchlistInput,
  EventRsvpRecord,
  ListingIssueReason,
  ListingReport,
  LocalEventRow,
  PendingSubmission,
  PromotionRow,
  PublicCollectionList,
  QuickTitleStatus,
  ReviewQueueStatus,
  ReviewTag,
  RsvpStatus,
  SocialTargetType,
  SubmitDiscoveryInput,
  SyncHealthLog,
  ThreadedComment,
  ThreadedReply,
  UpdateWatchlistInput,
  UserReview,
  VerificationStatus,
  WatchlistRow,
} from "../../types/spotin";
import type { EntertainmentItemRow } from "../../types/spotin";

/**
 * Database-swappable data adapter contract.
 * Replace the default adapter below with Supabase, PostgreSQL, or Turso
 * implementations without touching page or component files.
 */
export interface ISpotinDataAdapter {
  fetchCatalog(searchQuery?: string): Promise<CatalogBundle>;
  fetchWatchlist(userId: string | null): Promise<WatchlistRow[]>;
  addWatchlistItem(
    userId: string | null,
    input: CreateWatchlistInput
  ): Promise<WatchlistRow>;
  updateWatchlistItem(
    userId: string | null,
    rowId: string,
    patch: UpdateWatchlistInput
  ): Promise<WatchlistRow>;
  deleteWatchlistItem(userId: string | null, rowId: string): Promise<void>;
  submitDiscovery(
    userId: string | null,
    input: SubmitDiscoveryInput
  ): Promise<SubmitDiscoveryResult>;
  updateVerification(
    userId: string | null,
    kind: "event" | "promotion",
    rowId: string,
    status: VerificationStatus
  ): Promise<{ savedTo: "appwrite" | "session-local"; lastCheckedAt: string }>;
}

export type DataProvider = ISpotinDataAdapter;

export const SpotinDataAdapter: ISpotinDataAdapter = {
  fetchCatalog: fetchDiscoveryCatalog,
  fetchWatchlist: fetchUserWatchlist,
  addWatchlistItem: createWatchlistRow,
  updateWatchlistItem: updateWatchlistRow,
  deleteWatchlistItem: deleteWatchlistRow,
  submitDiscovery: submitDiscoveryItem,
  updateVerification: updateDiscoveryVerification,
};

export function createDataProvider(): DataProvider {
  switch (PROVIDER_CONFIG.DATA_PROVIDER) {
    case "supabase":
    case "firebase":
    case "rest":
      // Buyer plug-in point: return your replacement DataProvider implementation here.
      return SpotinDataAdapter;
    case "appwrite":
    default:
      return SpotinDataAdapter;
  }
}

// Lightweight local social & community persistence keys (strictly public/non-sensitive data).
const REVIEWS_KEY = "spotin-reviews-v1";
const COMMENTS_KEY = "spotin-comments-v1";
const RSVPS_KEY = "spotin-event-rsvps-v1";
const WATCHED_EPISODES_KEY = "spotin-episode-checkins-v1";
const LISTS_KEY = "spotin-public-lists-v1";
const REMINDERS_KEY = "spotin-reminders-v1";
const REMINDERS_GLOBAL_KEY = "spotin-smart-reminders-enabled";
const SUBMISSIONS_KEY = "spotin-pending-submissions-v1";
const PRIVATE_EVENTS_KEY = "spotin-private-events-v1";
const INTERESTS_KEY = "spotin-user-interests-v1";
const INTERESTS_ONBOARDED_KEY = "spotin-interests-onboarded-v1";
const ANIME_FOLLOW_KEY = "spotin-follow-anime-hub-v1";
const LISTING_REPORTS_KEY = "spotin-listing-reports-v1";
const MANAGED_EVENTS_KEY = "spotin-managed-events-v1";
const STATUS_OVERRIDES_KEY = "spotin-event-status-overrides-v1";
const SYNC_HEALTH_KEY = "spotin-sync-health-v1";
const LANGUAGE_PREF_KEY = "spotin-language-pref-v1";
const DIGEST_FREQ_KEY = "spotin-event-digest-v1";
const ATTENDANCE_VIS_KEY = "spotin-attendance-visibility-v1";
const REDEEMED_PASSES_KEY = "spotin-redeemed-qr-passes-v1";
const LIVE_ITEMS_CACHE_KEY = "spotin-live-items-cache-v1";
const QUICK_STATUS_KEY = "spotin-quick-title-status-v1";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

// --- Reviews & Ratings ---
export function getAllReviews(): UserReview[] {
  return readJson<UserReview[]>(REVIEWS_KEY, []);
}

export function getReviewsForTarget(
  targetType: SocialTargetType,
  targetId: string
): UserReview[] {
  return getAllReviews()
    .filter((r) => r.targetType === targetType && r.targetId === targetId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRatingSummary(
  targetType: SocialTargetType,
  targetId: string
): { average: number | null; count: number } {
  const rows = getReviewsForTarget(targetType, targetId);
  if (rows.length === 0) return { average: null, count: 0 };
  const total = rows.reduce((sum, r) => sum + r.rating, 0);
  return { average: Number((total / rows.length).toFixed(1)), count: rows.length };
}

export function saveReview(params: {
  id?: string;
  targetType: SocialTargetType;
  targetId: string;
  authorId: string;
  authorName: string;
  rating: number;
  body: string;
  tag?: ReviewTag | null;
  isSpoiler: boolean;
}): UserReview {
  const all = getAllReviews();
  const now = new Date().toISOString();
  const safeRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const cleanBody = params.body.trim().slice(0, 1200);
  const cleanTag = params.tag ?? null;

  if (params.id) {
    const next = all.map((r) =>
      r.id === params.id
        ? {
            ...r,
            rating: safeRating,
            body: cleanBody,
            tag: cleanTag,
            isSpoiler: params.isSpoiler,
            updatedAt: now,
          }
        : r
    );
    writeJson(REVIEWS_KEY, next);
    const updated = next.find((r) => r.id === params.id);
    if (updated) return updated;
  }

  const created: UserReview = {
    id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    targetType: params.targetType,
    targetId: params.targetId,
    authorId: params.authorId,
    authorName: params.authorName.trim() || "Spotin Member",
    rating: safeRating,
    body: cleanBody,
    tag: cleanTag,
    isSpoiler: params.isSpoiler,
    helpfulCount: 0,
    helpfulByMe: false,
    reported: false,
    createdAt: now,
    updatedAt: now,
  };
  writeJson(REVIEWS_KEY, [created, ...all]);
  return created;
}

// --- Cached Live-Searched Titles & Quick Title Status ---
export function getCachedLiveEntertainmentItems(): EntertainmentItemRow[] {
  return readJson<EntertainmentItemRow[]>(LIVE_ITEMS_CACHE_KEY, []);
}

export function cacheLiveEntertainmentItem(item: EntertainmentItemRow): void {
  if (!item.$id.startsWith("live-")) return;
  const current = getCachedLiveEntertainmentItems().filter((row) => row.$id !== item.$id);
  writeJson(LIVE_ITEMS_CACHE_KEY, [item, ...current].slice(0, 80));
}

export function getAllQuickTitleStatuses(): Record<string, QuickTitleStatus> {
  return readJson<Record<string, QuickTitleStatus>>(QUICK_STATUS_KEY, {});
}

export function getQuickTitleStatus(itemId: string): QuickTitleStatus | null {
  return getAllQuickTitleStatuses()[itemId] ?? null;
}

export function setQuickTitleStatus(
  itemId: string,
  status: QuickTitleStatus | null
): QuickTitleStatus | null {
  const all = getAllQuickTitleStatuses();
  if (!status) {
    delete all[itemId];
  } else {
    all[itemId] = status;
  }
  writeJson(QUICK_STATUS_KEY, all);
  return status;
}

export function toggleReviewHelpful(reviewId: string): UserReview[] {
  const next = getAllReviews().map((r) => {
    if (r.id !== reviewId) return r;
    const active = Boolean(r.helpfulByMe);
    return {
      ...r,
      helpfulByMe: !active,
      helpfulCount: Math.max(0, r.helpfulCount + (active ? -1 : 1)),
    };
  });
  writeJson(REVIEWS_KEY, next);
  return next;
}

export function deleteReview(reviewId: string): void {
  const next = getAllReviews().filter((r) => r.id !== reviewId);
  writeJson(REVIEWS_KEY, next);
}

export function reportReview(reviewId: string): void {
  const next = getAllReviews().map((r) =>
    r.id === reviewId ? { ...r, reported: true } : r
  );
  writeJson(REVIEWS_KEY, next);
}

// --- Threaded Comments & Episode Check-Ins ---
export function getAllComments(): ThreadedComment[] {
  return readJson<ThreadedComment[]>(COMMENTS_KEY, []);
}

export function getCommentsForTarget(
  targetType: SocialTargetType,
  targetId: string
): ThreadedComment[] {
  return getAllComments()
    .filter((c) => c.targetType === targetType && c.targetId === targetId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function addComment(params: {
  targetType: SocialTargetType;
  targetId: string;
  authorId: string;
  authorName: string;
  body: string;
  isSpoiler: boolean;
  episodeNumber?: number | null;
}): ThreadedComment {
  const created: ThreadedComment = {
    id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    targetType: params.targetType,
    targetId: params.targetId,
    episodeNumber: params.episodeNumber ?? null,
    authorId: params.authorId,
    authorName: params.authorName.trim() || "Spotin Member",
    body: params.body.trim().slice(0, 800),
    isSpoiler: params.isSpoiler,
    likes: 0,
    likedByMe: false,
    reported: false,
    createdAt: new Date().toISOString(),
    replies: [],
  };
  writeJson(COMMENTS_KEY, [created, ...getAllComments()]);
  return created;
}

export function addReply(
  commentId: string,
  params: {
    authorId: string;
    authorName: string;
    body: string;
    isSpoiler: boolean;
  }
): ThreadedComment[] {
  const reply: ThreadedReply = {
    id: `rpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    authorId: params.authorId,
    authorName: params.authorName.trim() || "Spotin Member",
    body: params.body.trim().slice(0, 600),
    isSpoiler: params.isSpoiler,
    likes: 0,
    likedByMe: false,
    reported: false,
    createdAt: new Date().toISOString(),
  };
  const next = getAllComments().map((c) =>
    c.id === commentId ? { ...c, replies: [...c.replies, reply] } : c
  );
  writeJson(COMMENTS_KEY, next);
  return next;
}

export function toggleCommentLike(commentId: string): ThreadedComment[] {
  const next = getAllComments().map((c) => {
    if (c.id !== commentId) return c;
    const active = Boolean(c.likedByMe);
    return { ...c, likedByMe: !active, likes: Math.max(0, c.likes + (active ? -1 : 1)) };
  });
  writeJson(COMMENTS_KEY, next);
  return next;
}

export function reportComment(commentId: string): void {
  const next = getAllComments().map((c) =>
    c.id === commentId ? { ...c, reported: true } : c
  );
  writeJson(COMMENTS_KEY, next);
}

export function getWatchedEpisode(itemId: string): number {
  const map = readJson<Record<string, number>>(WATCHED_EPISODES_KEY, {});
  return map[itemId] ?? 0;
}

export function setWatchedEpisode(itemId: string, episodeNumber: number): number {
  const map = readJson<Record<string, number>>(WATCHED_EPISODES_KEY, {});
  const safe = Math.max(0, Math.min(2000, Math.floor(episodeNumber)));
  map[itemId] = safe;
  writeJson(WATCHED_EPISODES_KEY, map);
  return safe;
}

// --- Event RSVPs & Digital Passes ---
export function getAllRsvps(): Record<string, EventRsvpRecord> {
  return readJson<Record<string, EventRsvpRecord>>(RSVPS_KEY, {});
}

export function getEventRsvp(eventId: string): EventRsvpRecord {
  return (
    getAllRsvps()[eventId] ?? {
      eventId,
      status: "none",
      updatedAt: new Date().toISOString(),
    }
  );
}

function generatePassCode(eventId: string): string {
  const clean = eventId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(-4);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SPT-${clean || "EVT"}-${rand}`;
}

export function setEventRsvp(eventId: string, status: RsvpStatus): EventRsvpRecord {
  const all = getAllRsvps();
  const existing = all[eventId];
  const record: EventRsvpRecord = {
    eventId,
    status,
    passCode:
      status === "going"
        ? existing?.passCode || generatePassCode(eventId)
        : existing?.passCode,
    updatedAt: new Date().toISOString(),
  };
  all[eventId] = record;
  writeJson(RSVPS_KEY, all);
  return record;
}

// --- Shareable Public Lists & Collections ---
const DEFAULT_COLLECTIONS: PublicCollectionList[] = [
  {
    id: "list_weekend_hangouts",
    title: "Best Weekend Hangouts",
    description: "Top local gatherings, coffee stops, and live sports screenings worth leaving the house for.",
    authorName: "Spotin Picks",
    itemIds: [],
    tags: ["Weekend", "Local", "Friends"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "list_top_scifi",
    title: "Top Sci-Fi Movies & Series",
    description: "Smart, cinematic stories with standout ratings and late-night binge energy.",
    authorName: "Spotin Picks",
    itemIds: [],
    tags: ["Sci-Fi", "Binge", "Movies"],
    createdAt: new Date().toISOString(),
  },
  {
    id: "list_anime_2026",
    title: "Must-Watch Anime 2026",
    description: "Weekly standouts and high-energy seasonal releases the community is talking about.",
    authorName: "Spotin Picks",
    itemIds: [],
    tags: ["Anime", "Trending", "2026"],
    createdAt: new Date().toISOString(),
  },
];

export function getPublicLists(): PublicCollectionList[] {
  const stored = readJson<PublicCollectionList[] | null>(LISTS_KEY, null);
  if (!stored || stored.length === 0) {
    return DEFAULT_COLLECTIONS;
  }
  return stored;
}

export function createPublicList(params: {
  title: string;
  description: string;
  authorName: string;
  itemIds: string[];
  tags: string[];
}): PublicCollectionList {
  const list: PublicCollectionList = {
    id: `list_${Date.now()}`,
    title: params.title.trim().slice(0, 100),
    description: params.description.trim().slice(0, 300),
    authorName: params.authorName.trim() || "Spotin Member",
    itemIds: params.itemIds.slice(0, 50),
    tags: params.tags.filter(Boolean).slice(0, 5),
    createdAt: new Date().toISOString(),
  };
  const next = [list, ...getPublicLists()];
  writeJson(LISTS_KEY, next);
  return list;
}

export function deletePublicList(listId: string): void {
  const next = getPublicLists().filter((l) => l.id !== listId);
  writeJson(LISTS_KEY, next);
}

// --- Smart Reminders ---
export function getSmartRemindersEnabled(): boolean {
  return readJson<boolean>(REMINDERS_GLOBAL_KEY, false);
}

export function setSmartRemindersEnabled(enabled: boolean): void {
  writeJson(REMINDERS_GLOBAL_KEY, enabled);
}

export function getReminderIds(): string[] {
  return readJson<string[]>(REMINDERS_KEY, []);
}

export function toggleReminderId(itemId: string): { enabled: boolean; ids: string[] } {
  const current = getReminderIds();
  const exists = current.includes(itemId);
  const next = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
  writeJson(REMINDERS_KEY, next);
  return { enabled: !exists, ids: next };
}

// --- Newcomer Submissions & Review Queue ---
export function getPendingSubmissions(): PendingSubmission[] {
  return readJson<PendingSubmission[]>(SUBMISSIONS_KEY, []);
}

export function recordPendingSubmission(
  kind: "event" | "promotion",
  row: LocalEventRow | PromotionRow
): PendingSubmission {
  const entry: PendingSubmission = {
    id: row.$id,
    kind,
    row,
    status: "pending_review",
    submittedAt: new Date().toISOString(),
  };
  const next = [entry, ...getPendingSubmissions().filter((p) => p.id !== entry.id)];
  writeJson(SUBMISSIONS_KEY, next);
  return entry;
}

export function updateSubmissionQueueStatus(
  submissionId: string,
  status: ReviewQueueStatus,
  verificationStatus: VerificationStatus
): PendingSubmission[] {
  const next = getPendingSubmissions().map((entry) => {
    if (entry.id !== submissionId) return entry;
    return {
      ...entry,
      status,
      row: {
        ...entry.row,
        verification_status: verificationStatus,
        last_checked_at: new Date().toISOString(),
      },
    };
  });
  writeJson(SUBMISSIONS_KEY, next);
  return next;
}

export function computeAnonymousStats(params: {
  events: LocalEventRow[];
  promotions: PromotionRow[];
  entertainmentCount: number;
}): {
  activeListings: number;
  citiesCovered: number;
  totalReviews: number;
  totalComments: number;
  pendingReviews: number;
  rsvpCount: number;
} {
  const cities = new Set<string>();
  for (const ev of params.events) {
    if (ev.city?.trim()) cities.add(ev.city.trim().toLowerCase());
  }
  for (const pr of params.promotions) {
    if (pr.city?.trim()) cities.add(pr.city.trim().toLowerCase());
  }
  const rsvps = Object.values(getAllRsvps()).filter((r) => r.status !== "none").length;
  const pending = getPendingSubmissions().filter((p) => p.status === "pending_review").length;

  return {
    activeListings: params.entertainmentCount + params.events.length + params.promotions.length,
    citiesCovered: cities.size,
    totalReviews: getAllReviews().length,
    totalComments: getAllComments().reduce((acc, c) => acc + 1 + c.replies.length, 0),
    pendingReviews: pending,
    rsvpCount: rsvps,
  };
}

// --- Private Invite-Only Group Events (strictly excluded from public feeds & search) ---
export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let partA = "";
  let partB = "";
  for (let i = 0; i < 4; i++) {
    partA += chars[Math.floor(Math.random() * chars.length)];
    partB += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${partA}-${partB}`;
}

export function getPrivateEvents(): LocalEventRow[] {
  return readJson<LocalEventRow[]>(PRIVATE_EVENTS_KEY, []).filter(
    (ev) => ev.visibility === "private"
  );
}

export function savePrivateEvent(row: LocalEventRow): LocalEventRow {
  const safeRow: LocalEventRow = {
    ...row,
    visibility: "private",
    invite_code: (row.invite_code || generateInviteCode()).trim().toUpperCase(),
  };
  const next = [safeRow, ...getPrivateEvents().filter((ev) => ev.$id !== safeRow.$id)];
  writeJson(PRIVATE_EVENTS_KEY, next);
  return safeRow;
}

export function getPrivateEventByInviteCode(code: string): LocalEventRow | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  return (
    getPrivateEvents().find(
      (ev) =>
        !ev.invite_revoked &&
        (ev.invite_code || "").trim().toUpperCase() === normalized
    ) ?? null
  );
}

export function revokePrivateEventInvite(eventId: string): LocalEventRow[] {
  const next = getPrivateEvents().map((ev) =>
    ev.$id === eventId
      ? { ...ev, invite_revoked: true, invite_code: null }
      : ev
  );
  writeJson(PRIVATE_EVENTS_KEY, next);
  return next;
}

export function rotatePrivateEventInvite(eventId: string): LocalEventRow | null {
  let updated: LocalEventRow | null = null;
  const next = getPrivateEvents().map((ev) => {
    if (ev.$id !== eventId) return ev;
    updated = { ...ev, invite_revoked: false, invite_code: generateInviteCode() };
    return updated;
  });
  writeJson(PRIVATE_EVENTS_KEY, next);
  return updated;
}

/**
 * Organizer QR pass check-in validation: blocks duplicate redemption scans.
 */
export function redeemEventPassCode(eventId: string, passCode: string): {
  status: "redeemed" | "already_used" | "invalid";
  redeemedAt?: string;
} {
  const cleanCode = passCode.trim().toUpperCase();
  if (!cleanCode || !eventId) return { status: "invalid" };
  const store = readJson<Record<string, string>>(REDEEMED_PASSES_KEY, {});
  const key = `${eventId}::${cleanCode}`;
  if (store[key]) {
    return { status: "already_used", redeemedAt: store[key] };
  }
  const now = new Date().toISOString();
  store[key] = now;
  writeJson(REDEEMED_PASSES_KEY, store);
  return { status: "redeemed", redeemedAt: now };
}

export function deletePrivateEvent(eventId: string): void {
  const next = getPrivateEvents().filter((ev) => ev.$id !== eventId);
  writeJson(PRIVATE_EVENTS_KEY, next);
}

// --- Personal Interest Picker & Anime Hub Follow ---
export function getUserInterests(): string[] {
  return readJson<string[]>(INTERESTS_KEY, []);
}

export function setUserInterests(ids: string[]): string[] {
  const clean = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  writeJson(INTERESTS_KEY, clean);
  return clean;
}

export function hasCompletedInterestOnboarding(): boolean {
  return readJson<boolean>(INTERESTS_ONBOARDED_KEY, false);
}

export function setInterestOnboardingDone(done = true): void {
  writeJson(INTERESTS_ONBOARDED_KEY, done);
}

export function isFollowingAnimeHub(): boolean {
  return readJson<boolean>(ANIME_FOLLOW_KEY, false);
}

export function setFollowAnimeHub(enabled: boolean): boolean {
  writeJson(ANIME_FOLLOW_KEY, enabled);
  return enabled;
}

// --- Listing Issue Reports ---
export function getListingReports(): ListingReport[] {
  return readJson<ListingReport[]>(LISTING_REPORTS_KEY, []);
}

export function submitListingReport(input: {
  targetId: string;
  targetTitle: string;
  targetKind: "event" | "promotion" | "entertainment";
  reason: ListingIssueReason;
  details?: string;
}): ListingReport {
  const entry: ListingReport = {
    id: `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    targetId: input.targetId,
    targetTitle: input.targetTitle.trim().slice(0, 140),
    targetKind: input.targetKind,
    reason: input.reason,
    details: input.details?.trim().slice(0, 500) || undefined,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...getListingReports()].slice(0, 100);
  writeJson(LISTING_REPORTS_KEY, next);
  return entry;
}

export function resolveListingReport(
  reportId: string,
  status: "open" | "resolved" = "resolved"
): ListingReport[] {
  const next = getListingReports().map((r) =>
    r.id === reportId ? { ...r, status } : r
  );
  writeJson(LISTING_REPORTS_KEY, next);
  return next;
}

// --- Admin Managed Events & Status Overrides ---
export interface EventStatusOverride {
  status: VerificationStatus;
  previousStartDate?: string;
  updatedAt: string;
}

export function getManagedEvents(): LocalEventRow[] {
  return readJson<LocalEventRow[]>(MANAGED_EVENTS_KEY, []);
}

export function saveManagedEvent(row: LocalEventRow): LocalEventRow[] {
  const next = [row, ...getManagedEvents().filter((ev) => ev.$id !== row.$id)];
  writeJson(MANAGED_EVENTS_KEY, next);
  return next;
}

export function getEventStatusOverrides(): Record<string, EventStatusOverride> {
  return readJson<Record<string, EventStatusOverride>>(STATUS_OVERRIDES_KEY, {});
}

export function setEventStatusOverride(
  eventId: string,
  status: VerificationStatus,
  previousStartDate?: string
): Record<string, EventStatusOverride> {
  const all = getEventStatusOverrides();
  all[eventId] = {
    status,
    previousStartDate: previousStartDate || all[eventId]?.previousStartDate,
    updatedAt: new Date().toISOString(),
  };
  writeJson(STATUS_OVERRIDES_KEY, all);
  return all;
}

// --- Sync Health & Compact Logs ---
export function getSyncHealthSnapshot(): SyncHealthLog {
  const fallback: SyncHealthLog = {
    lastSyncAt: new Date().toISOString(),
    status: "healthy",
    counts: {
      movies: 0,
      series: 0,
      anime: 0,
      events: 0,
      news: 0,
      sports: 0,
      duplicatesRemoved: 0,
      datesChanged: 0,
      expiredPruned: 0,
    },
    failures: [],
  };
  return readJson<SyncHealthLog>(SYNC_HEALTH_KEY, fallback);
}

export function recordSyncHealthSnapshot(snapshot: SyncHealthLog): SyncHealthLog {
  const compact: SyncHealthLog = {
    ...snapshot,
    failures: snapshot.failures.slice(0, 25),
  };
  writeJson(SYNC_HEALTH_KEY, compact);
  return compact;
}

// --- Regional Language, Event Digest, Go Together Privacy & Reset Personalisation ---
export function getPreferredLanguage(): "en" | "te" | "ta" | "hi" | "ml" | "kn" {
  const val = readJson<string>(LANGUAGE_PREF_KEY, "en");
  if (val === "te" || val === "ta" || val === "hi" || val === "ml" || val === "kn") return val;
  return "en";
}

export function setPreferredLanguage(lang: "en" | "te" | "ta" | "hi" | "ml" | "kn"): void {
  writeJson(LANGUAGE_PREF_KEY, lang);
}

export function getEventDigestFrequency(): "off" | "daily" | "weekly" {
  const val = readJson<string>(DIGEST_FREQ_KEY, "off");
  if (val === "daily" || val === "weekly") return val;
  return "off";
}

export function setEventDigestFrequency(freq: "off" | "daily" | "weekly"): void {
  writeJson(DIGEST_FREQ_KEY, freq);
}

export function getAttendanceVisibility(): "public" | "invite_group" | "hidden" {
  const val = readJson<string>(ATTENDANCE_VIS_KEY, "invite_group");
  if (val === "public" || val === "hidden") return val;
  return "invite_group";
}

export function setAttendanceVisibility(vis: "public" | "invite_group" | "hidden"): void {
  writeJson(ATTENDANCE_VIS_KEY, vis);
}

export function resetPersonalization(): void {
  writeJson(INTERESTS_KEY, []);
  writeJson(ANIME_FOLLOW_KEY, false);
  writeJson(INTERESTS_ONBOARDED_KEY, false);
  writeJson(LANGUAGE_PREF_KEY, "en");
  writeJson(DIGEST_FREQ_KEY, "off");
}
