import { ID, Query } from "appwrite";
import {
  APPWRITE_CONFIG,
  TABLE_IDS,
  createEventMemberPermissions,
  createEventMessagePermissions,
  isAppwriteConfigured,
  tablesDB,
} from "../lib/appwrite";
import type {
  AuthUser,
  EventJoinMode,
  EventMemberRow,
  EventMemberStatus,
  EventMessageRow,
  LocalEventRow,
} from "../types/spotin";

const JOIN_MODES_STORAGE_KEY = "spotin-event-join-modes-v1";
const MEMBERS_STORAGE_KEY = "spotin-event-members-v1";
const MESSAGES_STORAGE_KEY = "spotin-event-messages-v1";
const CHAT_COOLDOWN_MS = 2000;
const CHAT_MAX_PER_MIN = 12;
const MAX_MESSAGE_LENGTH = 500;

const lastSentTimestamps = new Map<string, number[]>();

function readMap<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeMap(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredJoinMode(eventId: string): EventJoinMode | null {
  const map = readMap<Record<string, EventJoinMode>>(JOIN_MODES_STORAGE_KEY, {});
  const val = map[eventId];
  return val === "approval" || val === "direct" ? val : null;
}

export function setStoredJoinMode(eventId: string, mode: EventJoinMode): void {
  const map = readMap<Record<string, EventJoinMode>>(JOIN_MODES_STORAGE_KEY, {});
  map[eventId] = mode;
  writeMap(JOIN_MODES_STORAGE_KEY, map);
}

export function resolveEventJoinMode(event: LocalEventRow): EventJoinMode {
  if (event.join_mode === "approval" || event.join_mode === "direct") {
    return event.join_mode;
  }
  return getStoredJoinMode(event.$id) ?? "direct";
}

function isLocalEventId(eventId: string): boolean {
  return (
    eventId.startsWith("local_") ||
    eventId.startsWith("priv_") ||
    eventId.startsWith("evt_") ||
    eventId.startsWith("seed_")
  );
}

function isMissingTableOrPermError(err: unknown): boolean {
  const code = (err as { code?: number })?.code ?? 0;
  const msg = String((err as { message?: string })?.message ?? err);
  return (
    code === 404 ||
    /not found|could not be found|collection|table/i.test(msg)
  );
}

// --- Local storage helpers (used when offline / private device-only / table not yet provisioned) ---
function getLocalMembersMap(): Record<string, EventMemberRow[]> {
  return readMap<Record<string, EventMemberRow[]>>(MEMBERS_STORAGE_KEY, {});
}

function saveLocalMembersForEvent(eventId: string, rows: EventMemberRow[]): void {
  const map = getLocalMembersMap();
  map[eventId] = rows;
  writeMap(MEMBERS_STORAGE_KEY, map);
}

function getLocalMessagesMap(): Record<string, EventMessageRow[]> {
  return readMap<Record<string, EventMessageRow[]>>(MESSAGES_STORAGE_KEY, {});
}

function saveLocalMessagesForEvent(eventId: string, rows: EventMessageRow[]): void {
  const map = getLocalMessagesMap();
  map[eventId] = rows.slice(-150);
  writeMap(MESSAGES_STORAGE_KEY, map);
}

export async function fetchEventMembers(eventId: string): Promise<{
  members: EventMemberRow[];
  storage: "appwrite" | "local";
}> {
  if (isAppwriteConfigured && !isLocalEventId(eventId)) {
    try {
      const res = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.eventMembers,
        queries: [
          Query.equal("event_id", eventId),
          Query.limit(100),
          Query.orderAsc("created_at"),
        ],
      });
      return {
        members: res.rows as unknown as EventMemberRow[],
        storage: "appwrite",
      };
    } catch (err) {
      if (!isMissingTableOrPermError(err)) {
        console.warn("[SpotinEventMembers] Falling back to local cache:", err);
      }
    }
  }
  const map = getLocalMembersMap();
  return { members: map[eventId] ?? [], storage: "local" };
}

