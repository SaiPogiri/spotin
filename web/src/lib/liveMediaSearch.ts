import { expandTransliteratedTokens } from "./categories";
import { cleanDisplayText, isCleanMediaTitle, sanitizeExternalUrl } from "./url";
import type { EntertainmentItemRow } from "../types/spotin";

const INDIAN_LANGUAGE_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "Telugu", regex: /\b(telugu|tollywood|hyderabad|andhra|telangana|vizag)\b/i },
  { label: "Tamil", regex: /\b(tamil|kollywood|chennai|madras)\b/i },
  { label: "Hindi", regex: /\b(hindi|bollywood|mumbai)\b/i },
  { label: "Malayalam", regex: /\b(malayalam|mollywood|kerala|kochi)\b/i },
  { label: "Kannada", regex: /\b(kannada|sandalwood|bengaluru|bangalore|karnataka)\b/i },
  { label: "Japanese", regex: /\b(japanese|japan|anime|manga|tokyo)\b/i },
  { label: "Korean", regex: /\b(korean|korea|k-drama|seoul)\b/i },
  { label: "Spanish", regex: /\b(spanish|spain|mexican)\b/i },
  { label: "French", regex: /\b(french|france)\b/i },
  { label: "German", regex: /\b(german|germany)\b/i },
];

function inferLanguage(hints: string[], fallback?: string | null): string | null {
  const joined = hints.join(" ");
  for (const entry of INDIAN_LANGUAGE_PATTERNS) {
    if (entry.regex.test(joined)) return entry.label;
  }
  return fallback ?? null;
}

function makeSyntheticRow(params: {
  id: string;
  externalId: string;
  source: string;
  type: "movie" | "series" | "anime";
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  releaseDate?: string | null;
  rating?: number | null;
  genres?: string[];
  synopsis?: string | null;
  language?: string | null;
  officialUrl?: string | null;
}): EntertainmentItemRow | null {
  const cleanTitle = cleanDisplayText(params.title, 180);
  if (!isCleanMediaTitle(cleanTitle)) return null;
  const now = new Date().toISOString();
  const safePoster = sanitizeExternalUrl(params.posterUrl);
  const safeBackdrop = sanitizeExternalUrl(params.backdropUrl) ?? safePoster;
  const safeOfficial = sanitizeExternalUrl(params.officialUrl);
  const safeSynopsis = cleanDisplayText(params.synopsis, 520) || null;
  const normalizedRating =
    typeof params.rating === "number" && Number.isFinite(params.rating) && params.rating > 0
      ? Number(Math.min(10, params.rating).toFixed(1))
      : null;

  return {
    $id: params.id,
    $sequence: "0",
    $createdAt: now,
    $updatedAt: now,
    $permissions: [],
    $databaseId: "live_search",
    $tableId: "entertainment_items",
    external_id: params.externalId,
    source: params.source,
    type: params.type,
    title: cleanTitle,
    poster_url: safePoster,
    backdrop_url: safeBackdrop,
    release_date: params.releaseDate ? params.releaseDate.slice(0, 10) : null,
    rating: normalizedRating,
    genres: (params.genres ?? []).filter(Boolean).slice(0, 4),
    synopsis: safeSynopsis,
    language: params.language ?? null,
    official_url: safeOfficial,
  };
}

function normalizeDedupKey(item: EntertainmentItemRow): string {
  const cleanTitle = item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const year = item.release_date?.slice(0, 4) ?? "";
  return `${item.type.toLowerCase()}::${cleanTitle}::${year}`;
}

const LIVE_SOURCE_TIMEOUT_MS = 2800;

function createTimeoutSignal(callerSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(LIVE_SOURCE_TIMEOUT_MS);
  if (!callerSignal) return timeoutSignal;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([callerSignal, timeoutSignal]);
  }
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (callerSignal.aborted || timeoutSignal.aborted) {
    controller.abort();
    return controller.signal;
  }
  callerSignal.addEventListener("abort", onAbort, { once: true });
  timeoutSignal.addEventListener("abort", onAbort, { once: true });
  return controller.signal;
}

