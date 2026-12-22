import crypto from "node:crypto";
import fs from "node:fs";
import { XMLParser } from "fast-xml-parser";
import { Client, Permission, Query, Role, TablesDB } from "node-appwrite";
import { runDbCleanup } from "./cleanup-db.mjs";
import { fetchRealIndiaEvents } from "./fetch-real-events.mjs";
import {
  inferLanguageFromText,
  normalizeTitleKey,
  toSafeHttpsUrl,
} from "./lib/validators.mjs";

const APPWRITE_ENDPOINT = (process.env.APPWRITE_ENDPOINT ?? "").trim();
const APPWRITE_PROJECT_ID = (process.env.APPWRITE_PROJECT_ID ?? "").trim();
const APPWRITE_DATABASE_ID = (process.env.APPWRITE_DATABASE_ID ?? "6b2560ea0007d621f443").trim();
const APPWRITE_API_KEY = (process.env.APPWRITE_API_KEY ?? "").trim();
const OMDB_API_KEY = (process.env.OMDB_API_KEY ?? "").trim();
const YOUTUBE_API_KEY = (process.env.YOUTUBE_API_KEY ?? "").trim();

const TABLE_IDS = {
  entertainmentItems: "entertainment_items",
  newsFeed: "news_feed",
  releaseCalendar: "release_calendar",
};

