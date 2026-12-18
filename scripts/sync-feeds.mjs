import crypto from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { Client, Permission, Role, TablesDB } from "node-appwrite";

const APPWRITE_ENDPOINT = (process.env.APPWRITE_ENDPOINT ?? "").trim();
const APPWRITE_PROJECT_ID = (process.env.APPWRITE_PROJECT_ID ?? "").trim();
const APPWRITE_DATABASE_ID = (process.env.APPWRITE_DATABASE_ID ?? "6b2560ea0007d621f443").trim();
const APPWRITE_API_KEY = (process.env.APPWRITE_API_KEY ?? "").trim();

const TABLE_IDS = {
  entertainmentItems: "entertainment_items",
  newsFeed: "news_feed",
};

// Public, keyless RSS feeds covering movies, entertainment news, trailers, and anime.
const RSS_FEEDS = [
  {
    name: "Variety",
    category: "Movies & TV",
    url: "https://variety.com/v/film/feed/",
    limit: 8,
  },
  {
    name: "Collider",
    category: "Movies & Trailers",
    url: "https://collider.com/feed/",
    limit: 8,
  },
  {
    name: "Anime News Network",
    category: "Anime",
    url: "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us",
    limit: 8,
  },
  {
    name: "Crunchyroll News",
    category: "Anime",
    url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss",
    limit: 8,
  },
];

const USER_AGENT = "SpotInSyncBot/1.0 (+https://spotin.spotinmyapps.workers.dev)";

function createDeterministicRowId(namespace, externalId) {
  return crypto
    .createHash("sha256")
    .update(`${namespace}:${externalId}`)
    .digest("hex")
    .slice(0, 32);
}

function toSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sanitizeText(input, maxLength = 500) {
  if (input === null || input === undefined) return "";
  const str = typeof input === "string" ? input : String(input);
  // Strip HTML/XML tags iteratively without nested regex backtracking.
  let cleaned = "";
  let inTag = false;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === "<") {
      inTag = true;
    } else if (ch === ">") {
      inTag = false;
      cleaned += " ";
    } else if (!inTag) {
      cleaned += ch;
    }
  }
  return cleaned
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#039;", "'")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function toIsoDateTime(rawDate) {
  if (!rawDate) return new Date().toISOString();
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          "User-Agent": USER_AGENT,
          ...(options.headers ?? {}),
        },
        signal: AbortSignal.timeout(15000),
      });

      if (response.status === 429) {
        const retryAfterRaw = response.headers.get("retry-after");
        const retryAfterSec = Number.parseInt(retryAfterRaw ?? "", 10);
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 15000)
            : 2500 * (attempt + 1);
        console.warn(
          `[sync] HTTP 429 from ${new URL(url).hostname}; waiting ${waitMs}ms...`
        );
        if (attempt < retries) {
          await sleep(waitMs);
          continue;
        }
        return null;
      }

      if (!response.ok) {
        console.warn(`[sync] HTTP ${response.status} from ${new URL(url).hostname}`);
        return null;
      }

      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Request error (attempt ${attempt + 1}): ${message}`);
      if (attempt < retries) {
        await sleep(1500 * (attempt + 1));
      }
    }
  }
  return null;
}

/**
 * TVmaze API (keyless, CC BY-SA attribution required).
 * Rate limit: <= 20 requests per 10 seconds. We make only 3 sequential paced calls.
 */
async function fetchTVmazeData() {
  const entertainment = [];
  const news = [];
  const seenShowIds = new Set();

  const todayDate = new Date().toISOString().slice(0, 10);

  // 1) Today's broadcast TV schedule
  const scheduleRes = await fetchWithRetry(
    `https://api.tvmaze.com/schedule?date=${todayDate}`,
    { headers: { Accept: "application/json" } }
  );
  await sleep(600);

  // 2) Today's streaming / web TV schedule
  const webScheduleRes = await fetchWithRetry(
    `https://api.tvmaze.com/schedule/web?date=${todayDate}`,
    { headers: { Accept: "application/json" } }
  );
  await sleep(600);

  // 3) Popular TV series catalog (page 0)
  const showsRes = await fetchWithRetry("https://api.tvmaze.com/shows?page=0", {
    headers: { Accept: "application/json" },
  });

  const scheduleEntries = [];
  if (scheduleRes) {
    try {
      const data = await scheduleRes.json();
      if (Array.isArray(data)) scheduleEntries.push(...data);
    } catch {
      console.warn("[sync] Failed parsing TVmaze /schedule response.");
    }
  }
  if (webScheduleRes) {
    try {
      const data = await webScheduleRes.json();
      if (Array.isArray(data)) scheduleEntries.push(...data);
    } catch {
      console.warn("[sync] Failed parsing TVmaze /schedule/web response.");
    }
  }

  // Upsert up to 10 scheduled episodes as "TV Schedule" items in news_feed
  let scheduleAdded = 0;
  for (const entry of scheduleEntries) {
    if (scheduleAdded >= 10) break;
    const show = entry?.show ?? entry?._embedded?.show;
    if (!show || !show.id) continue;

    const showTitle = sanitizeText(show.name, 160);
    const episodeName = sanitizeText(entry?.name, 120);
    const officialUrl = toSafeHttpsUrl(entry?.url || show.url);
    if (!showTitle || !officialUrl) continue;

    const networkName = sanitizeText(
      show.network?.name || show.webChannel?.name || "TV",
      60
    );
    const season = entry?.season;
    const number = entry?.number;
    const epTag =
      Number.isFinite(season) && Number.isFinite(number)
        ? `S${season}E${number}`
        : "";
    const airDateTime = toIsoDateTime(entry?.airstamp || entry?.airdate || todayDate);
    const posterUrl = toSafeHttpsUrl(
      show.image?.original || show.image?.medium || entry?.image?.original
    );
    const summary = sanitizeText(
      entry?.summary || show.summary || `${showTitle} airing on ${networkName}.`,
      360
    );

    const headline = epTag
      ? `${showTitle} — ${epTag}${episodeName ? `: ${episodeName}` : ""}`
      : `${showTitle}${episodeName ? `: ${episodeName}` : ""}`;

    news.push({
      rowId: createDeterministicRowId("tvmaze-sched", String(entry.id ?? `${show.id}-${epTag}`)),
      data: {
        external_id: `tvmaze-ep-${entry.id ?? `${show.id}-${epTag}`}`,
        source_name: "TVmaze",
        source_type: "tvmaze",
        category: "TV Schedule",
        title: headline.slice(0, 250),
        summary: `${networkName} · ${summary}`.slice(0, 420),
        image_url: posterUrl,
        source_url: officialUrl,
        published_at: airDateTime,
      },
    });
    scheduleAdded += 1;

    // Also include the show in entertainment_items if not yet seen
    if (!seenShowIds.has(show.id) && entertainment.length < 18) {
      seenShowIds.add(show.id);
      const genres = Array.isArray(show.genres)
        ? show.genres.map((g) => sanitizeText(g, 60)).filter(Boolean).slice(0, 5)
        : [];
      const rating =
        typeof show.rating?.average === "number"
          ? Math.min(10, Math.max(0, Number(show.rating.average.toFixed(1))))
          : null;
      const showUrl = toSafeHttpsUrl(show.url) || officialUrl;
      const showSummary = sanitizeText(show.summary, 1000);
      const releaseDate = sanitizeText(show.premiered || entry?.airdate, 32) || null;

      entertainment.push({
        rowId: createDeterministicRowId("tvmaze", String(show.id)),
        data: {
          external_id: String(show.id),
          source: "tvmaze",
          type: "series",
          title: showTitle,
          poster_url: posterUrl,
          release_date: releaseDate,
          rating,
          genres,
          synopsis: showSummary,
          official_url: showUrl,
        },
      });
    }
  }

  // Add top-rated popular TV shows from /shows?page=0
  if (showsRes) {
    try {
      const shows = await showsRes.json();
      if (Array.isArray(shows)) {
        const ranked = [...shows]
          .filter((s) => s && s.id && s.rating?.average)
          .sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0))
          .slice(0, 12);

        for (const show of ranked) {
          if (seenShowIds.has(show.id)) continue;
          seenShowIds.add(show.id);

          const title = sanitizeText(show.name, 250);
          const officialUrl = toSafeHttpsUrl(show.url);
          if (!title || !officialUrl) continue;

          const posterUrl = toSafeHttpsUrl(
            show.image?.original || show.image?.medium
          );
          const genres = Array.isArray(show.genres)
            ? show.genres.map((g) => sanitizeText(g, 60)).filter(Boolean).slice(0, 5)
            : [];
          const rating =
            typeof show.rating?.average === "number"
              ? Math.min(10, Math.max(0, Number(show.rating.average.toFixed(1))))
              : null;
          const synopsis = sanitizeText(show.summary, 1000);
          const releaseDate = sanitizeText(show.premiered, 32) || null;

          entertainment.push({
            rowId: createDeterministicRowId("tvmaze", String(show.id)),
            data: {
              external_id: String(show.id),
              source: "tvmaze",
              type: "series",
              title,
              poster_url: posterUrl,
              release_date: releaseDate,
              rating,
              genres,
              synopsis,
              official_url: officialUrl,
            },
          });
        }
      }
    } catch {
      console.warn("[sync] Failed parsing TVmaze /shows?page=0 response.");
    }
  }

  console.log(
    `[sync] TVmaze fetched ${entertainment.length} series rows and ${news.length} schedule updates.`
  );
  return { entertainment, news };
}

