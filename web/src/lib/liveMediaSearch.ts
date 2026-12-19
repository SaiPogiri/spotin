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

async function searchAniListAnime(query: string): Promise<EntertainmentItemRow[]> {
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
      signal: AbortSignal.timeout(4500),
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

async function searchJikanAnime(query: string): Promise<EntertainmentItemRow[]> {
  try {
    const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=6&sfw=true`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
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

async function searchTvMazeShows(query: string): Promise<EntertainmentItemRow[]> {
  try {
    const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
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

async function searchItunesMovies(query: string): Promise<EntertainmentItemRow[]> {
  try {
    // Keyless public iTunes Search API scoped to India store for rich Telugu, Tamil, Hindi, Malayalam, Kannada & global movies.
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=movie&entity=movie&country=IN&limit=8`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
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

const searchCache = new Map<string, EntertainmentItemRow[]>();

export async function searchLiveRegionalMedia(
  rawQuery: string,
  preferredType: "all" | "movie" | "series" | "anime" = "all"
): Promise<EntertainmentItemRow[]> {
  const cleaned = rawQuery.trim();
  if (cleaned.length < 2) return [];

  const cacheKey = `${preferredType}::${cleaned.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  // Use primary transliteration alias if query contains common Indian alternate spellings.
  const expanded = expandTransliteratedTokens(cleaned);
  const searchTerm = expanded.length > 0 && cleaned.split(/\s+/).length === 1
    ? cleaned
    : cleaned;

  const shouldSearchAnime = preferredType === "all" || preferredType === "anime";
  const shouldSearchSeries = preferredType === "all" || preferredType === "series";
  const shouldSearchMovies = preferredType === "all" || preferredType === "movie";

  const [movies, series, animePrimary] = await Promise.all([
    shouldSearchMovies ? searchItunesMovies(searchTerm) : Promise.resolve([]),
    shouldSearchSeries ? searchTvMazeShows(searchTerm) : Promise.resolve([]),
    shouldSearchAnime ? searchAniListAnime(searchTerm) : Promise.resolve([]),
  ]);

  let anime = animePrimary;
  if (shouldSearchAnime && anime.length === 0) {
    anime = await searchJikanAnime(searchTerm);
  }

  const combined = [...movies, ...series, ...anime];
  const deduped: EntertainmentItemRow[] = [];
  const seenKeys = new Set<string>();
  const seenTitleType = new Set<string>();

  for (const item of combined) {
    const exactKey = normalizeDedupKey(item);
    const looseKey = `${item.type.toLowerCase()}::${item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
    if (seenKeys.has(exactKey) || seenTitleType.has(looseKey)) continue;
    seenKeys.add(exactKey);
    seenTitleType.add(looseKey);
    deduped.push(item);
  }

  // Keep memory cache bounded.
  if (searchCache.size > 80) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  searchCache.set(cacheKey, deduped);
  return deduped;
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