const MAX_NEWS_AGE_DAYS = 14;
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
  { name: "TVLine", category: "series", url: "https://tvline.com/feed/", limit: 5 },
  { name: "TV Insider", category: "series", url: "https://www.tvinsider.com/feed/", limit: 4 },
  { name: "Decider", category: "series", url: "https://decider.com/feed/", limit: 4 },

  // Anime
  { name: "MyAnimeList News", category: "anime", url: "https://myanimelist.net/rss/news.xml", limit: 6 },
  { name: "Crunchyroll News", category: "anime", url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss", limit: 6 },
  { name: "Anime Corner", category: "anime", url: "https://animecorner.me/feed/", limit: 5 },
  { name: "CBR", category: "anime", url: "https://www.cbr.com/feed/", limit: 4 },
  { name: "Anime News Network", category: "anime", url: "https://www.animenewsnetwork.com/all/rss.xml", limit: 5 },

  // General Entertainment & India Regional News (keyless HTTPS RSS)
  { name: "The A.V. Club", category: "news", url: "https://www.avclub.com/rss", limit: 4 },
  { name: "ComicBook", category: "news", url: "https://comicbook.com/feed/", limit: 4 },
  { name: "IGN Movies", category: "news", url: "https://feeds.feedburner.com/ign/movies-articles", limit: 4 },
  {
    name: "Google News India Entertainment",
    category: "news",
    language: "English",
    region: "IN",
    url: "https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-IN&gl=IN&ceid=IN:en",
    limit: 6,
  },
  {
    name: "Google News Telugu Cinema",
    category: "movie",
    language: "Telugu",
    region: "IN",
    url: "https://news.google.com/rss/search?q=Telugu+movie+OR+Tollywood+release&hl=en-IN&gl=IN&ceid=IN:en",
    limit: 4,
  },
  {
    name: "Google News Tamil Cinema",
    category: "movie",
    language: "Tamil",
    region: "IN",
    url: "https://news.google.com/rss/search?q=Tamil+movie+OR+Kollywood+release&hl=en-IN&gl=IN&ceid=IN:en",
    limit: 4,
  },
  {
    name: "Google News Hindi Cinema",
    category: "movie",
    language: "Hindi",
    region: "IN",
    url: "https://news.google.com/rss/search?q=Bollywood+OR+Hindi+movie+release&hl=en-IN&gl=IN&ceid=IN:en",
    limit: 4,
  },
  {
    name: "Google News Malayalam Cinema",
    category: "movie",
    language: "Malayalam",
    region: "IN",
    url: "https://news.google.com/rss/search?q=Malayalam+movie+OR+Mollywood+release&hl=en-IN&gl=IN&ceid=IN:en",
    limit: 4,
  },
  {
    name: "Google News Kannada Cinema",
    category: "movie",
    language: "Kannada",
    region: "IN",
    url: "https://news.google.com/rss/search?q=Kannada+movie+OR+Sandalwood+release&hl=en-IN&gl=IN&ceid=IN:en",
    limit: 4,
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

const sourceFailures = [];
const sourceHealth = new Map();

function recordSourceHealth(source, status, items = 0, note = "") {
  const key = String(source ?? "unknown").slice(0, 64);
  sourceHealth.set(key, {
    source: key,
    status, // "ok" | "warn" | "skipped"
    items: Number.isFinite(items) ? items : 0,
    note: String(note ?? "").slice(0, 120),
  });
}

function recordSourceFailure(source, reason) {
  recordSourceHealth(source, "warn", 0, reason);
  if (sourceFailures.length >= 25) return;
  sourceFailures.push({
    source: String(source ?? "unknown").slice(0, 80),
    reason: String(reason ?? "Unavailable").slice(0, 140),
    timestamp: new Date().toISOString(),
  });
}

function createEventDedupHash(title, date, city) {
  const norm = [title, date, city]
    .map((v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim())
    .join("|");
  return crypto.createHash("sha256").update(norm).digest("hex").slice(0, 20);
}

function formatIstTimestamp(date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date) + " IST";
}

function sanitizeText(input, maxLength = 500) {
  if (input === null || input === undefined) return "";
  if (typeof input === "object") return "";
  let str = String(input);
  // Decode HTML entities twice to catch double-encoded feed strings (e.g. &amp;#39;).
  for (let pass = 0; pass < 2; pass += 1) {
    str = str
      .replaceAll("&amp;", "&")
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&#039;", "'")
      .replaceAll("&#8217;", "'")
      .replaceAll("&#8216;", "'")
      .replaceAll("&#8220;", '"')
      .replaceAll("&#8221;", '"')
      .replaceAll("&#8211;", "–")
      .replaceAll("&#8212;", "—")
      .replaceAll("&#8230;", "…")
      .replaceAll("&rsquo;", "'")
      .replaceAll("&lsquo;", "'")
      .replaceAll("&rdquo;", '"')
      .replaceAll("&ldquo;", '"')
      .replaceAll("&ndash;", "–")
      .replaceAll("&mdash;", "—")
      .replaceAll("&hellip;", "…")
      .replaceAll("&nbsp;", " ")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">");
  }
  str = str.replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number.parseInt(String(dec), 10);
    return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
  });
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
  const normalized = cleaned
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1")
    .replace(/\[object Object\]/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_`~#]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized || (normalized.startsWith("{") && normalized.endsWith("}"))) {
    return "";
  }
  return normalized.slice(0, maxLength);
}

const LISTICLE_BLURB_RE =
  /^(best (watch|movies?|shows?|films?|anime|things to watch)|what to watch|top \d+ (movies?|shows?|anime|films?|picks)|movies? to watch this weekend|weekend watchlist|streaming picks|new releases this week|roundup)/i;

function isCleanMediaTitle(title) {
  const clean = sanitizeText(title, 200);
  if (clean.length < 3) return false;
  if (/^[0-9a-f]{16,}$/i.test(clean)) return false;
  if (/(\[object Object\]|\bundefined\b|&#\d+;|&[a-z]+;|https?:\/\/)/i.test(clean)) return false;
  if (LISTICLE_BLURB_RE.test(clean)) return false;
  return true;
}

/**
 * Optional keyless Bluesky public search feed for trending entertainment buzz.
 * Kept strictly in news_feed (never converted to events).
 */
async function fetchBlueskyBuzz() {
  const res = await fetchWithRetry(
    "https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=anime+OR+indian+cinema+OR+movie+release&limit=6&sort=top",
    { headers: { Accept: "application/json" } },
    1
  );
  if (!res) return [];
  try {
    const payload = await res.json();
    const posts = Array.isArray(payload?.posts) ? payload.posts : [];
    const out = [];
    for (const post of posts) {
      const text = sanitizeText(post?.record?.text, 220);
      const uri = String(post?.uri ?? "");
      const handle = String(post?.author?.handle ?? "bsky.social");
      const rkey = uri.split("/").pop();
      const postUrl = rkey ? toSafeHttpsUrl(`https://bsky.app/profile/${handle}/post/${rkey}`) : null;
      if (!text || text.length < 24 || !postUrl) continue;
      const publishedIso = toIsoDateTime(post?.record?.createdAt) || new Date().toISOString();
      out.push({
        rowId: createDeterministicRowId("bsky", uri || postUrl),
        data: {
          external_id: (uri || postUrl).slice(0, 128),
          source_name: `@${handle}`,
          source_type: "social",
          category: "news",
          title: sanitizeText(text.split(/[.!?\n]/)[0] || text, 110),
          summary: text,
          image_url: null,
          source_url: postUrl,
          published_at: publishedIso,
        },
      });
    }
    if (YOUTUBE_API_KEY) {
      console.log("[sync] Optional YouTube Data API key detected (available for trailer enrichment).");
    }
    return out;
  } catch {
    return [];
  }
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