async function searchAniListAnime(
  query: string,
  signal?: AbortSignal
): Promise<EntertainmentItemRow[]> {
  try {
    const gql = `query ($search: String) {
      Page(page: 1, perPage: 8) {
        media(search: $search, type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
          id
          title { english romaji }
          coverImage { large extraLarge }
          bannerImage
          averageScore
          genres
          description(asHtml: false)
          startDate { year month day }
          siteUrl
        }
      }
    }`;
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query: gql, variables: { search: query } }),
      signal: createTimeoutSignal(signal),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      data?: {
        Page?: {
          media?: Array<{
            id: number;
            title?: { english?: string | null; romaji?: string | null };
            coverImage?: { large?: string | null; extraLarge?: string | null };
            bannerImage?: string | null;
            averageScore?: number | null;
            genres?: string[];
            description?: string | null;
            startDate?: { year?: number | null; month?: number | null; day?: number | null };
            siteUrl?: string | null;
          }>;
        };
      };
    };

    const media = payload.data?.Page?.media ?? [];
    const rows: EntertainmentItemRow[] = [];
    for (const m of media) {
      const title = m.title?.english?.trim() || m.title?.romaji?.trim() || "";
      if (!title) continue;
      const year = m.startDate?.year;
      const month = m.startDate?.month ? String(m.startDate.month).padStart(2, "0") : "01";
      const day = m.startDate?.day ? String(m.startDate.day).padStart(2, "0") : "01";
      const row = makeSyntheticRow({
        id: `live-anilist-${m.id}`,
        externalId: `anilist-${m.id}`,
        source: "anilist",
        type: "anime",
        title,
        posterUrl: m.coverImage?.extraLarge || m.coverImage?.large || null,
        backdropUrl: m.bannerImage || m.coverImage?.extraLarge || null,
        releaseDate: year ? `${year}-${month}-${day}` : null,
        rating: typeof m.averageScore === "number" ? m.averageScore / 10 : null,
        genres: m.genres ?? ["Anime"],
        synopsis: m.description ?? null,
        language: "Japanese",
        officialUrl: m.siteUrl || `https://anilist.co/anime/${m.id}`,
      });
      if (row) rows.push(row);
    }
    return rows;
  } catch {
    return [];
  }
}

