import { sanitizeExternalUrl } from "../lib/url";
import type { LocalEventRow } from "../types/spotin";

const TECHSNAP_EVENTS_URL = "https://techsnap.in/events/feed.json";
const TECHSNAP_HACKATHONS_URL = "https://techsnap.in/hackathons/feed.json";
const LIVE_EVENTS_CACHE_PREFIX = "spotin-live-events-v2:";
const CACHE_TTL_MS = 10 * 60 * 1000;
export const UPCOMING_EVENT_WINDOW_DAYS = 10;
const COMPLETED_GRACE_MS = 2 * 60 * 60 * 1000;

interface TechsnapEventRaw {
  title?: string;
  url?: string;
  register_url?: string;
  apply_url?: string;
  type?: string;
  topics?: string[];
  start_date?: string;
  end_date?: string | null;
  start_time_ist?: string | null;
  end_time_ist?: string | null;
  mode?: string;
  city?: string | null;
  venue?: string | null;
  address?: string | null;
  organiser?: string | null;
  free?: boolean | null;
  registration_status?: string | null;
  last_verified_at?: string | null;
}

interface WorkerEventsResponse {
  events?: Array<{
    $id: string;
    title: string;
    category: string;
    city: string;
    venue: string;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    start_date: string;
    end_date?: string | null;
    source_url: string;
    source_name?: string;
    verification_status: string;
    last_checked_at?: string | null;
    mode?: "offline" | "online" | "hybrid";
    organizer_name?: string | null;
    entry_fee?: number | null;
  }>;
}

const CITY_CANONICAL_MAP: Record<string, string> = {
  bangalore: "Bengaluru",
  bengaluru: "Bengaluru",
  hyderabad: "Hyderabad",
  secunderabad: "Hyderabad",
  "rai durg": "Hyderabad",
  madhapur: "Hyderabad",
  gachibowli: "Hyderabad",
  mumbai: "Mumbai",
  "navi mumbai": "Mumbai",
  thane: "Mumbai",
  delhi: "Delhi NCR",
  "new delhi": "Delhi NCR",
  "delhi ncr": "Delhi NCR",
  gurgaon: "Delhi NCR",
  gurugram: "Delhi NCR",
  noida: "Delhi NCR",
  faridabad: "Delhi NCR",
  ghaziabad: "Delhi NCR",
  chennai: "Chennai",
  pune: "Pune",
  kolkata: "Kolkata",
  visakhapatnam: "Visakhapatnam",
  vizag: "Visakhapatnam",
  vijayawada: "Vijayawada",
  ahmedabad: "Ahmedabad",
  kochi: "Kochi",
  jaipur: "Jaipur",
  chandigarh: "Chandigarh",
  coimbatore: "Coimbatore",
  bhopal: "Bhopal",
  indore: "Indore",
  nagpur: "Nagpur",
  lucknow: "Lucknow",
  surat: "Surat",
  mysuru: "Mysuru",
  mysore: "Mysuru",
  thiruvananthapuram: "Thiruvananthapuram",
};

const memoryCache = new Map<string, { fetchedAt: number; events: LocalEventRow[] }>();

