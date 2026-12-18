import crypto from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { Client, Permission, Query, Role, TablesDB } from "node-appwrite";

const APPWRITE_ENDPOINT = (process.env.APPWRITE_ENDPOINT ?? "").trim();
const APPWRITE_PROJECT_ID = (process.env.APPWRITE_PROJECT_ID ?? "").trim();
const APPWRITE_DATABASE_ID = (process.env.APPWRITE_DATABASE_ID ?? "6b2560ea0007d621f443").trim();
const APPWRITE_API_KEY = (process.env.APPWRITE_API_KEY ?? "").trim();

const TABLE_IDS = {
  entertainmentItems: "entertainment_items",
  newsFeed: "news_feed",
  releaseCalendar: "release_calendar",
};

const MAX_NEWS_AGE_DAYS = 14;
const MAX_NEWS_ROWS = 150;
const SHOW_RETENTION_DAYS_PAST = 2;
const TVMAZE_LOOKAHEAD_DAYS = 7;

// Verified public, keyless HTTPS RSS/Atom feeds across movies, TV series, anime, and entertainment news.
// Every feed below returned HTTP 200 valid XML during live verification (except ANN which may return 403
// depending on edge bot rules and is handled gracefully with skip-on-error).
const RSS_FEEDS = [
  // Dedicated Movies & Film feeds
  { name: "Variety", category: "movie", url: "https://variety.com/v/film/feed/", limit: 6 },
  { name: "Deadline", category: "movie", url: "https://deadline.com/category/film/feed/", limit: 6 },
  { name: "The Hollywood Reporter", category: "movie", url: "https://www.hollywoodreporter.com/c/movies/feed/", limit: 6 },
  { name: "IndieWire", category: "movie", url: "https://www.indiewire.com/c/film/feed/", limit: 5 },
  { name: "FirstShowing", category: "movie", url: "https://www.firstshowing.net/feed/", limit: 5 },
  { name: "Collider", category: "movie", url: "https://collider.com/feed/", limit: 4 },
  { name: "Screen Rant", category: "movie", url: "https://screenrant.com/feed/movies/", limit: 5 },

  // TV Series & Streaming
  { name: "What's on Netflix", category: "series", url: "https://www.whats-on-netflix.com/feed/", limit: 6 },
  { name: "TVLine", category: "series", url: "https://tvline.com/feed/", limit: 5 },
  { name: "TV Insider", category: "series", url: "https://www.tvinsider.com/feed/", limit: 4 },
  { name: "Decider", category: "series", url: "https://decider.com/feed/", limit: 4 },

  // Anime
  { name: "MyAnimeList News", category: "anime", url: "https://myanimelist.net/rss/news.xml", limit: 6 },
  { name: "Crunchyroll News", category: "anime", url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss", limit: 6 },
  { name: "Anime Corner", category: "anime", url: "https://animecorner.me/feed/", limit: 5 },
  { name: "Anime UK News", category: "anime", url: "https://www.animeuknews.net/feed/", limit: 4 },
  { name: "CBR", category: "anime", url: "https://www.cbr.com/feed/", limit: 4 },
  { name: "Anime News Network", category: "anime", url: "https://www.animenewsnetwork.com/all/rss.xml", limit: 5 },

  // General Entertainment News
  { name: "The A.V. Club", category: "news", url: "https://www.avclub.com/rss", limit: 4 },
  { name: "ComicBook", category: "news", url: "https://comicbook.com/feed/", limit: 4 },
  { name: "IGN Movies", category: "news", url: "https://feeds.feedburner.com/ign/movies-articles", limit: 4 },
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
    .replaceAll("&rsquo;", "'")
    .replaceAll("&lsquo;", "'")
    .replaceAll("&rdquo;", '"')
    .replaceAll("&ldquo;", '"')
    .replaceAll("&ndash;", "–")
    .replaceAll("&mdash;", "—")
    .replaceAll("&hellip;", "…")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function toIsoDateTime(rawDate) {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function getUtcDateString(offsetDays = 0) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function extractFirstHttpsImgSrc(html) {
  if (!html || typeof html !== "string") return null;
  const lower = html.toLowerCase();
  const imgIdx = lower.indexOf("<img");
  if (imgIdx === -1) return null;
  const tagEnd = lower.indexOf(">", imgIdx);
  if (tagEnd === -1) return null;
  const tag = html.slice(imgIdx, tagEnd + 1);
  const srcMatch = /\ssrc\s*=\s*["']([^"']+)["']/i.exec(tag);
  return srcMatch?.[1] ? toSafeHttpsUrl(srcMatch[1]) : null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, retries = 2) {
  let hostname = "unknown";
  try {
    hostname = new URL(url).hostname;
  } catch {
    // ignore malformed hostname logging
  }

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          "User-Agent": USER_AGENT,
          ...(options.headers ?? {}),
        },
        signal: AbortSignal.timeout(12000),
      });

      if (response.status === 429) {
        const retryAfterRaw = response.headers.get("retry-after");
        const retryAfterSec = Number.parseInt(retryAfterRaw ?? "", 10);
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 15000)
            : 2500 * (attempt + 1);
        console.warn(`[sync] HTTP 429 from ${hostname}; waiting ${waitMs}ms...`);
        if (attempt < retries) {
          await sleep(waitMs);
          continue;
        }
        return null;
      }

      if (!response.ok) {
        console.warn(`[sync] HTTP ${response.status} from ${hostname}`);
        return null;
      }

      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Request error from ${hostname} (attempt ${attempt + 1}): ${message}`);
      if (attempt < retries) {
        await sleep(1200 * (attempt + 1));
      }
    }
  }
  return null;
}

/**
 * TVmaze API (keyless, CC BY-SA attribution required).
 * Fetches ONLY current + next 7 days from /schedule/web and /schedule?country=US.
 * Never calls /shows?page=0 (avoids outdated archival shows).
 * Paced at 550ms per request to stay well under TVmaze's 20 calls / 10s limit.
 */
async function fetchTVmazeData() {
  const entertainment = [];
  const news = [];
  const seenShowIds = new Set();
  const seenEpisodeIds = new Set();
  const todayDate = getUtcDateString(0);

  const scheduleEntries = [];

  for (let offset = 0; offset <= TVMAZE_LOOKAHEAD_DAYS; offset += 1) {
    const dateStr = getUtcDateString(offset);

    const webRes = await fetchWithRetry(
      `https://api.tvmaze.com/schedule/web?date=${dateStr}`,
      { headers: { Accept: "application/json" } },
      1
    );
    if (webRes) {
      try {
        const data = await webRes.json();
        if (Array.isArray(data)) scheduleEntries.push(...data);
      } catch {
        console.warn(`[sync] Failed parsing TVmaze /schedule/web for ${dateStr}.`);
      }
    }
    await sleep(550);

    const usRes = await fetchWithRetry(
      `https://api.tvmaze.com/schedule?country=US&date=${dateStr}`,
      { headers: { Accept: "application/json" } },
      1
    );
    if (usRes) {
      try {
        const data = await usRes.json();
        if (Array.isArray(data)) scheduleEntries.push(...data);
      } catch {
        console.warn(`[sync] Failed parsing TVmaze /schedule?country=US for ${dateStr}.`);
      }
    }
    if (offset < TVMAZE_LOOKAHEAD_DAYS) {
      await sleep(550);
    }
  }

  // Prefer higher-rated shows with artwork first so top upcoming items surface cleanly.
  const sortedEntries = scheduleEntries
    .filter((entry) => {
      const airdate = typeof entry?.airdate === "string" ? entry.airdate.slice(0, 10) : "";
      const show = entry?.show ?? entry?._embedded?.show;
      return Boolean(show?.id && airdate && airdate >= todayDate);
    })
    .sort((a, b) => {
      const showA = a.show ?? a._embedded?.show;
      const showB = b.show ?? b._embedded?.show;
      const dateCmp = String(a.airdate ?? "").localeCompare(String(b.airdate ?? ""));
      if (dateCmp !== 0) return dateCmp;
      return (showB?.rating?.average ?? 0) - (showA?.rating?.average ?? 0);
    });

  for (const entry of sortedEntries) {
    const show = entry.show ?? entry._embedded?.show;
    if (!show?.id) continue;

    const airdate = String(entry.airdate).slice(0, 10);
    const epKey = String(entry.id ?? `${show.id}-${airdate}-S${entry.season ?? 0}E${entry.number ?? 0}`);
    const showTitle = sanitizeText(show.name, 160);
    const episodeName = sanitizeText(entry.name, 120);
    const officialUrl = toSafeHttpsUrl(entry.url || show.url);
    if (!showTitle || !officialUrl) continue;

    const networkName = sanitizeText(
      show.webChannel?.name || show.network?.name || "TV",
      60
    );
    const epTag =
      Number.isFinite(entry.season) && Number.isFinite(entry.number)
        ? `S${entry.season}E${entry.number}`
        : "";
    const posterUrl = toSafeHttpsUrl(
      show.image?.original || show.image?.medium || entry.image?.original
    );
    const airDateTime = toIsoDateTime(entry.airstamp || `${airdate}T12:00:00Z`) || new Date().toISOString();
    const summaryText = sanitizeText(
      entry.summary || show.summary || `${showTitle} airing on ${networkName}.`,
      360
    );

    // Keep top 20 upcoming episode highlights in news_feed (category: "schedule").
    if (!seenEpisodeIds.has(epKey) && news.length < 20) {
      seenEpisodeIds.add(epKey);
      const headline = epTag
        ? `${showTitle} — ${epTag}${episodeName ? `: ${episodeName}` : ""}`
        : `${showTitle}${episodeName ? `: ${episodeName}` : ""}`;

      news.push({
        rowId: createDeterministicRowId("tvmaze-sched", epKey),
        data: {
          external_id: `tvmaze-ep-${epKey}`,
          source_name: "TVmaze",
          source_type: "tvmaze",
          category: "schedule",
          title: headline.slice(0, 250),
          summary: `${networkName} · Airs ${airdate} · ${summaryText}`.slice(0, 420),
          image_url: posterUrl,
          source_url: officialUrl,
          published_at: airDateTime,
        },
      });
    }

    // Deduplicate upcoming series rows in entertainment_items (cap at 36 freshest shows).
    if (!seenShowIds.has(show.id) && entertainment.length < 36) {
      seenShowIds.add(show.id);
      const genres = Array.isArray(show.genres)
        ? show.genres.map((g) => sanitizeText(g, 60)).filter(Boolean).slice(0, 5)
        : [];
      const rating =
        typeof show.rating?.average === "number"
          ? Math.min(10, Math.max(0, Number(show.rating.average.toFixed(1))))
          : null;
      const showUrl = toSafeHttpsUrl(show.url) || officialUrl;
      const synopsisPrefix = epTag ? `Next episode ${epTag} airs ${airdate} on ${networkName}. ` : `Airs ${airdate} on ${networkName}. `;
      const showSummary = `${synopsisPrefix}${sanitizeText(show.summary, 900)}`.slice(0, 1000);

      entertainment.push({
        rowId: createDeterministicRowId("tvmaze", String(show.id)),
        data: {
          external_id: String(show.id),
          source: "tvmaze",
          type: "series",
          title: showTitle,
          poster_url: posterUrl,
          release_date: airdate,
          rating,
          genres,
          synopsis: showSummary,
          official_url: showUrl,
        },
      });
    }
  }

  console.log(
    `[sync] TVmaze (today + ${TVMAZE_LOOKAHEAD_DAYS}d) fetched ${entertainment.length} series and ${news.length} upcoming schedule entries.`
  );
  return { entertainment, news };
}