export async function fetchPendingRequestsForHost(
  hostedEvents: LocalEventRow[]
): Promise<Array<{ member: EventMemberRow; event: LocalEventRow }>> {
  const approvalEvents = hostedEvents.filter(
    (ev) => resolveEventJoinMode(ev) === "approval" || ev.visibility === "private"
  );
  if (approvalEvents.length === 0) return [];

  const results: Array<{ member: EventMemberRow; event: LocalEventRow }> = [];
  for (const ev of approvalEvents) {
    const { members } = await fetchEventMembers(ev.$id);
    for (const m of members) {
      if (m.status === "pending") {
        results.push({ member: m, event: ev });
      }
    }
  }
  return results.sort((a, b) =>
    (b.member.created_at || "").localeCompare(a.member.created_at || "")
  );
}

export async function joinOrRequestEvent(params: {
  event: LocalEventRow;
  user: AuthUser;
}): Promise<{
  member: EventMemberRow;
  storage: "appwrite" | "local";
}> {
  const { event, user } = params;
  const joinMode = resolveEventJoinMode(event);
  const status: EventMemberStatus = joinMode === "approval" ? "pending" : "approved";
  const nowIso = new Date().toISOString();
  const displayName = (user.name?.trim() || user.email?.split("@")[0] || "Spotin Member").slice(0, 120);

  if (isAppwriteConfigured && !isLocalEventId(event.$id)) {
    try {
      const existingRes = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.eventMembers,
        queries: [
          Query.equal("event_id", event.$id),
          Query.equal("user_id", user.$id),
          Query.limit(1),
        ],
      });
      const existing = existingRes.rows[0] as unknown as EventMemberRow | undefined;
      if (existing) {
        if (existing.status === "approved" || existing.status === "pending") {
          return { member: existing, storage: "appwrite" };
        }
        const updated = await tablesDB.updateRow({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.eventMembers,
          rowId: existing.$id,
          data: { status, updated_at: nowIso },
        });
        return { member: updated as unknown as EventMemberRow, storage: "appwrite" };
      }

      const created = await tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.eventMembers,
        rowId: ID.unique(),
        data: {
          event_id: event.$id,
          user_id: user.$id,
          display_name: displayName,
          status,
          created_at: nowIso,
          updated_at: nowIso,
        },
        permissions: createEventMemberPermissions(user.$id, event.created_by ?? null),
      });
      return { member: created as unknown as EventMemberRow, storage: "appwrite" };
    } catch (err) {
      if (!isMissingTableOrPermError(err)) {
        console.error("[SpotinJoinEvent]", err);
        throw new Error(
          err instanceof Error && err.message
            ? err.message
            : "Could not join event right now. Please try again."
        );
      }
    }
  }

  // Local fallback for device-only private events or when event_members table isn't provisioned yet
  const current = getLocalMembersMap()[event.$id] ?? [];
  const existingIdx = current.findIndex((m) => m.user_id === user.$id);
  if (existingIdx >= 0) {
    const existing = current[existingIdx]!;
    if (existing.status === "approved" || existing.status === "pending") {
      return { member: existing, storage: "local" };
    }
    const updated: EventMemberRow = { ...existing, status, updated_at: nowIso };
    current[existingIdx] = updated;
    saveLocalMembersForEvent(event.$id, current);
    return { member: updated, storage: "local" };
  }

  const created: EventMemberRow = {
    $id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    event_id: event.$id,
    user_id: user.$id,
    display_name: displayName,
    status,
    created_at: nowIso,
    updated_at: nowIso,
  };
  saveLocalMembersForEvent(event.$id, [...current, created]);
  return { member: created, storage: "local" };
}

export async function updateMemberRequestStatus(params: {
  event: LocalEventRow;
  hostUserId: string;
  memberId: string;
  status: "approved" | "declined";
}): Promise<EventMemberRow> {
  const { event, hostUserId, memberId, status } = params;
  if (event.created_by && event.created_by !== hostUserId) {
    throw new Error("Only the event host can approve or decline requests.");
  }
  const nowIso = new Date().toISOString();

  if (isAppwriteConfigured && !isLocalEventId(event.$id) && !memberId.startsWith("mem_")) {
    const updated = await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: TABLE_IDS.eventMembers,
      rowId: memberId,
      data: { status, updated_at: nowIso },
    });
    return updated as unknown as EventMemberRow;
  }

  const current = getLocalMembersMap()[event.$id] ?? [];
  const next = current.map((m) =>
    m.$id === memberId ? { ...m, status, updated_at: nowIso } : m
  );
  saveLocalMembersForEvent(event.$id, next);
  const found = next.find((m) => m.$id === memberId);
  if (!found) {
    throw new Error("Join request not found.");
  }
  return found;
}

