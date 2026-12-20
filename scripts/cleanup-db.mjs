import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client, Query, TablesDB } from "node-appwrite";

const DEFAULT_DB_ID = (
  process.env.APPWRITE_DATABASE_ID ||
  process.env.VITE_APPWRITE_DATABASE_ID ||
  "6b2560ea0007d621f443"
).trim();

export const RETENTION_POLICY = {
  expiredEventsGraceHours: 2,
  upcomingEventsWindowDays: 10,
  maxLocalEventsRows: 180,
  maxEntertainmentRows: 220,
  maxNewsRows: 120,
  maxNewsAgeDays: 14,
};

const CLOSED_OR_CANCELLED_STATUSES = new Set([
  "cancelled",
  "canceled",
  "expired",
  "booking_closed",
  "closed",
  "sold_out",
]);

const CLOSED_TITLE_REGEX =
  /\b(sold\s*out|booking(?:s)?\s*closed|registration(?:s)?\s*closed|entries\s*closed|cancelled|canceled|event\s*ended)\b/i;

function isMissingTableError(err) {
  const code = err?.code ?? err?.status ?? 0;
  const msg = String(err?.message ?? err);
  return code === 404 || /not found|could not be found/i.test(msg);
}

async function listAllRows(tablesDB, databaseId, tableId, extraQueries = []) {
  const rows = [];
  let cursor = null;
  for (let page = 0; page < 20; page += 1) {
    const queries = [Query.limit(100), ...extraQueries];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const res = await tablesDB.listRows({
      databaseId,
      tableId,
      queries,
    });
    const batch = res.rows ?? [];
    rows.push(...batch);
    if (batch.length < 100) break;
    cursor = batch[batch.length - 1]?.$id ?? null;
    if (!cursor) break;
  }
  return rows;
}

async function deleteRowsById(tablesDB, databaseId, tableId, ids) {
  let deleted = 0;
  for (const rowId of ids) {
    try {
      await tablesDB.deleteRow({ databaseId, tableId, rowId });
      deleted += 1;
    } catch (err) {
      if (!isMissingTableError(err)) {
        console.warn(`[cleanup] Failed deleting ${tableId}/${rowId}:`, err?.message ?? err);
      }
    }
  }
  return deleted;
}

function appendHygieneSummary(summary) {
  const lines = [
    "### DB Hygiene Summary",
    "| Table | Kept | Deleted | Policy |",
    "| --- | ---: | ---: | --- |",
    `| \`local_events\` | ${summary.events.kept} | ${summary.events.deleted} | Remove completed (>${RETENTION_POLICY.expiredEventsGraceHours}h past), cancelled/booking-closed, >${RETENTION_POLICY.upcomingEventsWindowDays}d ahead, cap ${RETENTION_POLICY.maxLocalEventsRows} |`,
    `| \`event_members\` | ${summary.eventMembers.kept} | ${summary.eventMembers.deleted} | Cascade from deleted events |`,
    `| \`event_messages\` | ${summary.eventMessages.kept} | ${summary.eventMessages.deleted} | Cascade from deleted events |`,
    `| \`entertainment_items\` | ${summary.entertainment.kept} | ${summary.entertainment.deleted} | Cap at freshest ${RETENTION_POLICY.maxEntertainmentRows} rows |`,
    `| \`news_feed\` | ${summary.news.kept} | ${summary.news.deleted} | Cap at freshest ${RETENTION_POLICY.maxNewsRows} rows & <= ${RETENTION_POLICY.maxNewsAgeDays}d old |`,
    "",
  ];
  const block = lines.join("\n");
  console.log(`\n${block}`);

  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    try {
      fs.appendFileSync(summaryPath, `\n${block}\n`, "utf8");
    } catch {
      // Ignore if summary file isn't writable
    }
  }
}

/**
 * Protects free-tier Appwrite DB storage by pruning stale events (with cascading
 * member/message deletes) and capping entertainment & news tables.
 */