/**
 * AniList GraphQL (keyless, isAdult: false enforced).
 * Fetches upcoming airing schedules (airingAt_greater: now) + trending seasonal anime.
 */
async function fetchAniListData() {
  const nowEpochSec = Math.floor(Date.now() / 1000);
  const query = `
    query SpotInFreshAnime($now: Int!) {
      schedules: Page(page: 1, perPage: 16) {
        airingSchedules(airingAt_greater: $now, sort: TIME) {
          id
          episode
          airingAt
          media {
            id
            isAdult
            title { english romaji }
            description(asHtml: false)
            coverImage { large }
            averageScore
            genres
            siteUrl
            status
          }
        }
      }
      trending: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
          id
          title { english romaji }
          description(asHtml: false)
          coverImage { large }
          averageScore
          genres
          siteUrl
          startDate { year month day }
          nextAiringEpisode { airingAt episode }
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
    body: JSON.stringify({ query, variables: { now: nowEpochSec } }),
  });

  if (!response) {
    console.warn("[sync] Skipping AniList due to unavailable response.");
    return { entertainment: [], news: [] };
  }

  const payload = await response.json();
  const schedules = payload?.data?.schedules?.airingSchedules ?? [];
  const trending = payload?.data?.trending?.media ?? [];
  const todayDate = getUtcDateString(0);

  const seenMedia = new Set();
  const entertainment = [];
  const news = [];

  for (const sched of schedules) {
    const media = sched?.media;
    if (!media?.id || media.isAdult === true) continue;

    const airIso = toIsoDateTime(sched.airingAt * 1000);
    const airDate = airIso ? airIso.slice(0, 10) : todayDate;
    if (airDate < todayDate) continue;

    const title = sanitizeText(media.title?.english || media.title?.romaji, 250);
    const officialUrl = toSafeHttpsUrl(media.siteUrl);
    if (!title || !officialUrl) continue;

    const posterUrl = toSafeHttpsUrl(media.coverImage?.large);
    const synopsis = sanitizeText(media.description, 1000);
    const rating =
      typeof media.averageScore === "number"
        ? Math.min(10, Math.max(0, Number((media.averageScore / 10).toFixed(1))))
        : null;
    const genres = Array.isArray(media.genres)
      ? media.genres.map((g) => sanitizeText(g, 60)).filter(Boolean).slice(0, 5)
      : [];

    if (!seenMedia.has(media.id)) {
      seenMedia.add(media.id);
      entertainment.push({
        rowId: createDeterministicRowId("anilist", String(media.id)),
        data: {
          external_id: String(media.id),
          source: "anilist",
          type: "anime",
          title,
          poster_url: posterUrl,
          release_date: airDate,
          rating,
          genres,
          synopsis: `Episode ${sched.episode} airs ${airDate}. ${synopsis}`.slice(0, 1000),
          official_url: officialUrl,
        },
      });
    }

    if (news.length < 10) {
      news.push({
        rowId: createDeterministicRowId("anilist-sched", String(sched.id ?? `${media.id}-${sched.episode}`)),
        data: {
          external_id: `anilist-ep-${sched.id ?? `${media.id}-${sched.episode}`}`,
          source_name: "AniList",
          source_type: "anilist",
          category: "schedule",
          title: `${title} — Ep ${sched.episode}`.slice(0, 250),
          summary: `Upcoming airing on ${airDate}. ${synopsis}`.slice(0, 400),
          image_url: posterUrl,
          source_url: officialUrl,
          published_at: airIso ?? new Date().toISOString(),
        },
      });
    }
  }

  for (const media of trending) {
    if (!media?.id || seenMedia.has(media.id)) continue;
    seenMedia.add(media.id);

    const title = sanitizeText(media.title?.english || media.title?.romaji, 250);
    const officialUrl = toSafeHttpsUrl(media.siteUrl);
    if (!title || !officialUrl) continue;

    let releaseDate = todayDate;
    if (media.nextAiringEpisode?.airingAt) {
      const nextIso = toIsoDateTime(media.nextAiringEpisode.airingAt * 1000);
      if (nextIso) releaseDate = nextIso.slice(0, 10);
    } else if (media.startDate?.year) {
      const y = media.startDate.year;
      const m = media.startDate.month ? String(media.startDate.month).padStart(2, "0") : "01";
      const d = media.startDate.day ? String(media.startDate.day).padStart(2, "0") : "01";
      const candidate = `${y}-${m}-${d}`;
      if (candidate >= todayDate) releaseDate = candidate;
    }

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
  }

  console.log(
    `[sync] AniList fetched ${entertainment.length} anime items and ${news.length} airing schedule highlights.`
  );
  return { entertainment, news };
}

function extractRssLink(item) {
  if (typeof item.link === "string") return toSafeHttpsUrl(item.link);
  if (Array.isArray(item.link)) {
    const alt = item.link.find((l) => l?.["@_rel"] === "alternate") ?? item.link[0];
    return toSafeHttpsUrl(typeof alt === "string" ? alt : alt?.["@_href"] || alt?.["#text"]);
  }
  if (item.link && typeof item.link === "object") {
    return toSafeHttpsUrl(item.link["@_href"] || item.link["#text"]);
  }
  return null;
}

function extractRssImage(item) {
  if (item["media:thumbnail"]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:thumbnail"]["@_url"]);
  }
  if (Array.isArray(item["media:thumbnail"]) && item["media:thumbnail"][0]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:thumbnail"][0]["@_url"]);
  }
  if (item["media:content"]?.["@_url"]) {
    return toSafeHttpsUrl(item["media:content"]["@_url"]);
  }
  if (Array.isArray(item["media:content"])) {
    for (const media of item["media:content"]) {
      if (media?.["@_url"]) {
        const candidate = toSafeHttpsUrl(media["@_url"]);
        if (candidate) return candidate;
      }
    }
  }
  if (item.enclosure?.["@_url"]) {
    const type = String(item.enclosure["@_type"] ?? "");
    if (!type || type.startsWith("image/")) {
      return toSafeHttpsUrl(item.enclosure["@_url"]);
    }
  }
  const htmlFallback = item["content:encoded"] ?? item.description ?? item.summary ?? "";
  return extractFirstHttpsImgSrc(typeof htmlFallback === "string" ? htmlFallback : "");
}

async function fetchRssFeeds() {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    processEntities: false,
    trimValues: true,
  });

  const cutoffMs = Date.now() - MAX_NEWS_AGE_DAYS * 24 * 60 * 60 * 1000;
  const collected = [];
  let succeededFeeds = 0;

  // Fetch in modest batches of 6 so total run stays quick and respectful.
  const batchSize = 6;
  for (let i = 0; i < RSS_FEEDS.length; i += batchSize) {
    const batch = RSS_FEEDS.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (feed) => {
        const response = await fetchWithRetry(
          feed.url,
          { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" } },
          1
        );
        if (!response) {
          console.warn(`[sync] Skipping RSS feed "${feed.name}" (unavailable).`);
          return;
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

            const publishedIso = toIsoDateTime(
              item.pubDate ?? item.published ?? item.updated ?? item["dc:date"]
            );
            const publishedMs = publishedIso ? new Date(publishedIso).getTime() : 0;
            if (!publishedIso || publishedMs < cutoffMs) continue;

            const externalRaw = String(
              item.guid?.["#text"] ?? item.guid ?? item.id ?? sourceUrl
            ).slice(0, 128);
            const summary = sanitizeText(
              item.description ?? item.summary ?? item["content:encoded"] ?? "",
              400
            );
            const imageUrl = extractRssImage(item);

            collected.push({
              rowId: createDeterministicRowId(`rss-${feed.name}`, externalRaw),
              publishedMs,
              data: {
                external_id: externalRaw,
                source_name: feed.name,
                source_type: "rss",
                category: feed.category,
                title,
                summary,
                image_url: imageUrl,
                source_url: sourceUrl,
                published_at: publishedIso,
              },
            });
            added += 1;
          }

          if (added > 0) succeededFeeds += 1;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          console.warn(`[sync] Failed parsing RSS "${feed.name}": ${message}`);
        }
      })
    );
  }

  // Sort newest first and deduplicate by rowId, keeping the freshest 100 RSS articles.
  const seenRowIds = new Set();
  const deduped = collected
    .sort((a, b) => b.publishedMs - a.publishedMs)
    .filter((entry) => {
      if (seenRowIds.has(entry.rowId)) return false;
      seenRowIds.add(entry.rowId);
      return true;
    })
    .slice(0, 100)
    .map(({ rowId, data }) => ({ rowId, data }));

  console.log(
    `[sync] RSS aggregator: ${succeededFeeds}/${RSS_FEEDS.length} feeds returned fresh items -> ${deduped.length} newest articles kept.`
  );
  return deduped;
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

async function listAllRows(tablesDB, tableId) {
  const allRows = [];
  let cursor = null;

  for (let page = 0; page < 20; page += 1) {
    const queries = [Query.limit(100)];
    if (cursor) {
      queries.push(Query.cursorAfter(cursor));
    }
    const response = await tablesDB.listRows({
      databaseId: APPWRITE_DATABASE_ID,
      tableId,
      queries,
    });
    const rows = Array.isArray(response?.rows) ? response.rows : [];
    if (rows.length === 0) break;
    allRows.push(...rows);
    if (rows.length < 100) break;
    cursor = rows[rows.length - 1]?.$id ?? null;
    if (!cursor) break;
  }

  return allRows;
}

async function deleteRowSafe(tablesDB, tableId, rowId) {
  try {
    await tablesDB.deleteRow({
      databaseId: APPWRITE_DATABASE_ID,
      tableId,
      rowId,
    });
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[prune] Failed deleting ${tableId}/${rowId}: ${msg}`);
    return false;
  }
}