async function searchJikanAnime(
  query: string,
  signal?: AbortSignal
): Promise<EntertainmentItemRow[]> {
  try {
    const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=6&sfw=true`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: createTimeoutSignal(signal),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      data?: Array<{
        mal_id: number;
        title?: string;
        title_english?: string | null;
        images?: { jpg?: { large_image_url?: string; image_url?: string } };
        score?: number | null;
        genres?: Array<{ name?: string }>;
        synopsis?: string | null;
        aired?: { from?: string | null };
        url?: string | null;
      }>;
    };
    const rows: EntertainmentItemRow[] = [];
    for (const a of payload.data ?? []) {
      const title = a.title_english?.trim() || a.title?.trim() || "";
      if (!title) continue;
      const row = makeSyntheticRow({
        id: `live-jikan-${a.mal_id}`,
        externalId: `jikan-${a.mal_id}`,
        source: "jikan",
        type: "anime",
        title,
        posterUrl: a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || null,
        releaseDate: a.aired?.from ?? null,
        rating: typeof a.score === "number" ? a.score : null,
        genres: (a.genres ?? []).map((g) => g.name ?? "").filter(Boolean),
        synopsis: a.synopsis ?? null,
        language: "Japanese",
        officialUrl: a.url ?? null,
      });
      if (row) rows.push(row);
    }
    return rows;
  } catch {
    return [];
  }
}

async function searchTvMazeShows(
  query: string,
  signal?: AbortSignal
): Promise<EntertainmentItemRow[]> {
  try {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: createTimeoutSignal(signal),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as Array<{
      show?: {
        id: number;
        name?: string;
        type?: string;
        language?: string | null;
        genres?: string[];
        premiered?: string | null;
        rating?: { average?: number | null };
        image?: { original?: string; medium?: string } | null;
        summary?: string | null;
        url?: string | null;
      };
    }>;

    const rows: EntertainmentItemRow[] = [];
    for (const entry of payload.slice(0, 8)) {
      const show = entry.show;
      if (!show?.id || !show.name) continue;
      const isAnime = (show.type ?? "").toLowerCase() === "animation" &&
        (show.language ?? "").toLowerCase() === "japanese";
      const row = makeSyntheticRow({
        id: `live-tvmaze-${show.id}`,
        externalId: `tvmaze-${show.id}`,
        source: "tvmaze",
        type: isAnime ? "anime" : "series",
        title: show.name,
        posterUrl: show.image?.original || show.image?.medium || null,
        releaseDate: show.premiered ?? null,
        rating: show.rating?.average ?? null,
        genres: show.genres && show.genres.length > 0 ? show.genres : ["Series"],
        synopsis: show.summary ?? null,
        language: show.language || inferLanguage([show.name, show.summary ?? ""]),
        officialUrl: show.url ?? null,
      });
      if (row) rows.push(row);
    }
    return rows;
  } catch {
    return [];
  }
}

async function searchItunesMovies(
  query: string,
  country: "IN" | "US" = "IN",
  signal?: AbortSignal
): Promise<EntertainmentItemRow[]> {
  try {
    // Keyless public iTunes Search API (India store + US store run in parallel).
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=movie&entity=movie&country=${country}&limit=8`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: createTimeoutSignal(signal),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        primaryGenreName?: string;
        releaseDate?: string;
        artworkUrl100?: string;
        longDescription?: string;
        shortDescription?: string;
        trackViewUrl?: string;
      }>;
    };

    const rows: EntertainmentItemRow[] = [];
    for (const m of payload.results ?? []) {
      if (!m.trackId || !m.trackName) continue;
      const hiResPoster = m.artworkUrl100
        ? m.artworkUrl100.replace(/100x100bb/i, "600x900bb")
        : null;
      const desc = m.longDescription || m.shortDescription || "";
      const row = makeSyntheticRow({
        id: `live-movie-${m.trackId}`,
        externalId: `itunes-${m.trackId}`,
        source: "Spotin Live",
        type: "movie",
        title: m.trackName,
        posterUrl: hiResPoster,
        releaseDate: m.releaseDate ?? null,
        rating: null,
        genres: [m.primaryGenreName || "Movie"].filter(Boolean),
        synopsis: desc || null,
        language: inferLanguage([m.trackName, m.primaryGenreName ?? "", desc, query]),
        officialUrl: m.trackViewUrl ?? null,
      });
      if (row) rows.push(row);
    }
    return rows;
  } catch {
    return [];
  }
}

const WIKI_PERSON_OR_NON_MEDIA_RE =
  /\b(actor|actress|singer|composer|musician|politician|cricketer|director|cinematographer|filmmaker|screenwriter|writer|producer|editor|choreographer|footballer|athlete|album|song|soundtrack|village|city|town|district|company|university|temple)\b/i;

const WIKI_MEDIA_RE =
  /\b(film|movie|motion picture|television series|tv series|web series|streaming series|miniseries|drama series|comedy series|animated series|anime|documentary)\b/i;