/**
 * AniList GraphQL (keyless, isAdult: false enforced).
 */
async function fetchAniListData() {
  const query = `
    query SpotInTrendingAnime {
      trending: Page(page: 1, perPage: 10) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          id
          title { english romaji }
          description(asHtml: false)
          coverImage { large }
          averageScore
          genres
          siteUrl
          startDate { year month day }
          status
        }
      }
      upcoming: Page(page: 1, perPage: 6) {
        media(type: ANIME, status: NOT_YET_RELEASED, sort: POPULARITY_DESC, isAdult: false) {
          id
          title { english romaji }
          description(asHtml: false)
          coverImage { large }
          averageScore
          genres
          siteUrl
          startDate { year month day }
          status
        }
      }
    }
  `;

  const response = await fetchWithRetry("https://graphql.anilist.co", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query }),
  });

  if (!response) {
    console.warn("[sync] Skipping AniList due to unavailable response.");
    return { entertainment: [], news: [] };
  }

  const payload = await response.json();
  const trending = payload?.data?.trending?.media ?? [];
  const upcoming = payload?.data?.upcoming?.media ?? [];
  const combined = [...trending, ...upcoming];

  const seen = new Set();
  const entertainment = [];
  const news = [];

  for (const media of combined) {
    if (!media || !media.id || seen.has(media.id)) continue;
    seen.add(media.id);

    const title = sanitizeText(media.title?.english || media.title?.romaji, 250);
    const officialUrl = toSafeHttpsUrl(media.siteUrl);
    if (!title || !officialUrl) continue;

    const year = media.startDate?.year;
    const month = media.startDate?.month
      ? String(media.startDate.month).padStart(2, "0")
      : "01";
    const day = media.startDate?.day
      ? String(media.startDate.day).padStart(2, "0")
      : "01";
    const releaseDate = year ? `${year}-${month}-${day}` : null;
    const posterUrl = toSafeHttpsUrl(media.coverImage?.large);
    const synopsis = sanitizeText(media.description, 1000);
    const rating =
      typeof media.averageScore === "number"
        ? Math.min(10, Math.max(0, Number((media.averageScore / 10).toFixed(1))))
        : null;
    const genres = Array.isArray(media.genres)
      ? media.genres.map((g) => sanitizeText(g, 60)).filter(Boolean).slice(0, 5)
      : [];

    entertainment.push({
      rowId: createDeterministicRowId("anilist", String(media.id)),
      data: {
        external_id: String(media.id),
        source: "anilist",
        type: "anime",
        title,
        poster_url: posterUrl,
        release_date: releaseDate,
        rating,
        genres,
        synopsis,
        official_url: officialUrl,
      },
    });

    if (media.status === "NOT_YET_RELEASED" || news.length < 6) {
      news.push({
        rowId: createDeterministicRowId("news-anilist", String(media.id)),
        data: {
          external_id: `anilist-${media.id}`,
          source_name: "AniList",
          source_type: "anilist",
          category:
            media.status === "NOT_YET_RELEASED" ? "Upcoming Anime" : "Trending Anime",
          title,
          summary: synopsis.slice(0, 320) || "Trending anime metadata via AniList.",
          image_url: posterUrl,
          source_url: officialUrl,
          published_at: new Date().toISOString(),
        },
      });
    }
  }

  console.log(
    `[sync] AniList fetched ${entertainment.length} anime items and ${news.length} feed highlights.`
  );
  return { entertainment, news };
}

function extractRssLink(item) {
  if (typeof item.link === "string") return toSafeHttpsUrl(item.link);
  if (item.link && typeof item.link === "object") {
    return toSafeHttpsUrl(item.link["@_href"] || item.link["#text"]);
  }
  return null;
}

function extractRssImage(item) {
  if (item["media:thumbnail"]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:thumbnail"]["@_url"]);
  }
  if (item["media:content"]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:content"]["@_url"]);
  }
  if (Array.isArray(item["media:content"]) && item["media:content"][0]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:content"][0]["@_url"]);
  }
  if (item.enclosure?.["@_url"]) {
    const type = String(item.enclosure["@_type"] ?? "");
    if (!type || type.startsWith("image/")) {
      return toSafeHttpsUrl(item.enclosure["@_url"]);
    }
  }
  return null;
}