/**
 * Automatic Appwrite free-tier storage pruning.
 * Leaves user-generated tables (watchlists, profiles, communities, local_events, promotions) untouched.
 */
async function pruneExpiredRows(tablesDB) {
  let prunedCount = 0;
  const newsCutoffMs = Date.now() - MAX_NEWS_AGE_DAYS * 24 * 60 * 60 * 1000;
  const showCutoffDate = getUtcDateString(-SHOW_RETENTION_DAYS_PAST);

  // 1) news_feed: drop rows older than 14 days and cap at newest 150 rows.
  try {
    const newsRows = await listAllRows(tablesDB, TABLE_IDS.newsFeed);
    const keepCandidates = [];

    for (const row of newsRows) {
      const publishedMs = row.published_at ? new Date(row.published_at).getTime() : NaN;
      if (!Number.isFinite(publishedMs) || publishedMs < newsCutoffMs) {
        if (await deleteRowSafe(tablesDB, TABLE_IDS.newsFeed, row.$id)) {
          prunedCount += 1;
        }
      } else {
        keepCandidates.push({ id: row.$id, publishedMs });
      }
    }

    if (keepCandidates.length > MAX_NEWS_ROWS) {
      keepCandidates.sort((a, b) => b.publishedMs - a.publishedMs);
      const overflow = keepCandidates.slice(MAX_NEWS_ROWS);
      for (const item of overflow) {
        if (await deleteRowSafe(tablesDB, TABLE_IDS.newsFeed, item.id)) {
          prunedCount += 1;
        }
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[prune] Skipping news_feed prune: ${msg}`);
  }

  // 2) entertainment_items: drop outdated rows where release_date/airdate < 2 days ago.
  try {
    const entRows = await listAllRows(tablesDB, TABLE_IDS.entertainmentItems);
    for (const row of entRows) {
      const rawDate = row.airdate || row.release_date;
      if (!rawDate || typeof rawDate !== "string") continue;
      const dateStr = rawDate.trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < showCutoffDate) {
        if (await deleteRowSafe(tablesDB, TABLE_IDS.entertainmentItems, row.$id)) {
          prunedCount += 1;
        }
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[prune] Skipping entertainment_items prune: ${msg}`);
  }

  // 3) release_calendar (optional table if provisioned): drop expired entries < 2 days ago.
  try {
    const calRows = await listAllRows(tablesDB, TABLE_IDS.releaseCalendar);
    for (const row of calRows) {
      const rawDate = row.airdate || row.release_date;
      if (!rawDate || typeof rawDate !== "string") continue;
      const dateStr = rawDate.trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr < showCutoffDate) {
        if (await deleteRowSafe(tablesDB, TABLE_IDS.releaseCalendar, row.$id)) {
          prunedCount += 1;
        }
      }
    }
  } catch (err) {
    if ((err?.code ?? 0) !== 404) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[prune] Skipping release_calendar prune: ${msg}`);
    }
  }

  return prunedCount;
}

async function run() {
  console.log(
    `[sync] Starting keyless SpotIn feed sync (TVmaze +${TVMAZE_LOOKAHEAD_DAYS}d + AniList + ${RSS_FEEDS.length} verified RSS feeds)...`
  );

  const [tvmazeResult, anilistResult, rssNews] = await Promise.all([
    fetchTVmazeData(),
    fetchAniListData(),
    fetchRssFeeds(),
  ]);

  // Also surface top fresh movie articles inside entertainment_items so the Movies tab is always populated.
  const todayIsoDate = getUtcDateString(0);
  const seenMovieTitles = new Set();
  const movieEntertainmentRecords = [];
  for (const article of rssNews) {
    if (article.data.category !== "movie" || movieEntertainmentRecords.length >= 16) continue;
    const normTitle = article.data.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!normTitle || seenMovieTitles.has(normTitle)) continue;
    seenMovieTitles.add(normTitle);
    const pubDate =
      typeof article.data.published_at === "string"
        ? article.data.published_at.slice(0, 10)
        : todayIsoDate;

    movieEntertainmentRecords.push({
      rowId: createDeterministicRowId("movie-rss", article.data.external_id),
      data: {
        external_id: `movie-${article.rowId.slice(0, 24)}`,
        source: article.data.source_name,
        type: "movie",
        title: article.data.title,
        poster_url: article.data.image_url,
        release_date: pubDate,
        rating: null,
        genres: ["Movies", "Film News"],
        synopsis: article.data.summary || `Movie coverage from ${article.data.source_name}.`,
        official_url: article.data.source_url,
      },
    });
  }

  console.log(
    `[sync] Promoted ${movieEntertainmentRecords.length} fresh movie items into entertainment_items.`
  );

  const entertainmentRecords = [
    ...movieEntertainmentRecords,
    ...tvmazeResult.entertainment,
    ...anilistResult.entertainment,
  ];
  const newsRecords = [...tvmazeResult.news, ...anilistResult.news, ...rssNews];

  if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
    console.warn(
      "[sync] Missing APPWRITE_ENDPOINT / APPWRITE_PROJECT_ID / APPWRITE_API_KEY — dry-run complete without writing to Appwrite."
    );
    console.log(
      `Synced 0 rows (dry-run collected ${entertainmentRecords.length + newsRecords.length}) | Pruned 0 expired rows`
    );
    return;
  }

  const client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID)
    .setKey(APPWRITE_API_KEY);

  const tablesDB = new TablesDB(client);

  let syncedCount = 0;
  let failedCount = 0;

  for (const record of entertainmentRecords) {
    try {
      await upsertRowSafe(
        tablesDB,
        TABLE_IDS.entertainmentItems,
        record.rowId,
        record.data
      );
      syncedCount += 1;
    } catch (error) {
      failedCount += 1;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Failed upserting entertainment row ${record.rowId}: ${msg}`);
    }
  }

  for (const record of newsRecords) {
    try {
      await upsertRowSafe(tablesDB, TABLE_IDS.newsFeed, record.rowId, record.data);
      syncedCount += 1;
    } catch (error) {
      failedCount += 1;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[sync] Failed upserting news_feed row ${record.rowId}: ${msg}`);
    }
  }

  const prunedCount = await pruneExpiredRows(tablesDB);

  console.log(
    `Synced ${syncedCount} rows | Pruned ${prunedCount} expired rows${failedCount > 0 ? ` (${failedCount} failed)` : ""}`
  );
}

run().catch((error) => {
  console.error("[sync] Fatal error:", error instanceof Error ? error.message : error);
  process.exit(1);
});