function getIstDateString(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
}

function toIstDateString(rawDate) {
  if (!rawDate) return null;
  if (typeof rawDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    return rawDate.trim();
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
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
          summary: `${networkName} · Airs ${airdate} · ${summaryText}`.slice(0, 360),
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
          language: sanitizeText(show.language || "", 32) || null,
          platform: networkName || null,
        },
      });
    }
  }

  recordSourceHealth("tvmaze", entertainment.length > 0 ? "ok" : "warn", entertainment.length, `${news.length} schedule items`);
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
  const todayDate = getIstDateString(0);

  const seenMedia = new Set();
  const entertainment = [];
  const news = [];

  for (const sched of schedules) {
    const media = sched?.media;
    if (!media?.id || media.isAdult === true) continue;

    const airIso = toIsoDateTime(sched.airingAt * 1000);
    const airDate = airIso ? toIstDateString(airIso) || todayDate : todayDate;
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
          language: "Japanese",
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
          summary: `Upcoming airing on ${airDate}. ${synopsis}`.slice(0, 360),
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

    let releaseDate = null;
    if (media.nextAiringEpisode?.airingAt) {
      const nextIso = toIsoDateTime(media.nextAiringEpisode.airingAt * 1000);
      if (nextIso) releaseDate = toIstDateString(nextIso);
    } else if (media.startDate?.year) {
      const y = media.startDate.year;
      const m = media.startDate.month ? String(media.startDate.month).padStart(2, "0") : "01";
      const d = media.startDate.day ? String(media.startDate.day).padStart(2, "0") : "01";
      releaseDate = `${y}-${m}-${d}`;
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
        language: "Japanese",
      },
    });
  }

  recordSourceHealth("anilist", entertainment.length > 0 ? "ok" : "warn", entertainment.length, `${news.length} airing highlights`);
  console.log(
    `[sync] AniList fetched ${entertainment.length} anime items and ${news.length} airing schedule highlights.`
  );
  return { entertainment, news };
}

/**
 * Jikan (MyAnimeList public API, keyless, SFW enforced).
 * Fetches currently airing seasonal anime for catalog depth & MAL ratings.
 */
