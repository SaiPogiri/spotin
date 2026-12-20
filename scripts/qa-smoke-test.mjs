import crypto from "node:crypto";
import fs from "node:fs";
import {
  Client,
  ID,
  Permission,
  Query,
  Role,
  TablesDB,
  Users,
} from "node-appwrite";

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

const TEMP_PASSWORD = (process.env.QA_TEMP_PASSWORD || "").trim()
  || `Sp!${crypto.randomBytes(16).toString("base64url")}`;
const PASSWORD_SOURCE = (process.env.QA_TEMP_PASSWORD || "").trim()
  ? "workflow input (masked)"
  : "ephemeral per-run CSPRNG (masked)";

if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
  console.error(
    "Missing required env vars. Set VITE_APPWRITE_ENDPOINT, VITE_APPWRITE_PROJECT_ID, and APPWRITE_API_KEY."
  );
  process.exit(1);
}

const adminClient = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID)
  .setKey(APPWRITE_API_KEY);

const guestClient = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

const adminUsers = new Users(adminClient);
const adminTables = new TablesDB(adminClient);
const guestTables = new TablesDB(guestClient);

const QA_ACCOUNTS = [
  { email: "qa-creator@spotin.test", name: "QA Creator" },
  { email: "qa-viewer@spotin.test", name: "QA Viewer" },
];

const CATALOG_TABLES = [
  "entertainment_items",
  "news_feed",
  "promotions",
  "local_events",
];

const results = [];

function record(check, passed, details) {
  results.push({ check, passed, details });
  const badge = passed ? "PASS" : "FAIL";
  console.log(`[${badge}] ${check} — ${details}`);
}

function writeSummary() {
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const lines = [
    "## Spotin QA Smoke Test Report",
    "",
    `- **Database:** \`${APPWRITE_DATABASE_ID}\``,
    `- **Password Source:** ${PASSWORD_SOURCE}`,
    `- **Result:** ${passedCount} passed, ${failedCount} failed`,
    "",
    "| Check | Status | Details |",
    "| --- | :---: | --- |",
    ...results.map((r) => {
      const safeDetail = String(r.details).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
      return `| ${r.check} | ${r.passed ? "PASS" : "FAIL"} | ${safeDetail} |`;
    }),
    "",
  ];
  const markdown = lines.join("\n");
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    fs.appendFileSync(summaryPath, markdown, "utf8");
  }
  console.log("\n" + markdown);
}

async function ensureQaAccount(account) {
  const existingList = await adminUsers.list({
    queries: [Query.equal("email", account.email), Query.limit(1)],
  });
  const existing = existingList?.users?.[0] || null;
  if (existing) {
    await adminUsers.updatePassword({
      userId: existing.$id,
      password: TEMP_PASSWORD,
    });
    return { user: existing, action: "reused & password rotated" };
  }
  const created = await adminUsers.create({
    userId: ID.unique(),
    email: account.email,
    password: TEMP_PASSWORD,
    name: account.name,
  });
  return { user: created, action: "created" };
}

async function run() {
  let creatorUser = null;
  let createdEventId = null;

  // 1. Ensure QA test accounts exist (zero hardcoded passwords)
  for (const acct of QA_ACCOUNTS) {
    try {
      const { user, action } = await ensureQaAccount(acct);
      if (acct.email === "qa-creator@spotin.test") {
        creatorUser = user;
      }
      record(`Account: ${acct.email}`, true, `${action} (id: ${user.$id})`);
    } catch (err) {
      record(
        `Account: ${acct.email}`,
        false,
        err?.message || "Failed to ensure QA account"
      );
    }
  }

  // 2. Verify catalog table counts via admin & guest reads
  for (const tableId of CATALOG_TABLES) {
    try {
      const res = await guestTables.listRows({
        databaseId: APPWRITE_DATABASE_ID,
        tableId,
        queries: [Query.limit(1)],
      });
      const total = typeof res?.total === "number" ? res.total : res?.rows?.length ?? 0;
      record(`Guest Read: ${tableId}`, true, `${total} rows visible to guest`);
    } catch (err) {
      record(
        `Guest Read: ${tableId}`,
        false,
        err?.message || "Guest read failed (check read(any) table permission)"
      );
    }
  }

  // 3. Create a [QA-TEST] public event in local_events with owner-only edit/delete permissions
  const nowIso = new Date().toISOString();
  const startIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const ownerId = creatorUser?.$id;

  try {
    if (!ownerId) {
      throw new Error("QA creator account unavailable; cannot assign owner permissions.");
    }

    const row = await adminTables.createRow({
      databaseId: APPWRITE_DATABASE_ID,
      tableId: "local_events",
      rowId: ID.unique(),
      data: {
        title: `[QA-TEST] Smoke Event ${nowIso.slice(0, 16)}`,
        category: "Community Meetups",
        city: "Visakhapatnam",
        venue: "Spotin QA Sandbox",
        start_date: startIso,
        end_date: null,
        source_url: "https://spotin.spotinmyapps.workers.dev",
        verification_status: "community_submitted",
        last_checked_at: nowIso,
      },
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(ownerId)),
        Permission.delete(Role.user(ownerId)),
      ],
    });
    createdEventId = row.$id;
    record("Create [QA-TEST] Public Event", true, `created row ${createdEventId}`);

    // 4. Verify separate unauthenticated guest client can immediately read it
    const guestRow = await guestTables.getRow({
      databaseId: APPWRITE_DATABASE_ID,
      tableId: "local_events",
      rowId: createdEventId,
    });
    const matches = guestRow && guestRow.$id === createdEventId;
    record(
      "Guest Verify [QA-TEST] Event",
      Boolean(matches),
      matches
        ? `readable immediately by guest client (${guestRow.title})`
        : "guest read returned mismatched row"
    );
  } catch (err) {
    record(
      "Public Event Create/Read Check",
      false,
      err?.message || "Failed to create or verify [QA-TEST] event"
    );
  } finally {
    // 5. Clean up [QA-TEST] event so production DB stays spotless
    if (createdEventId) {
      try {
        await adminTables.deleteRow({
          databaseId: APPWRITE_DATABASE_ID,
          tableId: "local_events",
          rowId: createdEventId,
        });
        record("Cleanup [QA-TEST] Event", true, `deleted row ${createdEventId}`);
      } catch (err) {
        record(
          "Cleanup [QA-TEST] Event",
          false,
          err?.message || `Failed to delete ${createdEventId}`
        );
      }
    }
  }

  writeSummary();
  const hasFailure = results.some((r) => !r.passed);
  if (hasFailure) {
    process.exit(1);
  }
}

run().catch((err) => {
  record("Unhandled Runner Error", false, err?.message ?? String(err));
  writeSummary();
  process.exit(1);
});
