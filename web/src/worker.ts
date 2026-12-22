/**
 * Production Cloudflare Worker entry point for Spotin.
 *
 * - Adds security headers (CSP, nosniff, DENY framing, Referrer-Policy, Permissions-Policy)
 *   to every response served by the Worker.
 * - Routes `POST /api/chat` through Cloudflare Workers AI (`env.AI`) using
 *   `@cf/meta/llama-3.1-8b-instruct` with payload caps and per-IP in-memory rate limiting.
 * - Returns `{ answer: "", fallback: true }` when AI is unavailable, rate-limited,
 *   or errors so Ask Spotin seamlessly switches to its built-in local matcher.
 * - Passes all other requests to static assets via `env.ASSETS.fetch`.
 */

interface WorkersAiBinding {
  run(
    model: string,
    input: {
      messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
      max_tokens?: number;
      temperature?: number;
    }
  ): Promise<{ response?: string }>;
}

interface StaticAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface SpotinWorkerEnv {
  AI?: WorkersAiBinding;
  ASSETS: StaticAssetsBinding;
}

interface ChatRequestPayload {
  query?: string;
  summary?: {
    moviesCount?: number;
    animeCount?: number;
    eventsCount?: number;
    offersCount?: number;
  };
  contextItems?: Array<{
    type?: string;
    title?: string;
    meta?: string;
  }>;
}

const MAX_BODY_BYTES = 8192;
const MAX_QUERY_LEN = 260;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_LIMIT_ENTRIES = 2000;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https:",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  const response = new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  return applySecurityHeaders(response);
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  if (rateLimitStore.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) {
        rateLimitStore.delete(k);
      }
    }
  }
  const existing = rateLimitStore.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }
  existing.count += 1;
  return false;
}