async function fetchJikanAnime() {
  await sleep(600);
  const response = await fetchWithRetry(
    "https://api.jikan.moe/v4/seasons/now?sfw=true&limit=12",
    { headers: { Accept: "application/json" } },
    1
  );
  if (!response) {
    console.warn("[sync] Skipping Jikan due to unavailable response.");
    return [];
  }

  try {
    const payload = await response.json();
    const list = Array.isArray(payload?.data) ? payload.data : [];
    const todayDate = getUtcDateString(0);
    const items = [];

    for (const anime of list) {
      if (!anime?.mal_id) continue;
      const title = sanitizeText(anime.title_english || anime.title, 250);
      const officialUrl = toSafeHttpsUrl(anime.url);
      if (!title || !officialUrl) continue;

      const posterUrl = toSafeHttpsUrl(
        anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url
      );
      const rating =
        typeof anime.score === "number"
          ? Math.min(10, Math.max(0, Number(anime.score.toFixed(1))))
          : null;
      const genres = Array.isArray(anime.genres)
        ? anime.genres.map((g) => sanitizeText(g?.name, 60)).filter(Boolean).slice(0, 5)
        : [];
      const synopsis = sanitizeText(anime.synopsis || `${title} airing this season.`, 1000);
      const airedFrom = typeof anime.aired?.from === "string" ? toIstDateString(anime.aired.from) : null;
      const releaseDate = airedFrom || null;

      items.push({
        rowId: createDeterministicRowId("jikan", String(anime.mal_id)),
        data: {
          external_id: `mal-${anime.mal_id}`,
          source: "jikan",
          type: "anime",
          title,
          poster_url: posterUrl,
          release_date: releaseDate,
          rating,
          genres,
          synopsis,
          official_url: officialUrl,
          language: "Japanese",
        },
      });
    }

    recordSourceHealth("jikan", items.length > 0 ? "ok" : "warn", items.length);
    console.log(`[sync] Jikan fetched ${items.length} seasonal SFW anime items.`);
    return items;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[sync] Failed parsing Jikan response: ${message}`);
    return [];
  }
}

/**
 * Kitsu public API (keyless).
 * Fetches currently airing popular anime with ratings for extra catalog depth.
 */
async function fetchKitsuAnime() {
  const response = await fetchWithRetry(
    "https://kitsu.io/api/edge/anime?filter[status]=current&sort=-userCount&page[limit]=12",
    { headers: { Accept: "application/vnd.api+json" } },
    1
  );
  if (!response) {
    console.warn("[sync] Skipping Kitsu due to unavailable response.");
    return [];
  }

  try {
    const payload = await response.json();
    const list = Array.isArray(payload?.data) ? payload.data : [];
    const todayDate = getUtcDateString(0);
    const items = [];

    for (const entry of list) {
      const attrs = entry?.attributes;
      if (!entry?.id || !attrs || attrs.nsfw === true) continue;
      const title = sanitizeText(
        attrs.titles?.en || attrs.titles?.en_jp || attrs.canonicalTitle,
        250
      );
      const slug = typeof attrs.slug === "string" ? attrs.slug.trim() : "";
      const officialUrl = slug ? toSafeHttpsUrl(`https://kitsu.io/anime/${slug}`) : null;
      if (!title || !officialUrl) continue;

      const posterUrl = toSafeHttpsUrl(
        attrs.posterImage?.large || attrs.posterImage?.medium || attrs.posterImage?.original
      );
      const avgRating = Number.parseFloat(String(attrs.averageRating ?? ""));
      const rating = Number.isFinite(avgRating)
        ? Math.min(10, Math.max(0, Number((avgRating / 10).toFixed(1))))
        : null;
      const synopsis = sanitizeText(attrs.synopsis || attrs.description || `${title} airing now.`, 1000);
      const startDate = typeof attrs.startDate === "string" ? toIstDateString(attrs.startDate) : null;
      const releaseDate = startDate || null;

      items.push({
        rowId: createDeterministicRowId("kitsu", String(entry.id)),
        data: {
          external_id: `kitsu-${entry.id}`,
          source: "kitsu",
          type: "anime",
          title,
          poster_url: posterUrl,
          release_date: releaseDate,
          rating,
          genres: ["Anime"],
          synopsis,
          official_url: officialUrl,
          language: "Japanese",
        },
      });
    }

    recordSourceHealth("kitsu", items.length > 0 ? "ok" : "warn", items.length);
    console.log(`[sync] Kitsu fetched ${items.length} airing anime items.`);
    return items;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[sync] Failed parsing Kitsu response: ${message}`);
    return [];
  }
}

/**
 * Optional OMDb API enrichment (skipped gracefully when OMDB_API_KEY is unset).
 * Attempts to extract quoted/featured film titles from fresh movie headlines and
 * attaches IMDb rating, year, runtime, and genres.
 */
function extractMovieSearchCandidate(headline) {
  const quoteMatch = /[“"'‘]([^“"'’]{2,48})[”"'’]/.exec(headline);
  if (quoteMatch?.[1]) {
    const candidate = quoteMatch[1].trim();
    if (candidate.split(/\s+/).length <= 7) return candidate;
  }
  const colonSplit = headline.split(":")[0]?.trim() ?? "";
  if (colonSplit.length >= 2 && colonSplit.length <= 42 && colonSplit.split(/\s+/).length <= 6) {
    return colonSplit;
  }
  return null;
}

async function enrichMoviesWithOMDb(movieRecords) {
  if (!OMDB_API_KEY) {
    console.log("[sync] Optional movie metadata enrichment skipped (key not configured).");
    return 0;
  }

  let enriched = 0;
  const maxLookups = 8;
  let attempts = 0;

  for (const record of movieRecords) {
    if (attempts >= maxLookups) break;
    const candidate = extractMovieSearchCandidate(record.data.title);
    if (!candidate) continue;

    attempts += 1;
    const url = new URL("https://www.omdbapi.com/");
    url.searchParams.set("apikey", OMDB_API_KEY);
    url.searchParams.set("t", candidate);
    url.searchParams.set("type", "movie");

    const response = await fetchWithRetry(
      url.toString(),
      { headers: { Accept: "application/json" } },
      0
    );
    if (!response) continue;

    try {
      const data = await response.json();
      if (data?.Response !== "True") continue;

      const parsedRating = Number.parseFloat(String(data.imdbRating ?? ""));
      if (Number.isFinite(parsedRating) && parsedRating > 0 && parsedRating <= 10) {
        record.data.rating = Number(parsedRating.toFixed(1));
      }
      const genres = typeof data.Genre === "string"
        ? data.Genre.split(",").map((g) => sanitizeText(g, 40)).filter(Boolean).slice(0, 4)
        : [];
      if (genres.length > 0) {
        record.data.genres = genres;
      }
      const poster = toSafeHttpsUrl(data.Poster && data.Poster !== "N/A" ? data.Poster : "");
      if (poster && !record.data.poster_url) {
        record.data.poster_url = poster;
      }
      const metaBits = [
        data.Year && data.Year !== "N/A" ? data.Year : "",
        data.Runtime && data.Runtime !== "N/A" ? data.Runtime : "",
      ].filter(Boolean);
      const plot = sanitizeText(data.Plot && data.Plot !== "N/A" ? data.Plot : "", 260);
      if (metaBits.length > 0 || plot) {
        const prefix = metaBits.length > 0 ? `[${metaBits.join(" · ")}] ` : "";
        record.data.synopsis = `${prefix}${plot || record.data.synopsis}`.slice(0, 1000);
      }
      enriched += 1;
    } catch {
      // skip malformed metadata payload safely
    }
    await sleep(250);
  }

  console.log(`[sync] Optional OMDb enrichment updated ${enriched}/${attempts} movie records.`);
  return enriched;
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
          recordSourceFailure(feed.name, "Feed unreachable or non-200 response");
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
            if (feed.category === "movie" && !isCleanMediaTitle(title)) continue;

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
              360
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

          if (added > 0) {
            succeededFeeds += 1;
            recordSourceHealth(`rss:${feed.name}`, "ok", added);
          } else {
            recordSourceHealth(`rss:${feed.name}`, "skipped", 0, "No recent items in window");
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          recordSourceFailure(feed.name, message);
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

const unsupportedAttrsByTable = new Map();

function stripUnsupportedAttrs(tableId, data) {
  const blocked = unsupportedAttrsByTable.get(tableId);
  if (!blocked || blocked.size === 0) return { ...data };
  const next = {};
  for (const [k, v] of Object.entries(data)) {
    if (!blocked.has(k)) next[k] = v;
  }
  return next;
}

async function upsertRowOnce(tablesDB, tableId, rowId, data, permissions) {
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

async function upsertRowSafe(tablesDB, tableId, rowId, data) {
  const permissions = [Permission.read(Role.any())];
  let payload = stripUnsupportedAttrs(tableId, data);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      await upsertRowOnce(tablesDB, tableId, rowId, payload, permissions);
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const match = msg.match(/Unknown attribute:\s*["']([^"']+)["']/i);
      if (match && match[1] && Object.prototype.hasOwnProperty.call(payload, match[1])) {
        const attr = match[1];
        if (!unsupportedAttrsByTable.has(tableId)) {
          unsupportedAttrsByTable.set(tableId, new Set());
        }
        unsupportedAttrsByTable.get(tableId).add(attr);
        delete payload[attr];
        continue;
      }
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

function writeStepSummary({
  startedIst,
  finishedIst,
  mode,
  moviesCount,
  omdbEnriched,
  seriesCount,
  animeCount,
  localEventsCount = 0,
  newsCount,
  duplicatesSkipped = 0,
  datesChanged = 0,
  syncedCount,
  failedCount,
  prunedCount,
}) {
  const lines = [
    "### Spotin Feed Sync Summary",
    "",
    `- **Started (IST):** ${startedIst}`,
    `- **Finished (IST):** ${finishedIst}`,
    `- **Mode:** ${mode}`,
    "",
    "| Category | Count |",
    "| :--- | :---: |",
    `| Movies | ${moviesCount}${omdbEnriched > 0 ? ` (${omdbEnriched} enriched)` : ""} |`,
    `| Series | ${seriesCount} |`,
    `| Anime | ${animeCount} |`,
    `| Real Local Events (India) | ${localEventsCount} |`,
    "| Sports | Live client-side |",
    `| News | ${newsCount} |`,
    `| Duplicates Filtered | ${duplicatesSkipped} |`,
    `| Dates Changed | ${datesChanged} |`,
    `| Synced Rows | ${syncedCount}${failedCount > 0 ? ` (${failedCount} failed)` : ""} |`,
    `| Pruned Expired | ${prunedCount} |`,
    `| Source Warnings | ${sourceFailures.length} |`,
    "",
  ];
  if (sourceHealth.size > 0) {
    lines.push("#### Feed Health");
    lines.push("| Source | Status | Items | Note |");
    lines.push("| :--- | :---: | :---: | :--- |");
    const orderedHealth = Array.from(sourceHealth.values()).sort((a, b) => {
      const rank = { warn: 0, skipped: 1, ok: 2 };
      return (rank[a.status] ?? 3) - (rank[b.status] ?? 3) || a.source.localeCompare(b.source);
    });
    for (const entry of orderedHealth.slice(0, 32)) {
      const badge = entry.status === "ok" ? "OK" : entry.status === "warn" ? "WARN" : "SKIP";
      lines.push(`| ${entry.source} | ${badge} | ${entry.items} | ${entry.note || "—"} |`);
    }
    lines.push("");
  }
  if (sourceFailures.length > 0) {
    lines.push("#### Source Warnings (compact)");
    for (const item of sourceFailures.slice(0, 10)) {
      lines.push(`- **${item.source}:** ${item.reason}`);
    }
    lines.push("");
  }
  const markdown = lines.join("\n");
  console.log("\n" + markdown);
  console.log(
    `[sync-json] ${JSON.stringify({
      status: sourceFailures.length === 0 && failedCount === 0 ? "healthy" : "partial",
      counts: {
        movies: moviesCount,
        series: seriesCount,
        anime: animeCount,
        news: newsCount,
        duplicatesRemoved: duplicatesSkipped,
        datesChanged,
        expiredPruned: prunedCount,
      },
      failures: sourceFailures.slice(0, 10),
    })}`
  );

  const summaryPath = (process.env.GITHUB_STEP_SUMMARY ?? "").trim();
  if (summaryPath) {
    try {
      fs.appendFileSync(summaryPath, markdown + "\n", "utf8");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[sync] Could not append GITHUB_STEP_SUMMARY: ${msg}`);
    }
  }
}

