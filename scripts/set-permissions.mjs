import { Client, Permission, Role, TablesDB } from "node-appwrite";

const APPWRITE_ENDPOINT = (
  process.env.VITE_APPWRITE_ENDPOINT ||
  process.env.APPWRITE_ENDPOINT ||
  ""
).trim();
const APPWRITE_PROJECT_ID = (
  process.env.VITE_APPWRITE_PROJECT_ID ||
  process.env.APPWRITE_PROJECT_ID ||
  ""
).trim();
const APPWRITE_DATABASE_ID = (
  process.env.VITE_APPWRITE_DATABASE_ID ||
  process.env.APPWRITE_DATABASE_ID ||
  "6b2560ea0007d621f443"
).trim();
const APPWRITE_API_KEY = (process.env.APPWRITE_API_KEY || "").trim();

if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
  console.error(
    "Missing required env vars. Set VITE_APPWRITE_ENDPOINT, VITE_APPWRITE_PROJECT_ID, and APPWRITE_API_KEY."
  );
  process.exit(1);
}

const client = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID)
  .setKey(APPWRITE_API_KEY);

const tablesDB = new TablesDB(client);

/**
 * Repo-managed Spotin permission matrix.
 * Confirmed product policy:
 * - No admin approval gate: signed-in users can publish public local_events immediately.
 * - rowSecurity: true on user-owned tables so only creators can update/delete their own rows.
 * - Public read-only catalog tables stay read(any), rowSecurity: false.
 */
const PERMISSION_TARGETS = [
  {
    tableId: "local_events",
    permissions: [Permission.read(Role.any()), Permission.create(Role.users())],
    rowSecurity: true,
    note: "read(any), create(users), rowSecurity=true (immediate publish, creator-only edit/delete)",
  },
  {
    tableId: "entertainment_items",
    permissions: [Permission.read(Role.any())],
    rowSecurity: false,
    note: "read(any), rowSecurity=false",
  },
  {
    tableId: "news_feed",
    permissions: [Permission.read(Role.any())],
    rowSecurity: false,
    note: "read(any), rowSecurity=false",
  },
  {
    tableId: "promotions",
    permissions: [Permission.read(Role.any())],
    rowSecurity: false,
    note: "read(any), rowSecurity=false",
  },
  {
    tableId: "watchlists",
    permissions: [Permission.create(Role.users())],
    rowSecurity: true,
    note: "create(users), rowSecurity=true (owner-only read/update/delete)",
  },
  {
    tableId: "posts",
    permissions: [Permission.read(Role.any()), Permission.create(Role.users())],
    rowSecurity: true,
    note: "read(any), create(users), rowSecurity=true",
  },
  {
    tableId: "profiles",
    permissions: [Permission.create(Role.users())],
    rowSecurity: true,
    note: "create(users), rowSecurity=true",
  },
  {
    tableId: "event_members",
    permissions: [Permission.read(Role.any()), Permission.create(Role.users())],
    rowSecurity: true,
    note: "read(any), create(users), rowSecurity=true (host approves/declines requests)",
  },
  {
    tableId: "event_messages",
    permissions: [Permission.read(Role.any()), Permission.create(Role.users())],
    rowSecurity: true,
    note: "read(any), create(users), rowSecurity=true (text-only group chat, owner/host delete)",
  },
];

async function run() {
  console.log(`Applying Spotin permissions on database: ${APPWRITE_DATABASE_ID}`);
  console.log(`Endpoint: ${APPWRITE_ENDPOINT}\n`);

  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const target of PERMISSION_TARGETS) {
    try {
      const existing = await tablesDB.getTable({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: target.tableId,
      });

      await tablesDB.updateTable({
        databaseId: APPWRITE_DATABASE_ID,
        tableId: target.tableId,
        name: existing.name || target.tableId,
        permissions: target.permissions,
        rowSecurity: target.rowSecurity,
        enabled: existing.enabled !== false,
      });

      updatedCount += 1;
      console.log(`[UPDATED] ${target.tableId} -> ${target.note}`);
    } catch (err) {
      const code = err?.code ?? err?.status ?? 0;
      const msg = String(err?.message ?? err);
      if (code === 404 || /not found|could not be found/i.test(msg)) {
        skippedCount += 1;
        console.warn(`[SKIPPED] ${target.tableId} (table does not exist yet)`);
      } else {
        failedCount += 1;
        console.error(`[ERROR]   ${target.tableId} (code ${code}): ${msg}`);
      }
    }
  }

  console.log(
    `\nSummary: ${updatedCount} updated, ${skippedCount} skipped, ${failedCount} failed.`
  );

  if (failedCount > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Fatal error updating permissions:", err?.message ?? err);
  process.exit(1);
});