function decodeText(raw?: string | null): string {
  return String(raw ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeEventCity(rawCity?: string | null, fallback = "Online"): string {
  const cleaned = decodeText(rawCity);
  if (!cleaned || cleaned.toLowerCase() === "null" || cleaned.toLowerCase() === "unknown") {
    return fallback;
  }
  const lower = cleaned.toLowerCase();
  const exact = CITY_CANONICAL_MAP[lower];
  if (exact) return exact;
  for (const [alias, canonical] of Object.entries(CITY_CANONICAL_MAP)) {
    if (lower.includes(alias)) return canonical;
  }
  return cleaned;
}

function stableId(prefix: string, input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}_${(hash >>> 0).toString(16)}`;
}

function buildIso(dateStr?: string | null, timeIst?: string | null, fallbackHourUtc = 9): string | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const ms = new Date(trimmed).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const day = trimmed.slice(0, 10);
    if (timeIst && /^\d{1,2}:\d{2}/.test(timeIst.trim())) {
      const parts = timeIst.trim().split(":");
      const hh = (parts[0] ?? "09").padStart(2, "0");
      const mm = (parts[1] ?? "00").padStart(2, "0");
      const ms = new Date(`${day}T${hh}:${mm}:00+05:30`).getTime();
      if (Number.isFinite(ms)) return new Date(ms).toISOString();
    }
    const ms = new Date(`${day}T${String(fallbackHourUtc).padStart(2, "0")}:00:00.000Z`).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  const ms = new Date(trimmed).getTime();
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function classifyLiveCategory(title: string, rawType = "", topics?: string[]): string {
  const s = `${title} ${rawType} ${Array.isArray(topics) ? topics.join(" ") : ""}`.toLowerCase();
  if (/\b(anime|manga|cosplay|otaku|comic\s*con)\b/.test(s)) return "Anime & Manga";
  if (/\b(hackathon|hack\b|coding|developer|devfest|ai\b|llm|cloud|python|react|web3|startup|tech|data|devops|foss)\b/.test(s)) {
    return "Tech & Hackathons";
  }
  if (/\b(esports|gaming|valorant|bgmi|lan\b|chess)\b/.test(s)) return "Gaming & Esports";
  if (/\b(stand[- ]?up|comedy|open\s*mic|improv)\b/.test(s)) return "Stand-up Comedy";
  if (/\b(concert|music|dj\b|live\s*band|acoustic|jazz|rock|edm|sufi|new\s*year|party|festival)\b/.test(s)) {
    return "Music & Concerts";
  }
  if (/\b(food|coffee|culinary|wine|beer|brunch|dining)\b/.test(s)) return "Food Festivals";
  if (/\b(movie|film|cinema|screening)\b/.test(s)) return "Movies & Screenings";
  if (/\b(exhibition|expo|haat|gallery|art\b|fashion|design|book\s*launch|book\s*fair)\b/.test(s)) {
    return "Exhibitions";
  }
  if (/\b(theatre|theater|drama|play|storytelling|poetry)\b/.test(s)) return "Theatre & Arts";
  if (/\b(run\b|marathon|5k|10k|cycling|cricket|football|fitness|yoga|mobility|sports|trek)\b/.test(s)) {
    return "Sports Activities";
  }
  if (/\b(photo|photography|workshop|bootcamp|masterclass|summit)\b/.test(s)) {
    return "Photography & Workshops";
  }
  return "Community Meetups";
}

function isPlaceholderSourceUrl(url?: string | null): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  if (lower.includes("example.com")) return true;
  if (lower === "https://www.openstreetmap.org/" || lower === "https://openstreetmap.org/") return true;
  if (lower === "https://anilist.co/" || lower === "https://www.anilist.co/") return true;
  if (lower.startsWith("https://spotin.spotinmyapps.workers.dev/sports")) return true;
  return false;
}

const CLOSED_EVENT_STATUSES = new Set([
  "cancelled",
  "canceled",
  "expired",
  "booking_closed",
  "closed",
  "sold_out",
]);

const CLOSED_EVENT_TITLE_REGEX =
  /\b(sold\s*out|booking(?:s)?\s*closed|registration(?:s)?\s*closed|entries\s*closed|cancelled|canceled|event\s*ended)\b/i;

export function isActiveUpcomingEvent(row: LocalEventRow): boolean {
  if (row.visibility === "private") return true;
  const status = String(row.verification_status ?? "").toLowerCase().trim();
  if (CLOSED_EVENT_STATUSES.has(status)) return false;
  if (CLOSED_EVENT_TITLE_REGEX.test(row.title || "")) return false;
  const refRaw = row.end_date || row.start_date;
  const refMs = refRaw ? new Date(refRaw).getTime() : NaN;
  const startMs = row.start_date ? new Date(row.start_date).getTime() : refMs;
  const now = Date.now();
  if (Number.isFinite(refMs) && refMs < now - COMPLETED_GRACE_MS) return false;
  // Synced (non-user-hosted) events stay strictly inside the next 10-day window.
  if (!row.created_by && Number.isFinite(startMs)) {
    if (startMs > now + UPCOMING_EVENT_WINDOW_DAYS * 24 * 60 * 60 * 1000) return false;
  }
  return true;
}

export function isRealEventRow(row: LocalEventRow): boolean {
  if (row.visibility === "private") return true;
  if (row.created_by) return true;
  if (row.$id.startsWith("evt_local_") || row.$id.startsWith("priv_")) return true;
  return !isPlaceholderSourceUrl(row.source_url);
}

function readCachedEvents(cacheKey: string): LocalEventRow[] | null {
  const mem = memoryCache.get(cacheKey);
  if (mem && Date.now() - mem.fetchedAt < CACHE_TTL_MS) {
    return mem.events;
  }
  try {
    const raw = localStorage.getItem(`${LIVE_EVENTS_CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { fetchedAt?: number; events?: LocalEventRow[] };
    if (
      typeof parsed.fetchedAt === "number" &&
      Date.now() - parsed.fetchedAt < CACHE_TTL_MS &&
      Array.isArray(parsed.events)
    ) {
      memoryCache.set(cacheKey, { fetchedAt: parsed.fetchedAt, events: parsed.events });
      return parsed.events;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeCachedEvents(cacheKey: string, events: LocalEventRow[]): void {
  const entry = { fetchedAt: Date.now(), events };
  memoryCache.set(cacheKey, entry);
  try {
    localStorage.setItem(
      `${LIVE_EVENTS_CACHE_PREFIX}${cacheKey}`,
      JSON.stringify({ fetchedAt: entry.fetchedAt, events: events.slice(0, 140) })
    );
  } catch {
    // Ignore quota errors
  }
}

async function fetchJsonWithAbort<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchTechsnapBrowserFeed(cutoffMs: number, maxFutureMs: number): Promise<LocalEventRow[]> {
  const [eventsPayload, hackathonsPayload] = await Promise.all([
    fetchJsonWithAbort<{ items?: TechsnapEventRaw[] }>(TECHSNAP_EVENTS_URL, 5500),
    fetchJsonWithAbort<{ items?: TechsnapEventRaw[] }>(TECHSNAP_HACKATHONS_URL, 5500),
  ]);

  const nowIso = new Date().toISOString();
  const out: LocalEventRow[] = [];

  const mapRaw = (items: TechsnapEventRaw[] | undefined, isHackathon: boolean, limit: number) => {
    let added = 0;
    for (const raw of items ?? []) {
      if (added >= limit) break;
      const title = decodeText(raw.title).slice(0, 220);
      const regStatus = String(raw.registration_status ?? "").toLowerCase();
      if (/(closed|ended|expired|cancelled|canceled|sold)/.test(regStatus)) continue;
      if (CLOSED_EVENT_TITLE_REGEX.test(title)) continue;
      const startIso = buildIso(raw.start_date, raw.start_time_ist, 9);
      if (!title || !startIso) continue;
      const endIso = buildIso(raw.end_date ?? raw.start_date, raw.end_time_ist, 13) ?? startIso;
      const startMs = new Date(startIso).getTime();
      const endMs = Math.max(startMs, new Date(endIso).getTime());
      if (endMs < cutoffMs || startMs > maxFutureMs) continue;
      const directUrl =
        sanitizeExternalUrl(raw.register_url) ||
        sanitizeExternalUrl(raw.apply_url) ||
        sanitizeExternalUrl(raw.url);
      if (!directUrl) continue;
      const isOnline = String(raw.mode ?? "").toLowerCase() === "online";
      const city = normalizeEventCity(raw.city, isOnline ? "Online" : "India");
      const venue = decodeText(raw.venue ?? raw.organiser ?? (isOnline ? "Online Event" : city)) || city;
      out.push({
        $id: stableId(isHackathon ? "live_hack" : "live_ts", directUrl),
        $sequence: "0",
        $tableId: "local_events",
        $databaseId: "spotin_db",
        $createdAt: nowIso,
        $updatedAt: nowIso,
        $permissions: ['read("any")'],
        title,
        category: isHackathon ? "Tech & Hackathons" : classifyLiveCategory(title, raw.type ?? "", raw.topics),
        city,
        venue,
        address: decodeText(raw.address) || null,
        start_date: startIso,
        end_date: endIso,
        source_url: directUrl,
        verification_status: "source_verified",
        last_checked_at: raw.last_verified_at ?? nowIso,
        mode: isOnline ? "online" : "offline",
        organizer_name: decodeText(raw.organiser) || "Techsnap Community",
        entry_fee: raw.free === true ? 0 : null,
        join_mode: "direct",
      });
      added += 1;
    }
  };

  mapRaw(eventsPayload?.items, false, 90);
  mapRaw(hackathonsPayload?.items, true, 40);
  return out;
}

async function fetchWorkerEventsApi(
  city?: string | null,
  lat?: number | null,
  lng?: number | null
): Promise<LocalEventRow[]> {
  const params = new URLSearchParams();
  if (city && city !== "all") params.set("city", city);
  if (typeof lat === "number" && Number.isFinite(lat)) params.set("lat", String(lat));
  if (typeof lng === "number" && Number.isFinite(lng)) params.set("lng", String(lng));
  const query = params.toString();
  const payload = await fetchJsonWithAbort<WorkerEventsResponse>(
    `/api/events${query ? `?${query}` : ""}`,
    6500
  );
  if (!payload?.events?.length) return [];

  const nowIso = new Date().toISOString();
  return payload.events
    .map((raw): LocalEventRow | null => {
      const safeUrl = sanitizeExternalUrl(raw.source_url);
      if (!raw.title || !safeUrl) return null;
      return {
        $id: raw.$id || stableId("live_api", safeUrl),
        $sequence: "0",
        $tableId: "local_events",
        $databaseId: "spotin_db",
        $createdAt: nowIso,
        $updatedAt: nowIso,
        $permissions: ['read("any")'],
        title: decodeText(raw.title),
        category: raw.category || "Community Meetups",
        city: normalizeEventCity(raw.city, "India"),
        venue: decodeText(raw.venue) || raw.city,
        address: raw.address ? decodeText(raw.address) : null,
        lat: typeof raw.lat === "number" ? raw.lat : null,
        lng: typeof raw.lng === "number" ? raw.lng : null,
        start_date: raw.start_date,
        end_date: raw.end_date ?? raw.start_date,
        source_url: safeUrl,
        verification_status:
          (raw.verification_status as LocalEventRow["verification_status"]) || "source_verified",
        last_checked_at: raw.last_checked_at ?? nowIso,
        mode: raw.mode ?? "offline",
        organizer_name: raw.organizer_name ?? raw.source_name ?? null,
        entry_fee: typeof raw.entry_fee === "number" ? raw.entry_fee : null,
        join_mode: "direct",
      };
    })
    .filter((item): item is LocalEventRow => item !== null);
}

/**
 * Pulls live real upcoming India events straight from keyless public feeds (Techsnap CORS JSON
 * + Cloudflare Worker `/api/events` for Luma & AllEvents.in JSON-LD). Cached for 10 minutes
 * and filtered strictly to today → next 10 days (excluding completed, closed, or sold-out items).
 */
export async function fetchLiveInternetEvents(options?: {
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  force?: boolean;
}): Promise<LocalEventRow[]> {
  const cityKey = (options?.city ?? "all").trim().toLowerCase() || "all";
  if (!options?.force) {
    const cached = readCachedEvents(cityKey);
    if (cached && cached.length > 0) return cached;
  }

  const cutoffMs = Date.now() - COMPLETED_GRACE_MS;
  const maxFutureMs = Date.now() + UPCOMING_EVENT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const [workerEvents, techsnapEvents] = await Promise.all([
    fetchWorkerEventsApi(options?.city, options?.lat, options?.lng),
    fetchTechsnapBrowserFeed(cutoffMs, maxFutureMs),
  ]);

  const seen = new Set<string>();
  const combined: LocalEventRow[] = [];
  for (const row of [...workerEvents, ...techsnapEvents]) {
    if (!isActiveUpcomingEvent(row)) continue;
    const key = `${row.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}::${row.city.toLowerCase()}::${row.start_date.slice(0, 10)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(row);
  }
  combined.sort(
    (a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
  );

  if (combined.length > 0) {
    writeCachedEvents(cityKey, combined);
  }
  return combined;
}