async function fetchRssFeeds() {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    processEntities: false,
    trimValues: true,
  });

  const news = [];

  for (const feed of RSS_FEEDS) {
    const response = await fetchWithRetry(feed.url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });

    if (!response) {
      console.warn(`[sync] Skipping RSS feed "${feed.name}" due to unavailable response.`);
      continue;
    }

    try {
      const xmlText = await response.text();
      const parsed = parser.parse(xmlText);
      const rawItems = parsed?.rss?.channel?.item ?? parsed?.feed?.entry ?? [];
      const items = Array.isArray(rawItems) ? rawItems : [rawItems];

      let added = 0;
      for (const item of items) {
        if (!item || added >= feed.limit) continue;
        const title = sanitizeText(item.title?.["#text"] ?? item.title, 250);
        const sourceUrl = extractRssLink(item);
        if (!title || !sourceUrl) continue;

        const externalRaw = String(
          item.guid?.["#text"] ?? item.guid ?? item.id ?? sourceUrl
        ).slice(0, 128);
        const summary = sanitizeText(
          item.description ?? item.summary ?? item["content:encoded"] ?? "",
          400
        );
        const publishedAt = toIsoDateTime(
          item.pubDate ?? item.published ?? item.updated
        );
        const imageUrl = extractRssImage(item);

        news.push({
          rowId: createDeterministicRowId(`rss-${feed.name}`, externalRaw),
          data: {
            external_id: externalRaw,
            source_name: feed.name,
            source_type: "rss",
            category: feed.category,
            title,
            summary,
            image_url: imageUrl,
            source_url: sourceUrl,
            published_at: publishedAt,
          },
        });
        added += 1;
      }

      console.log(`[sync] RSS "${feed.name}" parsed ${added} items.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Failed parsing RSS "${feed.name}": ${message}`);
    }
  }

  return news;
}

async function upsertRowSafe(tablesDB, tableId, rowId, data) {
  const permissions = [Permission.read(Role.any())];

  if (typeof tablesDB.upsertRow === "function") {
    await tablesDB.upsertRow({
      databaseId: APPWRITE_DATABASE_ID,
      tableId,
      rowId,
      data,
      permissions,
    });
    return;
  }

  try {
    await tablesDB.updateRow({
      databaseId: APPWRITE_DATABASE_ID,
      tableId,
      rowId,
      data,
    });
  } catch (err) {
    const code = err?.code ?? 0;
    if (code === 404) {
      await tablesDB.createRow({
        databaseId: APPWRITE_DATABASE_ID,
        tableId,
        rowId,
        data,
        permissions,
      });
    } else {
      throw err;
    }
  }
}

async function run() {
  console.log("[sync] Starting keyless SpotIn feed sync (TVmaze + AniList + RSS)...");

  const [tvmazeResult, anilistResult, rssNews] = await Promise.all([
    fetchTVmazeData(),
    fetchAniListData(),
    fetchRssFeeds(),
  ]);

  const entertainmentRecords = [
    ...tvmazeResult.entertainment,
    ...anilistResult.entertainment,
  ];
  const newsRecords = [...tvmazeResult.news, ...rssNews, ...anilistResult.news];

  console.log(
    `[sync] Collected ${entertainmentRecords.length} entertainment rows and ${newsRecords.length} news_feed rows.`
  );

  if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
    console.warn(
      "[sync] Missing APPWRITE_ENDPOINT / APPWRITE_PROJECT_ID / APPWRITE_API_KEY — dry-run complete without writing to Appwrite."
    );
    return;
  }

  const client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID)
    .setKey(APPWRITE_API_KEY);

  const tablesDB = new TablesDB(client);

  let entertainmentUpserts = 0;
  let entertainmentFailures = 0;
  for (const record of entertainmentRecords) {
    try {
      await upsertRowSafe(
        tablesDB,
        TABLE_IDS.entertainmentItems,
        record.rowId,
        record.data
      );
      entertainmentUpserts += 1;
    } catch (error) {
      entertainmentFailures += 1;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Failed upserting entertainment row ${record.rowId}: ${msg}`);
    }
  }

  let newsUpserts = 0;
  let newsFailures = 0;
  for (const record of newsRecords) {
    try {
      await upsertRowSafe(tablesDB, TABLE_IDS.newsFeed, record.rowId, record.data);
      newsUpserts += 1;
    } catch (error) {
      newsFailures += 1;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Failed upserting news_feed row ${record.rowId}: ${msg}`);
    }
  }

  console.log(
    `[sync] Finished. entertainment_items: ${entertainmentUpserts} ok / ${entertainmentFailures} failed | news_feed: ${newsUpserts} ok / ${newsFailures} failed`
  );
}

run().catch((error) => {
  console.error("[sync] Fatal error:", error instanceof Error ? error.message : error);
  process.exit(1);
});