export async function runDbCleanup(tablesDB, options = {}) {
  const databaseId = (options.databaseId || DEFAULT_DB_ID).trim();
  const nowMs = Date.now();
  const eventCutoffMs = nowMs - RETENTION_POLICY.expiredEventsGraceHours * 60 * 60 * 1000;
  const eventMaxFutureMs = nowMs + RETENTION_POLICY.upcomingEventsWindowDays * 24 * 60 * 60 * 1000;
  const newsCutoffMs = nowMs - RETENTION_POLICY.maxNewsAgeDays * 24 * 60 * 60 * 1000;

  const summary = {
    events: { kept: 0, deleted: 0 },
    eventMembers: { kept: 0, deleted: 0 },
    eventMessages: { kept: 0, deleted: 0 },
    entertainment: { kept: 0, deleted: 0 },
    news: { kept: 0, deleted: 0 },
    totalDeleted: 0,
  };

  // 1. Immediately prune completed (>2h past end_date || start_date), booking-closed/cancelled,
  //    or far-future synced (>10d) local_events, and enforce max row cap to keep DB storage lean.
  const expiredEventIds = new Set();
  try {
    const events = await listAllRows(tablesDB, databaseId, "local_events");
    const toDelete = [];
    const surviving = [];
    for (const row of events) {
      const refRaw = row.end_date || row.start_date;
      const startRaw = row.start_date || refRaw;
      const refMs = refRaw ? new Date(refRaw).getTime() : NaN;
      const startMs = startRaw ? new Date(startRaw).getTime() : NaN;
      const status = String(row.verification_status || "").toLowerCase().trim();
      const title = String(row.title || "");
      const isClosedOrCancelled =
        CLOSED_OR_CANCELLED_STATUSES.has(status) || CLOSED_TITLE_REGEX.test(title);
      const isCompleted = Number.isFinite(refMs) && refMs < eventCutoffMs;
      const isSyncedEvent = !row.created_by;
      const isBeyondWindow = isSyncedEvent && Number.isFinite(startMs) && startMs > eventMaxFutureMs;

      if (isCompleted || isClosedOrCancelled || isBeyondWindow) {
        toDelete.push(row.$id);
        expiredEventIds.add(row.$id);
      } else {
        surviving.push(row);
      }
    }

    if (surviving.length > RETENTION_POLICY.maxLocalEventsRows) {
      // Drop farthest-future synced events first so user-hosted events stay untouched.
      const syncedSorted = surviving
        .filter((r) => !r.created_by)
        .sort((a, b) => new Date(b.start_date || 0).getTime() - new Date(a.start_date || 0).getTime());
      const excess = surviving.length - RETENTION_POLICY.maxLocalEventsRows;
      for (const row of syncedSorted.slice(0, excess)) {
        toDelete.push(row.$id);
        expiredEventIds.add(row.$id);
      }
    }

    const deleted = await deleteRowsById(tablesDB, databaseId, "local_events", [...expiredEventIds]);
    summary.events = { kept: Math.max(0, events.length - deleted), deleted };
  } catch (err) {
    if (!isMissingTableError(err)) {
      console.warn("[cleanup] local_events pass skipped:", err?.message ?? err);
    }
  }

  // 2. Cascade-delete event_members & event_messages linked to expired events
  for (const [tableId, bucket] of [
    ["event_members", "eventMembers"],
    ["event_messages", "eventMessages"],
  ]) {
    try {
      const rows = await listAllRows(tablesDB, databaseId, tableId);
      const orphanIds = expiredEventIds.size
        ? rows.filter((r) => expiredEventIds.has(r.event_id)).map((r) => r.$id)
        : [];
      const deleted = await deleteRowsById(tablesDB, databaseId, tableId, orphanIds);
      summary[bucket] = { kept: Math.max(0, rows.length - deleted), deleted };
    } catch (err) {
      if (!isMissingTableError(err)) {
        console.warn(`[cleanup] ${tableId} pass skipped:`, err?.message ?? err);
      }
    }
  }

  // 3. Cap entertainment_items at freshest 220 rows
  try {
    const items = await listAllRows(tablesDB, databaseId, "entertainment_items");
    const sorted = [...items].sort((a, b) => {
      const ta = new Date(a.last_synced_at || a.$updatedAt || a.$createdAt || 0).getTime();
      const tb = new Date(b.last_synced_at || b.$updatedAt || b.$createdAt || 0).getTime();
      return tb - ta;
    });
    const staleIds = sorted.slice(RETENTION_POLICY.maxEntertainmentRows).map((r) => r.$id);
    const deleted = await deleteRowsById(tablesDB, databaseId, "entertainment_items", staleIds);
    summary.entertainment = { kept: Math.max(0, items.length - deleted), deleted };
  } catch (err) {
    if (!isMissingTableError(err)) {
      console.warn("[cleanup] entertainment_items pass skipped:", err?.message ?? err);
    }
  }

  // 4. Prune news_feed older than 14 days and cap at freshest 120 rows
  try {
    const news = await listAllRows(tablesDB, databaseId, "news_feed");
    const sorted = [...news].sort((a, b) => {
      const ta = new Date(a.published_at || a.$updatedAt || a.$createdAt || 0).getTime();
      const tb = new Date(b.published_at || b.$updatedAt || b.$createdAt || 0).getTime();
      return tb - ta;
    });
    const deleteSet = new Set();
    sorted.forEach((row, idx) => {
      const pubMs = new Date(row.published_at || row.$createdAt || 0).getTime();
      if (idx >= RETENTION_POLICY.maxNewsRows || (Number.isFinite(pubMs) && pubMs < newsCutoffMs)) {
        deleteSet.add(row.$id);
      }
    });
    const deleted = await deleteRowsById(tablesDB, databaseId, "news_feed", [...deleteSet]);
    summary.news = { kept: Math.max(0, news.length - deleted), deleted };
  } catch (err) {
    if (!isMissingTableError(err)) {
      console.warn("[cleanup] news_feed pass skipped:", err?.message ?? err);
    }
  }

  summary.totalDeleted =
    summary.events.deleted +
    summary.eventMembers.deleted +
    summary.eventMessages.deleted +
    summary.entertainment.deleted +
    summary.news.deleted;

  if (options.writeSummary !== false) {
    appendHygieneSummary(summary);
  }
  return summary;
}

// Allow standalone CLI execution: node scripts/cleanup-db.mjs
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const endpoint = (process.env.APPWRITE_ENDPOINT || process.env.VITE_APPWRITE_ENDPOINT || "").trim();
  const projectId = (process.env.APPWRITE_PROJECT_ID || process.env.VITE_APPWRITE_PROJECT_ID || "").trim();
  const apiKey = (process.env.APPWRITE_API_KEY || "").trim();
  if (!endpoint || !projectId || !apiKey) {
    console.error("Missing APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, or APPWRITE_API_KEY.");
    process.exit(1);
  }
  const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
  const tablesDB = new TablesDB(client);
  runDbCleanup(tablesDB, { databaseId: DEFAULT_DB_ID }).catch((err) => {
    console.error("[cleanup] Fatal error:", err?.message ?? err);
    process.exit(1);
  });
}