/**
 * Keyless Apple iTunes IN Top Movies JSON chart (live-verified HTTP 200) for real movies
 * with structured release dates, high-res portrait posters, genres, synopses, and official links.
 * Prevents RSS news articles from polluting entertainment_items with fake movie release dates.
 */
async function fetchItunesMovies() {
  const charts = [
    { url: "https://itunes.apple.com/in/rss/topmovies/limit=25/json", region: "IN" },
    { url: "https://itunes.apple.com/us/rss/topmovies/limit=10/json", region: "US" },
  ];
  const seenIds = new Set();
  const movies = [];

  for (const chart of charts) {
    if (movies.length >= 24) break;
    const res = await fetchWithRetry(chart.url, { headers: { Accept: "application/json" } }, 1);
    if (!res) continue;
    try {
      const payload = await res.json();
      const rawEntries = payload?.feed?.entry;
      const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
      for (const entry of entries) {
        if (movies.length >= 24) break;
        const trackId = String(entry?.id?.attributes?.["im:id"] ?? "").trim();
        if (!trackId || seenIds.has(trackId)) continue;
        const title = sanitizeText(entry?.["im:name"]?.label, 180);
        const links = Array.isArray(entry?.link) ? entry.link : entry?.link ? [entry.link] : [];
        const altLink = links.find((l) => l?.attributes?.rel === "alternate")?.attributes?.href || entry?.id?.label;
        const officialUrl = toSafeHttpsUrl(altLink);
        if (!title || !officialUrl) continue;
        seenIds.add(trackId);
        const images = Array.isArray(entry?.["im:image"]) ? entry["im:image"] : [];
        const bestImg = images[images.length - 1]?.label || "";
        const posterUrl = toSafeHttpsUrl(
          bestImg ? bestImg.replace(/\/\d+x\d+bb\.(png|jpg)$/i, "/400x600bb.jpg") : ""
        );
        const releaseDate = toIstDateString(entry?.["im:releaseDate"]?.label);
        const genre = sanitizeText(entry?.category?.attributes?.term || "Film", 40);
        const director = sanitizeText(entry?.["im:artist"]?.label || "", 80);
        const rawSummary = sanitizeText(entry?.summary?.label || "", 900);
        const synopsis = rawSummary || (director ? `${title} — directed by ${director}.` : `${title} — ${genre} movie.`);
        movies.push({
          rowId: createDeterministicRowId("itunes-in", trackId),
          data: {
            external_id: `itunes-${trackId}`,
            source: "itunes_in",
            type: "movie",
            title,
            poster_url: posterUrl,
            release_date: releaseDate,
            rating: null,
            genres: [genre, "Movies"].filter(Boolean).slice(0, 4),
            synopsis: synopsis.slice(0, 1000),
            official_url: officialUrl,
            language: inferLanguageFromText(`${title} ${synopsis}`, chart.region === "IN" ? null : "English"),
            platform: "Apple TV",
          },
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      recordSourceFailure("itunes_in", msg);
    }
  }

  movies.sort((a, b) => String(b.data.release_date || "").localeCompare(String(a.data.release_date || "")));
  recordSourceHealth("itunes_in", movies.length > 0 ? "ok" : "warn", movies.length);
  console.log(`[sync] iTunes IN fetched ${movies.length} structured movies with real release dates.`);
  return movies;
}

async function run() {
  const startedIst = formatIstTimestamp(new Date());
  console.log(
    `[sync] Starting keyless SpotIn feed sync at ${startedIst} (TVmaze +${TVMAZE_LOOKAHEAD_DAYS}d, AniList, Jikan, Kitsu, iTunes IN, ${RSS_FEEDS.length} public feeds${OMDB_API_KEY ? ", optional OMDb enabled" : ""})...`
  );

  const settled = await Promise.allSettled([
    fetchTVmazeData(),
    fetchAniListData(),
    fetchJikanAnime(),
    fetchKitsuAnime(),
    fetchItunesMovies(),
    fetchRssFeeds(),
    fetchBlueskyBuzz(),
    fetchRealIndiaEvents({ maxEvents: 165 }),
  ]);

  const safeVal = (idx, fallback, label) => {
    const entry = settled[idx];
    if (entry.status === "fulfilled") return entry.value;
    const msg = entry.reason instanceof Error ? entry.reason.message : String(entry.reason);
    recordSourceFailure(label, msg);
    console.warn(`[sync] Fetcher "${label}" failed safely: ${msg}`);
    return fallback;
  };

  const tvmazeResult = safeVal(0, { entertainment: [], news: [] }, "tvmaze");
  const anilistResult = safeVal(1, { entertainment: [], news: [] }, "anilist");
  const jikanAnime = safeVal(2, [], "jikan");
  const kitsuAnime = safeVal(3, [], "kitsu");
  const itunesMovies = safeVal(4, [], "itunes_in");
  const rssNews = safeVal(5, [], "rss");
  const blueskyBuzz = safeVal(6, [], "bluesky");
  const realEventsResult = safeVal(7, { events: [] }, "india_events");

  // Deduplicate anime across AniList (primary) + Jikan + Kitsu by normalized title.
  const seenAnimeTitles = new Set();
  const animeEntertainmentRecords = [];
  for (const record of [...anilistResult.entertainment, ...jikanAnime, ...kitsuAnime]) {
    const key = normalizeTitleKey(record.data.title);
    if (!key || seenAnimeTitles.has(key)) continue;
    seenAnimeTitles.add(key);
    animeEntertainmentRecords.push(record);
  }
  console.log(
    `[sync] Merged anime catalog: ${animeEntertainmentRecords.length} unique titles (AniList: ${anilistResult.entertainment.length}, Jikan: ${jikanAnime.length}, Kitsu: ${kitsuAnime.length}).`
  );

  // Use ONLY real structured movies (iTunes IN + optional OMDb metadata enrichment).
  // RSS movie news articles stay strictly in news_feed so articles never masquerade as Movie releases.
  const movieEntertainmentRecords = [...itunesMovies];
  const omdbEnriched = await enrichMoviesWithOMDb(movieEntertainmentRecords);
  console.log(
    `[sync] Structured movie catalog ready: ${movieEntertainmentRecords.length} real movies (${omdbEnriched} enriched).`
  );

  const dedupHashes = new Set();
  let duplicatesSkipped = 0;
  const entertainmentRecords = [];
  for (const record of [
    ...movieEntertainmentRecords,
    ...tvmazeResult.entertainment,
    ...animeEntertainmentRecords,
  ]) {
    const hash = createEventDedupHash(
      record.data.title,
      record.data.release_date || "",
      record.data.type || ""
    );
    if (dedupHashes.has(hash)) {
      duplicatesSkipped += 1;
      continue;
    }
    dedupHashes.add(hash);
    entertainmentRecords.push(record);
  }
  const newsRecords = [...tvmazeResult.news, ...anilistResult.news, ...rssNews, ...blueskyBuzz];

  if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
    const finishedIst = formatIstTimestamp(new Date());
    writeStepSummary({
      startedIst,
      finishedIst,
      mode: "Dry-run (missing DB credentials)",
      moviesCount: movieEntertainmentRecords.length,
      omdbEnriched,
      seriesCount: tvmazeResult.entertainment.length,
      animeCount: animeEntertainmentRecords.length,
      localEventsCount: realEventsResult.events.length,
      newsCount: newsRecords.length,
      duplicatesSkipped,
      datesChanged: 0,
      syncedCount: 0,
      failedCount: 0,
      prunedCount: 0,
    });
    return;
  }

  const client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID)
    .setKey(APPWRITE_API_KEY);

  const tablesDB = new TablesDB(client);

  // Detect date changes against existing stored entertainment_items rows (compact count).
  let datesChanged = 0;
  try {
    const existingEnt = await listAllRows(tablesDB, TABLE_IDS.entertainmentItems);
    const existingDates = new Map(
      existingEnt.map((r) => [r.$id, String(r.release_date ?? "").slice(0, 10)])
    );
    for (const record of entertainmentRecords) {
      const prevDate = existingDates.get(record.rowId);
      const nextDate = String(record.data.release_date ?? "").slice(0, 10);
      if (prevDate && nextDate && prevDate !== nextDate) {
        datesChanged += 1;
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    recordSourceFailure("date_change_check", msg);
  }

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
      recordSourceFailure(`upsert:${TABLE_IDS.entertainmentItems}`, msg);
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
      recordSourceFailure(`upsert:${TABLE_IDS.newsFeed}`, msg);
      console.warn(`[sync] Failed upserting news_feed row ${record.rowId}: ${msg}`);
    }
  }

  for (const record of realEventsResult.events) {
    try {
      await upsertRowSafe(tablesDB, "local_events", record.rowId, record.data);
      syncedCount += 1;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (/join_mode|Unknown attribute/i.test(msg)) {
        try {
          const { join_mode: _ignored, ...withoutJoinMode } = record.data;
          await upsertRowSafe(tablesDB, "local_events", record.rowId, withoutJoinMode);
          syncedCount += 1;
          continue;
        } catch (retryErr) {
          failedCount += 1;
          const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
          recordSourceFailure("upsert:local_events", retryMsg);
          console.warn(`[sync] Failed upserting local_events row ${record.rowId}: ${retryMsg}`);
          continue;
        }
      }
      failedCount += 1;
      recordSourceFailure("upsert:local_events", msg);
      console.warn(`[sync] Failed upserting local_events row ${record.rowId}: ${msg}`);
    }
  }

  const cleanupSummary = await runDbCleanup(tablesDB, {
    databaseId: APPWRITE_DATABASE_ID,
    writeSummary: true,
  });
  const prunedCount = cleanupSummary.totalDeleted;
  const finishedIst = formatIstTimestamp(new Date());

  writeStepSummary({
    startedIst,
    finishedIst,
    mode: "Live Appwrite sync",
    moviesCount: movieEntertainmentRecords.length,
    omdbEnriched,
    seriesCount: tvmazeResult.entertainment.length,
    animeCount: animeEntertainmentRecords.length,
    localEventsCount: realEventsResult.events.length,
    newsCount: newsRecords.length,
    duplicatesSkipped,
    datesChanged,
    syncedCount,
    failedCount,
    prunedCount,
  });

  if (syncedCount === 0 && failedCount > 0) {
    console.error(`[sync] Failing run because 0 rows synced and ${failedCount} errors occurred.`);
    process.exit(1);
  }
}

run().catch((error) => {
  console.error("[sync] Fatal error:", error instanceof Error ? error.message : error);
  process.exit(1);
});