async function searchWikipediaMedia(
  query: string,
  preferredType: "all" | "movie" | "series" | "anime" = "all",
  signal?: AbortSignal
): Promise<EntertainmentItemRow[]> {
  try {
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(query)}` +
      `&gsrnamespace=0&gsrlimit=8&prop=pageimages|extracts|info|description` +
      `&inprop=url&piprop=thumbnail|original&pithumbsize=500&pilicense=any` +
      `&exintro=1&explaintext=1&exsentences=3&format=json&origin=*`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: createTimeoutSignal(signal),
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            index?: number;
            title?: string;
            description?: string;
            extract?: string;
            fullurl?: string;
            thumbnail?: { source?: string };
            original?: { source?: string };
          }
        >;
      };
    };

    const pages = Object.values(payload.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const rows: EntertainmentItemRow[] = [];

    for (const page of pages) {
      const rawTitle = (page.title ?? "").trim();
      if (!rawTitle || /^list of\b/i.test(rawTitle)) continue;
      if (/\bseason\s+\d+$/i.test(rawTitle)) continue;

      const desc = (page.description ?? "").trim();
      const extract = (page.extract ?? "").trim();
      if (desc && WIKI_PERSON_OR_NON_MEDIA_RE.test(desc)) continue;
      if (!WIKI_MEDIA_RE.test(desc) && !WIKI_MEDIA_RE.test(extract.slice(0, 240))) continue;

      const combinedMeta = `${desc} ${extract.slice(0, 240)}`.toLowerCase();
      const type: "movie" | "series" | "anime" = /\banime\b/.test(combinedMeta)
        ? "anime"
        : /\b(television series|tv series|web series|streaming series|miniseries|drama series|comedy series|animated series)\b/.test(
              combinedMeta
            )
          ? "series"
          : "movie";

      if (preferredType !== "all" && type !== preferredType) continue;

      const cleanTitle = rawTitle
        .replace(/\s*\((?:\d{4}\s+)?(?:film|movie|tv series|television series|web series|miniseries|anime)\)$/i, "")
        .trim();
      const yearMatch = `${desc} ${extract}`.match(/\b(19|20)\d{2}\b/);
      const releaseDate = yearMatch ? `${yearMatch[0]}-01-01` : null;
      const language = inferLanguage([cleanTitle, desc, extract, query]);

      const genres: string[] = [];
      if (type === "movie") genres.push("Movie");
      else if (type === "anime") genres.push("Anime");
      else genres.push("Series");
      if (language && language !== "English") genres.push(language);
      if (/\bromantic comedy\b/i.test(combinedMeta)) genres.push("Rom-Com");
      else if (/\baction\b/i.test(combinedMeta)) genres.push("Action");
      else if (/\bthriller\b/i.test(combinedMeta)) genres.push("Thriller");
      else if (/\bhorror\b/i.test(combinedMeta)) genres.push("Horror");
      else if (/\bdrama\b/i.test(combinedMeta)) genres.push("Drama");
      else if (/\bcomedy\b/i.test(combinedMeta)) genres.push("Comedy");
      else if (/\bscience fiction|sci-fi\b/i.test(combinedMeta)) genres.push("Sci-Fi");

      const row = makeSyntheticRow({
        id: `live-ref-${page.pageid}`,
        externalId: `wiki-${page.pageid}`,
        source: "Wikipedia",
        type,
        title: cleanTitle || rawTitle,
        posterUrl: page.thumbnail?.source ?? page.original?.source ?? null,
        releaseDate,
        rating: null,
        genres,
        synopsis: extract || desc || null,
        language,
        officialUrl: page.fullurl ?? null,
      });
      if (row) rows.push(row);
      if (rows.length >= 6) break;
    }

    return rows;
  } catch {
    return [];
  }
}

const SEARCH_CACHE_STORAGE_KEY = "spotin-live-search-cache-v1";
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_MEMORY_CACHE = 80;
const MAX_PERSISTED_CACHE = 30;

interface SearchCacheEntry {
  items: EntertainmentItemRow[];
  cachedAt: number;
}

const searchCache = new Map<string, SearchCacheEntry>();
const inFlightSearches = new Map<string, Promise<EntertainmentItemRow[]>>();

function readPersistedSearchCache(key: string): EntertainmentItemRow[] | null {
  try {
    const raw = localStorage.getItem(SEARCH_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SearchCacheEntry>;
    const entry = map[key];
    if (!entry || !Array.isArray(entry.items)) return null;
    if (Date.now() - entry.cachedAt > SEARCH_CACHE_TTL_MS) return null;
    return entry.items;
  } catch {
    return null;
  }
}

function writePersistedSearchCache(key: string, items: EntertainmentItemRow[]): void {
  try {
    const raw = localStorage.getItem(SEARCH_CACHE_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SearchCacheEntry>) : {};
    map[key] = { items: items.slice(0, 18), cachedAt: Date.now() };
    const entries = Object.entries(map).sort((a, b) => b[1].cachedAt - a[1].cachedAt);
    const trimmed = Object.fromEntries(entries.slice(0, MAX_PERSISTED_CACHE));
    localStorage.setItem(SEARCH_CACHE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors.
  }
}

function rankAndDedupeResults(
  items: EntertainmentItemRow[],
  queryLower: string
): EntertainmentItemRow[] {
  const deduped: EntertainmentItemRow[] = [];
  const seenKeys = new Set<string>();
  const seenTitleType = new Set<string>();

  for (const item of items) {
    const exactKey = normalizeDedupKey(item);
    const looseKey = `${item.type.toLowerCase()}::${item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
    if (seenKeys.has(exactKey) || seenTitleType.has(looseKey)) continue;
    seenKeys.add(exactKey);
    seenTitleType.add(looseKey);
    deduped.push(item);
  }

  return deduped.sort((a, b) => {
    const score = (item: EntertainmentItemRow): number => {
      const t = item.title.toLowerCase().trim();
      let s = 0;
      if (t === queryLower) s += 100;
      else if (t.startsWith(queryLower)) s += 60;
      else if (t.includes(queryLower)) s += 35;
      if (item.poster_url) s += 15;
      if (typeof item.rating === "number" && item.rating > 0) s += 6;
      if (item.source === "Spotin Live" || item.source === "anilist" || item.source === "tvmaze") {
        s += 4;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

export interface LiveSearchOptions {
  signal?: AbortSignal;
  onPartial?: (items: EntertainmentItemRow[]) => void;
}

export async function searchLiveRegionalMedia(
  rawQuery: string,
  preferredType: "all" | "movie" | "series" | "anime" = "all",
  options: LiveSearchOptions = {}
): Promise<EntertainmentItemRow[]> {
  const { signal, onPartial } = options;
  const cleaned = rawQuery.trim().replace(/\s+/g, " ");
  if (cleaned.length < 2) return [];

  const queryLower = cleaned.toLowerCase();
  const cacheKey = `${preferredType}::${queryLower}`;

  // 1) Instant memory cache hit (0ms).
  const memHit = searchCache.get(cacheKey);
  if (memHit && Date.now() - memHit.cachedAt <= SEARCH_CACHE_TTL_MS) {
    onPartial?.(memHit.items);
    return memHit.items;
  }

  // 2) Instant persistent cache hit (0ms across reloads & tabs).
  const storedHit = readPersistedSearchCache(cacheKey);
  if (storedHit) {
    searchCache.set(cacheKey, { items: storedHit, cachedAt: Date.now() });
    onPartial?.(storedHit);
    return storedHit;
  }

  // 3) Share in-flight request if no caller-specific streaming callback/abort is attached.
  if (!onPartial && !signal) {
    const existing = inFlightSearches.get(cacheKey);
    if (existing) return existing;
  }

  const expanded = expandTransliteratedTokens(cleaned);
  const searchTerm =
    expanded.length > 0 && cleaned.split(/\s+/).length === 1 ? cleaned : cleaned;

  const shouldSearchAnime = preferredType === "all" || preferredType === "anime";
  const shouldSearchSeries = preferredType === "all" || preferredType === "series";
  const shouldSearchMovies = preferredType === "all" || preferredType === "movie";

  const runSearch = async (): Promise<EntertainmentItemRow[]> => {
    const collected: EntertainmentItemRow[] = [];
    const emitProgress = (batch: EntertainmentItemRow[]) => {
      if (signal?.aborted || batch.length === 0) return;
      collected.push(...batch);
      if (onPartial) {
        onPartial(rankAndDedupeResults(collected, queryLower));
      }
    };

    const tasks: Array<Promise<unknown>> = [];

    if (shouldSearchMovies) {
      tasks.push(
        searchItunesMovies(searchTerm, "IN", signal).then((rows) => {
          emitProgress(rows);
          return rows;
        })
      );
      tasks.push(
        searchItunesMovies(searchTerm, "US", signal).then((rows) => {
          emitProgress(rows);
          return rows;
        })
      );
    }

    if (shouldSearchSeries) {
      tasks.push(
        searchTvMazeShows(searchTerm, signal).then((rows) => {
          emitProgress(rows);
          return rows;
        })
      );
    }

    if (shouldSearchAnime) {
      tasks.push(
        searchAniListAnime(searchTerm, signal).then(async (rows) => {
          if (rows.length > 0) {
            emitProgress(rows);
            return rows;
          }
          if (signal?.aborted) return [];
          const fallback = await searchJikanAnime(searchTerm, signal);
          emitProgress(fallback);
          return fallback;
        })
      );
    }

    // Launch Wikipedia in parallel so theatrical/regional titles (e.g. "Alias Rukmini") never wait on a waterfall.
    tasks.push(
      searchWikipediaMedia(searchTerm, preferredType, signal).then((rows) => {
        emitProgress(rows);
        return rows;
      })
    );

    await Promise.allSettled(tasks);

    if (signal?.aborted) return [];

    const finalResults = rankAndDedupeResults(collected, queryLower);

    if (searchCache.size >= MAX_MEMORY_CACHE) {
      const firstKey = searchCache.keys().next().value;
      if (firstKey) searchCache.delete(firstKey);
    }
    searchCache.set(cacheKey, { items: finalResults, cachedAt: Date.now() });
    if (finalResults.length > 0) {
      writePersistedSearchCache(cacheKey, finalResults);
    }
    return finalResults;
  };

  const promise = runSearch();
  if (!onPartial && !signal) {
    inFlightSearches.set(cacheKey, promise);
    promise.finally(() => inFlightSearches.delete(cacheKey));
  }
  return promise;
}

const REGIONAL_CACHE_KEY = "spotin-regional-cache-v1";
const REGIONAL_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const REGIONAL_SEARCH_TERMS: Record<string, { movie: string; series: string }> = {
  te: { movie: "Telugu movie", series: "Telugu" },
  ta: { movie: "Tamil movie", series: "Tamil" },
  hi: { movie: "Hindi Bollywood", series: "Hindi" },
  ml: { movie: "Malayalam movie", series: "Malayalam" },
  kn: { movie: "Kannada movie", series: "Kannada" },
  en: { movie: "popular movie", series: "drama" },
};

function readRegionalCache(key: string): EntertainmentItemRow[] | null {
  try {
    const raw = localStorage.getItem(REGIONAL_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<
      string,
      { items: EntertainmentItemRow[]; cachedAt: number }
    >;
    const entry = map[key];
    if (!entry || !Array.isArray(entry.items)) return null;
    if (Date.now() - entry.cachedAt > REGIONAL_CACHE_TTL_MS) return null;
    return entry.items;
  } catch {
    return null;
  }
}

function writeRegionalCache(key: string, items: EntertainmentItemRow[]): void {
  try {
    const raw = localStorage.getItem(REGIONAL_CACHE_KEY);
    const map = raw
      ? (JSON.parse(raw) as Record<string, { items: EntertainmentItemRow[]; cachedAt: number }>)
      : {};
    map[key] = { items: items.slice(0, 12), cachedAt: Date.now() };
    localStorage.setItem(REGIONAL_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Automatically fetches keyless regional movies, series, and anime when
 * synced results for a chosen language have fewer than 6 items.
 */
export async function fetchRegionalSuggestions(
  languageCode: string,
  preferredType: "all" | "movie" | "series" | "anime" = "all"
): Promise<EntertainmentItemRow[]> {
  const norm = languageCode.trim().toLowerCase();
  if (!norm || norm === "all") return [];

  const cacheKey = `${norm}::${preferredType}`;
  const cached = readRegionalCache(cacheKey);
  if (cached && cached.length > 0) return cached;

  const preset = REGIONAL_SEARCH_TERMS[norm] ?? {
    movie: `${norm} movie`,
    series: norm,
  };

  const results = await searchLiveRegionalMedia(
    preferredType === "series" ? preset.series : preset.movie,
    preferredType
  );
  const tagged = results.map((item) => ({
    ...item,
    language: item.language || (norm === "te" ? "Telugu" : norm === "ta" ? "Tamil" : norm === "hi" ? "Hindi" : norm === "ml" ? "Malayalam" : norm === "kn" ? "Kannada" : "English"),
    region: norm === "en" ? "Global" : "IN",
  }));

  if (tagged.length > 0) {
    writeRegionalCache(cacheKey, tagged);
  }
  return tagged;
}