export async function fetchEventMessages(eventId: string): Promise<{
  messages: EventMessageRow[];
  storage: "appwrite" | "local";
}> {
  if (isAppwriteConfigured && !isLocalEventId(eventId)) {
    try {
      const res = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.eventMessages,
        queries: [
          Query.equal("event_id", eventId),
          Query.limit(100),
          Query.orderAsc("created_at"),
        ],
      });
      return {
        messages: res.rows as unknown as EventMessageRow[],
        storage: "appwrite",
      };
    } catch (err) {
      if (!isMissingTableOrPermError(err)) {
        console.warn("[SpotinEventChat] Falling back to local cache:", err);
      }
    }
  }
  const map = getLocalMessagesMap();
  return { messages: map[eventId] ?? [], storage: "local" };
}

export async function sendEventMessage(params: {
  event: LocalEventRow;
  user: AuthUser;
  text: string;
}): Promise<{
  message: EventMessageRow;
  storage: "appwrite" | "local";
}> {
  const { event, user } = params;
  const cleanText = params.text.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!cleanText) {
    throw new Error("Type a message before sending.");
  }

  // Client-side rate limit (2s cooldown, 12 messages/min)
  const now = Date.now();
  const key = `${user.$id}::${event.$id}`;
  const recent = (lastSentTimestamps.get(key) ?? []).filter((t) => now - t < 60_000);
  const last = recent[recent.length - 1] ?? 0;
  if (now - last < CHAT_COOLDOWN_MS) {
    throw new Error("Please wait a moment before sending another message.");
  }
  if (recent.length >= CHAT_MAX_PER_MIN) {
    throw new Error("Slow down — max 12 messages per minute in event chat.");
  }
  lastSentTimestamps.set(key, [...recent, now]);

  const nowIso = new Date().toISOString();
  const displayName = (user.name?.trim() || user.email?.split("@")[0] || "Spotin Member").slice(0, 120);

  if (isAppwriteConfigured && !isLocalEventId(event.$id)) {
    try {
      const created = await tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: TABLE_IDS.eventMessages,
        rowId: ID.unique(),
        data: {
          event_id: event.$id,
          user_id: user.$id,
          display_name: displayName,
          text: cleanText,
          created_at: nowIso,
        },
        permissions: createEventMessagePermissions(user.$id, event.created_by ?? null),
      });
      return {
        message: created as unknown as EventMessageRow,
        storage: "appwrite",
      };
    } catch (err) {
      if (!isMissingTableOrPermError(err)) {
        console.error("[SpotinEventChat]", err);
        throw new Error(
          err instanceof Error && err.message
            ? err.message
            : "Could not send message. Please try again."
        );
      }
    }
  }

  const created: EventMessageRow = {
    $id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    event_id: event.$id,
    user_id: user.$id,
    display_name: displayName,
    text: cleanText,
    created_at: nowIso,
  };
  const current = getLocalMessagesMap()[event.$id] ?? [];
  saveLocalMessagesForEvent(event.$id, [...current, created]);
  return { message: created, storage: "local" };
}

export async function deleteEventMessage(params: {
  event: LocalEventRow;
  userId: string;
  message: EventMessageRow;
}): Promise<void> {
  const { event, userId, message } = params;
  const isOwner = message.user_id === userId;
  const isHost = Boolean(event.created_by && event.created_by === userId);
  if (!isOwner && !isHost) {
    throw new Error("You can only delete your own messages.");
  }

  if (isAppwriteConfigured && !isLocalEventId(event.$id) && !message.$id.startsWith("msg_")) {
    await tablesDB.deleteRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: TABLE_IDS.eventMessages,
      rowId: message.$id,
    });
    return;
  }

  const current = getLocalMessagesMap()[event.$id] ?? [];
  saveLocalMessagesForEvent(
    event.$id,
    current.filter((m) => m.$id !== message.$id)
  );
}