async function handleChat(request: Request, env: SpotinWorkerEnv): Promise<Response> {
  if (request.method === "OPTIONS") {
    return applySecurityHeaders(new Response(null, { status: 204 }));
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed", fallback: true }, 405);
  }

  const clientIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  if (isRateLimited(clientIp)) {
    return jsonResponse({ answer: "", fallback: true, error: "Too many requests" }, 429);
  }

  let body: ChatRequestPayload;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Request too large", fallback: true }, 413);
    }
    body = JSON.parse(raw) as ChatRequestPayload;
  } catch {
    return jsonResponse({ error: "Invalid request body", fallback: true }, 400);
  }

  const query = String(body.query ?? "").trim().slice(0, MAX_QUERY_LEN);
  if (!query) {
    return jsonResponse({ answer: "", fallback: true }, 400);
  }

  if (!env.AI) {
    return jsonResponse({ answer: "", fallback: true }, 200);
  }

  const contextLines = Array.isArray(body.contextItems)
    ? body.contextItems
        .slice(0, 12)
        .map((item) => {
          const itemType = String(item?.type ?? "item").slice(0, 24);
          const itemTitle = String(item?.title ?? "").trim().slice(0, 100);
          if (!itemTitle) return "";
          const itemMeta = item?.meta ? ` (${String(item.meta).slice(0, 80)})` : "";
          return `- [${itemType}] ${itemTitle}${itemMeta}`;
        })
        .filter(Boolean)
        .join("\n")
    : "";

  const counts = body.summary ?? {};
  const systemPrompt = [
    "You are Ask Spotin, a concise, friendly guide for Spotin (Discover. Rate. Gather.), an India-first movies, anime, series, live sports, and local events discovery platform.",
    "Answer ONLY using the provided Spotin catalog context. Never invent dates, venues, prices, ratings, tickets, or streaming links.",
    "When the user asks by city (e.g. Hyderabad, Bengaluru, Mumbai, Visakhapatnam), language (Telugu, Tamil, Hindi, Malayalam, Kannada, Japanese, English), mood, or category (movie, series, anime, sport, event, offer), prioritize matching items from the context and name up to 3 exact titles with key metadata (date/city/rating) if present.",
    "If no matching items appear in the context, state that briefly and suggest trying a broader filter or another tab.",
    "Keep replies to 2-3 short, helpful sentences in plain user-friendly language.",
    `Catalog snapshot: ${counts.moviesCount ?? 0} movies, ${counts.animeCount ?? 0} anime, ${counts.eventsCount ?? 0} local events, ${counts.offersCount ?? 0} offers.`,
    contextLines ? `Relevant items:\n${contextLines}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ],
      max_tokens: 180,
      temperature: 0.3,
    });
    const answer = String(result?.response ?? "").trim();
    if (!answer) {
      return jsonResponse({ answer: "", fallback: true }, 200);
    }
    return jsonResponse({ answer, fallback: false }, 200);
  } catch {
    return jsonResponse({ answer: "", fallback: true }, 200);
  }
}

interface WorkerLiveEvent {
  $id: string;
  title: string;
  category: string;
  city: string;
  venue: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  start_date: string;
  end_date: string;
  source_url: string;
  source_name: string;
  verification_status: string;
  last_checked_at: string;
  mode: "offline" | "online" | "hybrid";
  organizer_name?: string | null;
  entry_fee?: number | null;
  join_mode: "direct";
}

const WORKER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Spotin/1.0";

const CITY_SLUG_MAP: Record<string, { city: string; slug: string; lat: number; lng: number }> = {
  hyderabad: { city: "Hyderabad", slug: "hyderabad", lat: 17.385, lng: 78.4867 },
  secunderabad: { city: "Hyderabad", slug: "hyderabad", lat: 17.4399, lng: 78.4983 },
  bengaluru: { city: "Bengaluru", slug: "bengaluru", lat: 12.9716, lng: 77.5946 },
  bangalore: { city: "Bengaluru", slug: "bengaluru", lat: 12.9716, lng: 77.5946 },
  mumbai: { city: "Mumbai", slug: "mumbai", lat: 19.076, lng: 72.8777 },
  delhi: { city: "Delhi NCR", slug: "delhi", lat: 28.6139, lng: 77.209 },
  "delhi ncr": { city: "Delhi NCR", slug: "delhi", lat: 28.6139, lng: 77.209 },
  chennai: { city: "Chennai", slug: "chennai", lat: 13.0827, lng: 80.2707 },
  pune: { city: "Pune", slug: "pune", lat: 18.5204, lng: 73.8567 },
  visakhapatnam: { city: "Visakhapatnam", slug: "visakhapatnam", lat: 17.6868, lng: 83.2185 },
  vizag: { city: "Visakhapatnam", slug: "visakhapatnam", lat: 17.6868, lng: 83.2185 },
  vijayawada: { city: "Vijayawada", slug: "vijayawada", lat: 16.5062, lng: 80.648 },
  kolkata: { city: "Kolkata", slug: "kolkata", lat: 22.5726, lng: 88.3639 },
  ahmedabad: { city: "Ahmedabad", slug: "ahmedabad", lat: 23.0225, lng: 72.5714 },
  kochi: { city: "Kochi", slug: "kochi", lat: 9.9312, lng: 76.2673 },
  jaipur: { city: "Jaipur", slug: "jaipur", lat: 26.9124, lng: 75.7873 },
};

function decodeEntities(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (value.startsWith("http://")) value = `https://${value.slice(7)}`;
  if (!value.startsWith("https://")) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return null;
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"]) {
      parsed.searchParams.delete(k);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function classifyCategory(title: string, hint = ""): string {
  const s = `${title} ${hint}`.toLowerCase();
  if (/\b(anime|manga|cosplay|otaku|comic\s*con)\b/.test(s)) return "Anime & Manga";
  if (/\b(hackathon|hack\b|coding|developer|devfest|ai\b|llm|cloud|python|web3|startup|tech|data|devops)\b/.test(s)) {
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

function normalizeWorkerDate(raw: unknown, fallbackHourUtc = 13): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = new Date(`${trimmed}T${String(fallbackHourUtc).padStart(2, "0")}:00:00.000Z`).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  const ms = new Date(trimmed).getTime();
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function isEventClosedOrCancelled(title: string, statusHint = ""): boolean {
  if (/(closed|ended|expired|cancelled|canceled|soldout|sold_out|discontinued|past)/i.test(statusHint)) {
    return true;
  }
  return /\b(sold\s*out|booking(?:s)?\s*closed|registration(?:s)?\s*closed|entries\s*closed|cancelled|canceled|event\s*ended)\b/i.test(
    title
  );
}

function isWithinEventWindow(
  startIso: string,
  endIso: string,
  cutoffMs: number,
  maxFutureMs: number
): boolean {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (!Number.isFinite(startMs)) return false;
  const effectiveEnd = Number.isFinite(endMs) ? Math.max(startMs, endMs) : startMs;
  if (effectiveEnd < cutoffMs) return false;
  if (startMs > maxFutureMs) return false;
  return true;
}

function shortStableId(prefix: string, input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${prefix}_${(h >>> 0).toString(16)}`;
}

async function fetchLumaForCoords(
  lat: number,
  lng: number,
  fallbackCity: string,
  cutoffMs: number,
  maxFutureMs: number
): Promise<WorkerLiveEvent[]> {
  try {
    const res = await fetch(
      `https://api.lu.ma/discover/get-paginated-events?latitude=${lat}&longitude=${lng}&pagination_limit=12`,
      { headers: { "User-Agent": WORKER_USER_AGENT, Accept: "application/json" } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      entries?: Array<{
        ticket_info?: { is_sold_out?: boolean };
        event?: {
          api_id?: string;
          name?: string;
          url?: string;
          start_at?: string;
          end_at?: string;
          location_type?: string;
          visibility?: string;
          geo_address_info?: {
            city?: string;
            address?: string;
            sublocality?: string;
            full_address?: string;
            place_coordinate?: { latitude?: number; longitude?: number };
          };
        };
      }>;
    };
    const nowIso = new Date().toISOString();
    const out: WorkerLiveEvent[] = [];
    for (const entry of json.entries ?? []) {
      const evt = entry.event;
      if (!evt?.name || !evt.url) continue;
      if (entry.ticket_info?.is_sold_out === true) continue;
      const title = decodeEntities(evt.name).slice(0, 220);
      if (isEventClosedOrCancelled(title, evt.visibility ?? "")) continue;
      const startIso = normalizeWorkerDate(evt.start_at, 12);
      if (!startIso) continue;
      const endIso = normalizeWorkerDate(evt.end_at, 15) ?? startIso;
      if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
      const directUrl = cleanHttpsUrl(
        evt.url.startsWith("https://") ? evt.url : `https://lu.ma/${evt.url}`
      );
      if (!directUrl) continue;
      const geo = evt.geo_address_info ?? {};
      const isOnline = String(evt.location_type ?? "").toLowerCase() === "online";
      const city = decodeEntities(geo.city || fallbackCity) || fallbackCity;
      const venue =
        decodeEntities(geo.address || geo.sublocality || (isOnline ? "Online via Luma" : city)).slice(0, 200) ||
        city;
      out.push({
        $id: shortStableId("live_luma", evt.api_id || directUrl),
        title,
        category: classifyCategory(title),
        city,
        venue,
        address: decodeEntities(geo.full_address || "") || null,
        lat: typeof geo.place_coordinate?.latitude === "number" ? geo.place_coordinate.latitude : lat,
        lng: typeof geo.place_coordinate?.longitude === "number" ? geo.place_coordinate.longitude : lng,
        start_date: startIso,
        end_date: endIso,
        source_url: directUrl,
        source_name: "Luma",
        verification_status: "source_verified",
        last_checked_at: nowIso,
        mode: isOnline ? "online" : "offline",
        join_mode: "direct",
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchAllEventsForCity(
  slug: string,
  fallbackCity: string,
  cutoffMs: number,
  maxFutureMs: number
): Promise<WorkerLiveEvent[]> {
  try {
    const res = await fetch(`https://www.allevents.in/${encodeURIComponent(slug)}/all`, {
      headers: { "User-Agent": WORKER_USER_AGENT, Accept: "text/html" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const nowIso = new Date().toISOString();
    const out: WorkerLiveEvent[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null && out.length < 24) {
      let parsed: unknown;
      try {
        parsed = JSON.parse((match[1] ?? "").trim());
      } catch {
        continue;
      }
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const rawNode of list) {
        if (out.length >= 24 || !rawNode || typeof rawNode !== "object") continue;
        const node = rawNode as Record<string, unknown>;
        const typeStr = String(node["@type"] ?? "");
        if (!/Event|Festival/i.test(typeStr)) continue;
        const title = decodeEntities(node.name).slice(0, 220);
        const offersRaw = node.offers;
        const offersArr = Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : [];
        const allSoldOut =
          offersArr.length > 0 &&
          offersArr.every((o) =>
            /SoldOut|Discontinued/i.test(String((o as Record<string, unknown>)?.availability ?? ""))
          );
        if (allSoldOut || isEventClosedOrCancelled(title, String(node.eventStatus ?? ""))) continue;
        const directUrl = cleanHttpsUrl(node.url);
        const startIso = normalizeWorkerDate(node.startDate, 13);
        if (!title || !directUrl || !startIso) continue;
        const endIso = normalizeWorkerDate(node.endDate ?? node.startDate, 16) ?? startIso;
        if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
        const loc = (node.location ?? {}) as Record<string, unknown>;
        const addr = (loc.address ?? {}) as Record<string, unknown>;
        const geo = (loc.geo ?? {}) as Record<string, unknown>;
        const city = decodeEntities(addr.addressLocality || fallbackCity) || fallbackCity;
        const venue = decodeEntities(loc.name || addr.streetAddress || city).slice(0, 200) || city;
        const latNum = Number.parseFloat(String(geo.latitude ?? ""));
        const lngNum = Number.parseFloat(String(geo.longitude ?? ""));
        const organizers = Array.isArray(node.organizer) ? node.organizer : [];
        const firstOrg = (organizers[0] ?? null) as Record<string, unknown> | null;
        out.push({
          $id: shortStableId("live_ae", directUrl),
          title,
          category: classifyCategory(title, typeStr),
          city,
          venue,
          address: decodeEntities(addr.streetAddress || "") || null,
          lat: Number.isFinite(latNum) ? latNum : null,
          lng: Number.isFinite(lngNum) ? lngNum : null,
          start_date: startIso,
          end_date: endIso,
          source_url: directUrl,
          source_name: "AllEvents",
          verification_status: "officially_listed",
          last_checked_at: nowIso,
          mode: String(node.eventAttendanceMode ?? "").toLowerCase().includes("online")
            ? "online"
            : "offline",
          organizer_name: firstOrg?.name ? decodeEntities(firstOrg.name).slice(0, 100) : null,
          join_mode: "direct",
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOpenCtEvents(
  cityFilter: string,
  cutoffMs: number,
  maxFutureMs: number
): Promise<WorkerLiveEvent[]> {
  try {
    const res = await fetch("https://openct.co/", {
      headers: { "User-Agent": WORKER_USER_AGENT, Accept: "text/html" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const nowIso = new Date().toISOString();
    const out: WorkerLiveEvent[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null && out.length < 16) {
      let parsed: unknown;
      try {
        parsed = JSON.parse((match[1] ?? "").trim());
      } catch {
        continue;
      }
      const blocks = Array.isArray(parsed) ? parsed : [parsed];
      for (const rawBlock of blocks) {
        if (!rawBlock || typeof rawBlock !== "object") continue;
        const block = rawBlock as Record<string, unknown>;
        const items =
          block["@type"] === "ItemList" && Array.isArray(block.itemListElement)
            ? block.itemListElement
                .map((li) => (li as Record<string, unknown>)?.item)
                .filter(Boolean)
            : /Event|Festival/i.test(String(block["@type"] ?? ""))
            ? [block]
            : [];
        for (const rawNode of items) {
          if (out.length >= 16 || !rawNode || typeof rawNode !== "object") continue;
          const node = rawNode as Record<string, unknown>;
          const title = decodeEntities(node.name).slice(0, 220);
          const offersRaw = node.offers;
          const offersArr = Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : [];
          const allSoldOut =
            offersArr.length > 0 &&
            offersArr.every((o) =>
              /SoldOut|Discontinued/i.test(String((o as Record<string, unknown>)?.availability ?? ""))
            );
          if (allSoldOut || isEventClosedOrCancelled(title, String(node.eventStatus ?? ""))) continue;
          const directUrl = cleanHttpsUrl(node.url);
          const startIso = normalizeWorkerDate(node.startDate, 13);
          if (!title || !directUrl || !startIso) continue;
          const endIso = normalizeWorkerDate(node.endDate ?? node.startDate, 16) ?? startIso;
          if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
          const loc = (node.location ?? {}) as Record<string, unknown>;
          const addr = (loc.address ?? {}) as Record<string, unknown>;
          const city = decodeEntities(addr.addressLocality || "Visakhapatnam") || "Visakhapatnam";
          if (
            cityFilter &&
            cityFilter !== "all" &&
            !city.toLowerCase().includes(cityFilter) &&
            !(cityFilter.includes("vizag") && city.toLowerCase().includes("visakhapatnam")) &&
            !(cityFilter.includes("bangalore") && city.toLowerCase().includes("bengaluru"))
          ) {
            continue;
          }
          const venue = decodeEntities(loc.name || addr.streetAddress || city).slice(0, 200) || city;
          out.push({
            $id: shortStableId("live_oct", directUrl),
            title,
            category: classifyCategory(title),
            city,
            venue,
            address: decodeEntities(addr.streetAddress || "") || null,
            lat: null,
            lng: null,
            start_date: startIso,
            end_date: endIso,
            source_url: directUrl,
            source_name: "openCT",
            verification_status: "officially_listed",
            last_checked_at: nowIso,
            mode: "offline",
            organizer_name: "openCT",
            join_mode: "direct",
          });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchCommunitieEvents(
  cityFilter: string,
  cutoffMs: number,
  maxFutureMs: number
): Promise<WorkerLiveEvent[]> {
  try {
    const res = await fetch("https://communitie.in/events", {
      headers: { "User-Agent": WORKER_USER_AGENT, Accept: "text/html" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const detailUrls: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null && detailUrls.length < 8) {
      let parsed: unknown;
      try {
        parsed = JSON.parse((match[1] ?? "").trim());
      } catch {
        continue;
      }
      if (
        parsed &&
        typeof parsed === "object" &&
        (parsed as Record<string, unknown>)["@type"] === "ItemList" &&
        Array.isArray((parsed as Record<string, unknown>).itemListElement)
      ) {
        for (const li of (parsed as Record<string, unknown>).itemListElement as Array<Record<string, unknown>>) {
          const safe = cleanHttpsUrl(li?.url);
          if (safe && safe.includes("communitie.in/events/") && !detailUrls.includes(safe)) {
            detailUrls.push(safe);
          }
          if (detailUrls.length >= 8) break;
        }
      }
    }
    const nowIso = new Date().toISOString();
    const settled = await Promise.all(
      detailUrls.map(async (eventUrl): Promise<WorkerLiveEvent | null> => {
        try {
          const dRes = await fetch(eventUrl, {
            headers: { "User-Agent": WORKER_USER_AGENT, Accept: "text/html" },
          });
          if (!dRes.ok) return null;
          const dHtml = await dRes.text();
          const rx = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
          let m: RegExpExecArray | null;
          while ((m = rx.exec(dHtml)) !== null) {
            let node: Record<string, unknown> | null = null;
            try {
              const p = JSON.parse((m[1] ?? "").trim());
              if (p && typeof p === "object") node = p as Record<string, unknown>;
            } catch {
              continue;
            }
            if (!node || node["@type"] !== "Event") continue;
            const title = decodeEntities(node.name).slice(0, 220);
            const offersRaw = node.offers;
            const offersArr = Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : [];
            const allSoldOut =
              offersArr.length > 0 &&
              offersArr.every((o) =>
                /SoldOut|Discontinued/i.test(String((o as Record<string, unknown>)?.availability ?? ""))
              );
            if (allSoldOut || isEventClosedOrCancelled(title, String(node.eventStatus ?? ""))) return null;
            const directUrl = cleanHttpsUrl(node.url) ?? eventUrl;
            const startIso = normalizeWorkerDate(node.startDate, 13);
            if (!title || !startIso) return null;
            const endIso = normalizeWorkerDate(node.endDate ?? node.startDate, 16) ?? startIso;
            if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) return null;
            const isOnline = String(node.eventAttendanceMode ?? "").toLowerCase().includes("online");
            const loc = (node.location ?? {}) as Record<string, unknown>;
            const addr = (loc.address ?? {}) as Record<string, unknown>;
            const city = isOnline
              ? "Online"
              : decodeEntities(addr.addressLocality || addr.addressRegion || "Hyderabad") || "Hyderabad";
            if (
              cityFilter &&
              cityFilter !== "all" &&
              !isOnline &&
              !city.toLowerCase().includes(cityFilter)
            ) {
              return null;
            }
            const org = (node.organizer ?? {}) as Record<string, unknown>;
            const orgName = decodeEntities(org.name || "Communitie");
            const venue = isOnline
              ? `${orgName} (Online)`
              : decodeEntities(loc.name || addr.streetAddress || city).slice(0, 200) || city;
            return {
              $id: shortStableId("live_cm", directUrl),
              title,
              category: classifyCategory(title),
              city,
              venue,
              address: decodeEntities(addr.streetAddress || "") || null,
              lat: null,
              lng: null,
              start_date: startIso,
              end_date: endIso,
              source_url: directUrl,
              source_name: "Communitie",
              verification_status: "officially_listed",
              last_checked_at: nowIso,
              mode: isOnline ? "online" : "offline",
              organizer_name: orgName || "Communitie",
              join_mode: "direct",
            };
          }
          return null;
        } catch {
          return null;
        }
      })
    );
    return settled.filter((item): item is WorkerLiveEvent => item !== null);
  } catch {
    return [];
  }
}

async function handleLiveEvents(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return applySecurityHeaders(new Response(null, { status: 204 }));
  }
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed", events: [] }, 405);
  }

  const clientIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  if (isRateLimited(`events:${clientIp}`)) {
    return jsonResponse({ error: "Too many requests", events: [] }, 429);
  }

  const url = new URL(request.url);
  const rawCity = (url.searchParams.get("city") ?? "").trim().toLowerCase();
  const qLat = Number.parseFloat(url.searchParams.get("lat") ?? "");
  const qLng = Number.parseFloat(url.searchParams.get("lng") ?? "");
  const cutoffMs = Date.now() - 2 * 60 * 60 * 1000;
  const maxFutureMs = Date.now() + 10 * 24 * 60 * 60 * 1000;

  const targetHubs: Array<{ city: string; slug: string; lat: number; lng: number }> = [];
  if (rawCity && rawCity !== "all") {
    const matched =
      CITY_SLUG_MAP[rawCity] ??
      Object.entries(CITY_SLUG_MAP).find(([k]) => rawCity.includes(k))?.[1];
    if (matched) {
      targetHubs.push({
        city: matched.city,
        slug: matched.slug,
        lat: Number.isFinite(qLat) ? qLat : matched.lat,
        lng: Number.isFinite(qLng) ? qLng : matched.lng,
      });
    } else {
      const slug = rawCity.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (slug) {
        targetHubs.push({
          city: rawCity.charAt(0).toUpperCase() + rawCity.slice(1),
          slug,
          lat: Number.isFinite(qLat) ? qLat : 17.385,
          lng: Number.isFinite(qLng) ? qLng : 78.4867,
        });
      }
    }
  } else {
    targetHubs.push(
      CITY_SLUG_MAP.hyderabad!,
      CITY_SLUG_MAP.bengaluru!,
      CITY_SLUG_MAP.mumbai!,
      CITY_SLUG_MAP.visakhapatnam!,
      CITY_SLUG_MAP.chennai!,
      CITY_SLUG_MAP.delhi!
    );
  }

  const tasks = [
    fetchOpenCtEvents(rawCity, cutoffMs, maxFutureMs),
    fetchCommunitieEvents(rawCity, cutoffMs, maxFutureMs),
    ...targetHubs.flatMap((hub) => [
      fetchAllEventsForCity(hub.slug, hub.city, cutoffMs, maxFutureMs),
      fetchLumaForCoords(hub.lat, hub.lng, hub.city, cutoffMs, maxFutureMs),
    ]),
  ];
  const settled = await Promise.all(tasks);
  const seen = new Set<string>();
  const merged: WorkerLiveEvent[] = [];
  for (const list of settled) {
    for (const evt of list) {
      const key = `${evt.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}::${evt.city.toLowerCase()}::${evt.start_date.slice(0, 10)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(evt);
    }
  }
  merged.sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());

  const response = new Response(
    JSON.stringify({
      events: merged.slice(0, 120),
      updatedAt: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=900",
      },
    }
  );
  return applySecurityHeaders(response);
}

export default {
  async fetch(request: Request, env: SpotinWorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (url.pathname === "/api/chat") {
        return handleChat(request, env);
      }
      if (url.pathname === "/api/events") {
        return handleLiveEvents(request);
      }
      return jsonResponse({ error: "Not found" }, 404);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (
      assetResponse.status === 404 &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const indexUrl = new URL("/index.html", url.origin);
      const indexRequest = new Request(indexUrl.toString(), {
        method: request.method,
        headers: request.headers,
      });
      const indexResponse = await env.ASSETS.fetch(indexRequest);
      if (indexResponse.ok) {
        const headers = new Headers(indexResponse.headers);
        if (!headers.has("Content-Type")) {
          headers.set("Content-Type", "text/html; charset=utf-8");
        }
        return applySecurityHeaders(
          new Response(indexResponse.body, {
            status: 200,
            headers,
          })
        );
      }
    }

    return applySecurityHeaders(assetResponse);
  },
};
