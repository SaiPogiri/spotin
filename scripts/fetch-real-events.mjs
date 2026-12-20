import crypto from "node:crypto";

/**
 * Fetches real, upcoming, keyless public events across India (and online) from:
 *   1. Techsnap Open Events JSON Feed (CC BY 4.0) — https://techsnap.in/events/feed.json
 *   2. Techsnap Open Hackathons JSON Feed (CC BY 4.0) — https://techsnap.in/hackathons/feed.json
 *   3. Luma Public Discover API — https://api.lu.ma/discover/get-paginated-events (geo-filtered by Indian hubs)
 *   4. AllEvents.in Schema.org JSON-LD — concerts, festivals, comedy, exhibitions, lifestyle shows
 *   5. openCT Schema.org JSON-LD (Allow: / in robots.txt) — local meetups in Vizag, Hyderabad, Vijayawada, Guntur
 *   6. Communitie Schema.org JSON-LD (Allow: / in robots.txt) — local hobby clubs & experiences
 *
 * Zero API keys required. Every returned event carries a direct, verified HTTPS `source_url`
 * pointing to the actual registration / event listing page so organizers receive full credit.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Spotin/1.0";

const TECHSNAP_EVENTS_URL = "https://techsnap.in/events/feed.json";
const TECHSNAP_HACKATHONS_URL = "https://techsnap.in/hackathons/feed.json";

const INDIA_HUBS = [
  { city: "Hyderabad", slug: "hyderabad", lat: 17.385, lng: 78.4867 },
  { city: "Bengaluru", slug: "bengaluru", lat: 12.9716, lng: 77.5946 },
  { city: "Mumbai", slug: "mumbai", lat: 19.076, lng: 72.8777 },
  { city: "Delhi NCR", slug: "delhi", lat: 28.6139, lng: 77.209 },
  { city: "Chennai", slug: "chennai", lat: 13.0827, lng: 80.2707 },
  { city: "Pune", slug: "pune", lat: 18.5204, lng: 73.8567 },
  { city: "Visakhapatnam", slug: "visakhapatnam", lat: 17.6868, lng: 83.2185 },
  { city: "Kolkata", slug: "kolkata", lat: 22.5726, lng: 88.3639 },
  { city: "Ahmedabad", slug: "ahmedabad", lat: 23.0225, lng: 72.5714 },
  { city: "Kochi", slug: "kochi", lat: 9.9312, lng: 76.2673 },
  { city: "Jaipur", slug: "jaipur", lat: 26.9124, lng: 75.7873 },
  { city: "Vijayawada", slug: "vijayawada", lat: 16.5062, lng: 80.648 },
];

const CITY_CANONICAL_MAP = new Map([
  ["bangalore", "Bengaluru"],
  ["bengaluru", "Bengaluru"],
  ["hyderabad", "Hyderabad"],
  ["secunderabad", "Hyderabad"],
  ["rai durg", "Hyderabad"],
  ["madhapur", "Hyderabad"],
  ["gachibowli", "Hyderabad"],
  ["mumbai", "Mumbai"],
  ["navi mumbai", "Mumbai"],
  ["thane", "Mumbai"],
  ["delhi", "Delhi NCR"],
  ["new delhi", "Delhi NCR"],
  ["delhi ncr", "Delhi NCR"],
  ["gurgaon", "Delhi NCR"],
  ["gurugram", "Delhi NCR"],
  ["noida", "Delhi NCR"],
  ["faridabad", "Delhi NCR"],
  ["ghaziabad", "Delhi NCR"],
  ["chennai", "Chennai"],
  ["pune", "Pune"],
  ["kolkata", "Kolkata"],
  ["calcutta", "Kolkata"],
  ["visakhapatnam", "Visakhapatnam"],
  ["vizag", "Visakhapatnam"],
  ["vijayawada", "Vijayawada"],
  ["ahmedabad", "Ahmedabad"],
  ["kochi", "Kochi"],
  ["cochin", "Kochi"],
  ["jaipur", "Jaipur"],
  ["chandigarh", "Chandigarh"],
  ["coimbatore", "Coimbatore"],
  ["bhopal", "Bhopal"],
  ["indore", "Indore"],
  ["nagpur", "Nagpur"],
  ["lucknow", "Lucknow"],
  ["surat", "Surat"],
  ["mysore", "Mysuru"],
  ["mysuru", "Mysuru"],
  ["trivandrum", "Thiruvananthapuram"],
  ["thiruvananthapuram", "Thiruvananthapuram"],
]);

function decodeHtmlEntities(input) {
  return String(input ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : "";
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCityName(rawCity, fallback = "Online") {
  const cleaned = decodeHtmlEntities(rawCity ?? "").trim();
  if (!cleaned || cleaned.toLowerCase() === "null" || cleaned.toLowerCase() === "unknown") {
    return fallback;
  }
  const key = cleaned.toLowerCase();
  if (CITY_CANONICAL_MAP.has(key)) return CITY_CANONICAL_MAP.get(key);
  for (const [alias, canonical] of CITY_CANONICAL_MAP.entries()) {
    if (key.includes(alias)) return canonical;
  }
  return cleaned.slice(0, 64);
}

function sanitizeEventUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let candidate = rawUrl.trim();
  if (!candidate) return null;
  if (candidate.startsWith("http://")) candidate = "https://" + candidate.slice(7);
  if (!candidate.startsWith("https://")) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"]) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function inferCategory(title, rawType = "", topics = []) {
  const haystack = `${title} ${rawType} ${(Array.isArray(topics) ? topics.join(" ") : "")}`.toLowerCase();
  if (/\b(anime|manga|cosplay|otaku|comic\s*con|japan)\b/.test(haystack)) return "Anime & Manga";
  if (/\b(hackathon|hack\b|coding|developer|devfest|ai\b|llm|cloud|python|react|web3|blockchain|startup|tech|data|cyber|devops|foss|open\s*source)\b/.test(haystack)) {
    return "Tech & Hackathons";
  }
  if (/\b(esports|gaming|valorant|bgmi|lan\b|fifa|chess)\b/.test(haystack)) return "Gaming & Esports";
  if (/\b(stand[- ]?up|comedy|open\s*mic|improv)\b/.test(haystack)) return "Stand-up Comedy";
  if (/\b(concert|music|dj\b|live\s*band|acoustic|jazz|rock|edm|sufi|new\s*year|party|ny[e']?20\d\d|singer|festival)\b/.test(haystack)) {
    return "Music & Concerts";
  }
  if (/\b(food|coffee|culinary|wine|beer|brunch|bake|taste|dining)\b/.test(haystack)) return "Food Festivals";
  if (/\b(movie|film|cinema|screening|short\s*film|premiere)\b/.test(haystack)) return "Movies & Screenings";
  if (/\b(exhibition|expo|haat|gallery|art\b|fashion|design|craft|book\s*fair|book\s*launch)\b/.test(haystack)) {
    return "Exhibitions";
  }
  if (/\b(theatre|theater|drama|play|storytelling|poetry)\b/.test(haystack)) return "Theatre & Arts";
  if (/\b(run\b|marathon|5k|10k|cycling|cricket|football|badminton|tennis|fitness|yoga|mobility|sports|trek|hike)\b/.test(haystack)) {
    return "Sports Activities";
  }
  if (/\b(photo|photography|workshop|bootcamp|masterclass|seminar|summit)\b/.test(haystack)) {
    return "Photography & Workshops";
  }
  if (/\b(college|campus|university|fest\b)\b/.test(haystack)) return "College Festivals";
  if (/\b(kids|family|children|parent)\b/.test(haystack)) return "Family & Kids";
  if (/\b(bike|auto|car\b|rally|motorsport)\b/.test(haystack)) return "Lifestyle & Auto Meets";
  return "Community Meetups";
}

function buildIsoDateTime(dateStr, timeIstStr, fallbackHourUtc = 12) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const ms = new Date(trimmed).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const d = trimmed.slice(0, 10);
    if (timeIstStr && /^\d{1,2}:\d{2}/.test(timeIstStr.trim())) {
      const [hh, mm] = timeIstStr.trim().split(":");
      const iso = `${d}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`;
      const ms = new Date(iso).getTime();
      if (Number.isFinite(ms)) return new Date(ms).toISOString();
    }
    const iso = `${d}T${String(fallbackHourUtc).padStart(2, "0")}:00:00.000Z`;
    const ms = new Date(iso).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  const ms = new Date(trimmed).getTime();
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function isBookingClosedOrCancelled(title, statusHint = "", availabilityHint = "") {
  const s = `${statusHint} ${availabilityHint}`.toLowerCase();
  if (/(closed|ended|expired|cancelled|canceled|soldout|sold_out|discontinued|past)/.test(s)) {
    return true;
  }
  return /\b(sold\s*out|booking(?:s)?\s*closed|registration(?:s)?\s*closed|entries\s*closed|cancelled|canceled|event\s*ended)\b/i.test(
    String(title ?? "")
  );
}

function isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs) {
  const startMs = new Date(startIso).getTime();
  const endMs = endIso ? new Date(endIso).getTime() : startMs;
  if (!Number.isFinite(startMs)) return false;
  const effectiveEndMs = Number.isFinite(endMs) ? Math.max(startMs, endMs) : startMs;
  if (effectiveEndMs < cutoffMs) return false;
  if (startMs > maxFutureMs) return false;
  return true;
}

function createEventRowId(prefix, key) {
  return crypto.createHash("sha256").update(`${prefix}:${key}`).digest("hex").slice(0, 32);
}

function normalizeDedupKey(title, city, dateIso) {
  const t = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 80);
  const c = city.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const d = String(dateIso ?? "").slice(0, 10);
  return `${t}::${c}::${d}`;
}

async function fetchJsonWithTimeout(url, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTechsnapEvents(cutoffMs, maxFutureMs, maxPerFeed = 50) {
  const results = [];
  const feeds = [
    { url: TECHSNAP_EVENTS_URL, kind: "event" },
    { url: TECHSNAP_HACKATHONS_URL, kind: "hackathon" },
  ];

  for (const feed of feeds) {
    try {
      const payload = await fetchJsonWithTimeout(feed.url, 12_000);
      const items = Array.isArray(payload?.items) ? payload.items : [];
      let added = 0;
      for (const raw of items) {
        if (added >= maxPerFeed) break;
        const title = decodeHtmlEntities(raw?.title ?? "").slice(0, 220);
        if (!title) continue;
        if (isBookingClosedOrCancelled(title, raw?.registration_status)) continue;
        const startIso = buildIsoDateTime(raw?.start_date, raw?.start_time_ist, 9);
        if (!startIso) continue;
        const endIso =
          buildIsoDateTime(raw?.end_date || raw?.start_date, raw?.end_time_ist, 13) ||
          startIso;
        if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
        const directUrl =
          sanitizeEventUrl(raw?.register_url) ||
          sanitizeEventUrl(raw?.apply_url) ||
          sanitizeEventUrl(raw?.url);
        if (!directUrl) continue;

        const isOnline = String(raw?.mode ?? "").toLowerCase() === "online";
        const city = normalizeCityName(raw?.city, isOnline ? "Online" : "India");
        const venue =
          decodeHtmlEntities(raw?.venue || raw?.organiser || (isOnline ? "Online Event" : city)).slice(
            0,
            240
          ) || city;
        const category =
          feed.kind === "hackathon"
            ? "Tech & Hackathons"
            : inferCategory(title, raw?.type, raw?.topics);

        results.push({
          rowId: createEventRowId("techsnap", directUrl),
          data: {
            title,
            category,
            city,
            venue,
            start_date: startIso,
            end_date: endIso,
            source_url: directUrl,
            verification_status: "source_verified",
            last_checked_at: new Date().toISOString(),
            join_mode: "direct",
          },
          _source: "Techsnap",
        });
        added += 1;
      }
      console.log(`[events] Techsnap (${feed.kind}): ${added} upcoming events kept (next 10d).`);
    } catch (err) {
      console.warn(`[events] Techsnap (${feed.kind}) failed:`, err?.message ?? err);
    }
  }
  return results;
}

async function fetchLumaEvents(hubs, cutoffMs, maxFutureMs, maxPerCity = 8) {
  const results = [];
  for (const hub of hubs) {
    try {
      const url = `https://api.lu.ma/discover/get-paginated-events?latitude=${hub.lat}&longitude=${hub.lng}&pagination_limit=${maxPerCity}`;
      const payload = await fetchJsonWithTimeout(url, 10_000);
      const entries = Array.isArray(payload?.entries) ? payload.entries : [];
      let added = 0;
      for (const entry of entries) {
        const evt = entry?.event;
        if (!evt) continue;
        const title = decodeHtmlEntities(evt.name ?? "").slice(0, 220);
        if (!title) continue;
        if (entry?.ticket_info?.is_sold_out === true) continue;
        if (isBookingClosedOrCancelled(title, evt.visibility)) continue;
        const startIso = buildIsoDateTime(evt.start_at, null, 12);
        if (!startIso) continue;
        const endIso = buildIsoDateTime(evt.end_at, null, 14) || startIso;
        if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
        const slug = String(evt.url ?? "").trim();
        const directUrl = slug
          ? slug.startsWith("https://")
            ? sanitizeEventUrl(slug)
            : sanitizeEventUrl(`https://lu.ma/${slug}`)
          : null;
        if (!directUrl) continue;

        const geo = evt.geo_address_info || {};
        const isOnline = String(evt.location_type ?? "").toLowerCase() === "online";
        const city = normalizeCityName(geo.city || hub.city, isOnline ? "Online" : hub.city);
        const venue =
          decodeHtmlEntities(
            geo.address || geo.sublocality || geo.short_address || (isOnline ? "Online via Luma" : city)
          ).slice(0, 240) || city;

        results.push({
          rowId: createEventRowId("luma", directUrl),
          data: {
            title,
            category: inferCategory(title, "", []),
            city,
            venue,
            start_date: startIso,
            end_date: endIso,
            source_url: directUrl,
            verification_status: "source_verified",
            last_checked_at: new Date().toISOString(),
            join_mode: "direct",
          },
          _source: "Luma",
        });
        added += 1;
      }
      if (added > 0) {
        console.log(`[events] Luma (${hub.city}): ${added} events kept.`);
      }
    } catch (err) {
      console.warn(`[events] Luma (${hub.city}) failed:`, err?.message ?? err);
    }
  }
  return results;
}

async function fetchAllEventsJsonLd(hubs, cutoffMs, maxFutureMs, maxPerCity = 10) {
  const results = [];
  const ldJsonRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  for (const hub of hubs) {
    try {
      const url = `https://www.allevents.in/${encodeURIComponent(hub.slug)}/all`;
      const html = await fetchTextWithTimeout(url, 12_000);
      let added = 0;
      let match;
      ldJsonRegex.lastIndex = 0;
      while ((match = ldJsonRegex.exec(html)) !== null && added < maxPerCity) {
        const rawBlock = (match[1] ?? "").trim();
        if (!rawBlock) continue;
        let parsed;
        try {
          parsed = JSON.parse(rawBlock);
        } catch {
          continue;
        }
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (added >= maxPerCity) break;
          if (!node || typeof node !== "object") continue;
          const typeStr = String(node["@type"] ?? "");
          if (!/Event|Festival/i.test(typeStr)) continue;
          const title = decodeHtmlEntities(node.name ?? "").slice(0, 220);
          if (!title) continue;
          const offersArr = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
          const hasOnlySoldOut =
            offersArr.length > 0 &&
            offersArr.every((o) => /SoldOut|Discontinued/i.test(String(o?.availability ?? "")));
          if (hasOnlySoldOut) continue;
          if (isBookingClosedOrCancelled(title, node.eventStatus)) continue;
          const directUrl = sanitizeEventUrl(node.url);
          if (!directUrl) continue;
          const startIso = buildIsoDateTime(node.startDate, null, 13);
          if (!startIso) continue;
          const endIso = buildIsoDateTime(node.endDate || node.startDate, null, 16) || startIso;
          if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
          const loc = node.location && typeof node.location === "object" ? node.location : {};
          const addr = loc.address && typeof loc.address === "object" ? loc.address : {};
          const city = normalizeCityName(addr.addressLocality || hub.city, hub.city);
          const venue =
            decodeHtmlEntities(loc.name || addr.streetAddress || city).slice(0, 240) || city;

          results.push({
            rowId: createEventRowId("allevents", directUrl),
            data: {
              title,
              category: inferCategory(title, typeStr, []),
              city,
              venue,
              start_date: startIso,
              end_date: endIso,
              source_url: directUrl,
              verification_status: "officially_listed",
              last_checked_at: new Date().toISOString(),
              join_mode: "direct",
            },
            _source: "AllEvents",
          });
          added += 1;
        }
      }
      if (added > 0) {
        console.log(`[events] AllEvents (${hub.city}): ${added} events kept.`);
      }
    } catch (err) {
      console.warn(`[events] AllEvents (${hub.city}) failed:`, err?.message ?? err);
    }
  }
  return results;
}

async function fetchOpenCtJsonLd(cutoffMs, maxFutureMs, maxEvents = 16) {
  const results = [];
  const ldJsonRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  try {
    const html = await fetchTextWithTimeout("https://openct.co/", 10_000);
    let match;
    ldJsonRegex.lastIndex = 0;
    while ((match = ldJsonRegex.exec(html)) !== null && results.length < maxEvents) {
      let parsed;
      try {
        parsed = JSON.parse((match[1] ?? "").trim());
      } catch {
        continue;
      }
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const block of list) {
        if (!block || typeof block !== "object") continue;
        const rawItems =
          block["@type"] === "ItemList" && Array.isArray(block.itemListElement)
            ? block.itemListElement.map((li) => li?.item).filter(Boolean)
            : /Event|Festival/i.test(String(block["@type"] ?? ""))
            ? [block]
            : [];
        for (const node of rawItems) {
          if (results.length >= maxEvents) break;
          const title = decodeHtmlEntities(node?.name ?? "").slice(0, 220);
          if (!title) continue;
          const offersArr = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
          const allSoldOut =
            offersArr.length > 0 &&
            offersArr.every((o) => /SoldOut|Discontinued/i.test(String(o?.availability ?? "")));
          if (allSoldOut || isBookingClosedOrCancelled(title, node.eventStatus)) continue;
          const directUrl = sanitizeEventUrl(node.url);
          if (!directUrl) continue;
          const startIso = buildIsoDateTime(node.startDate, null, 13);
          if (!startIso) continue;
          const endIso = buildIsoDateTime(node.endDate || node.startDate, null, 16) || startIso;
          if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) continue;
          const loc = node.location && typeof node.location === "object" ? node.location : {};
          const addr = loc.address && typeof loc.address === "object" ? loc.address : {};
          const city = normalizeCityName(addr.addressLocality || "Visakhapatnam", "Visakhapatnam");
          const venue =
            decodeHtmlEntities(loc.name || addr.streetAddress || city).slice(0, 240) || city;

          results.push({
            rowId: createEventRowId("openct", directUrl),
            data: {
              title,
              category: inferCategory(title, "", []),
              city,
              venue,
              start_date: startIso,
              end_date: endIso,
              source_url: directUrl,
              verification_status: "officially_listed",
              last_checked_at: new Date().toISOString(),
              join_mode: "direct",
            },
            _source: "openCT",
          });
        }
      }
    }
    if (results.length > 0) {
      console.log(`[events] openCT: ${results.length} upcoming local events kept.`);
    }
  } catch (err) {
    console.warn("[events] openCT failed:", err?.message ?? err);
  }
  return results;
}

async function fetchCommunitieJsonLd(cutoffMs, maxFutureMs, maxDetailChecks = 12) {
  const results = [];
  const ldJsonRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  try {
    const indexHtml = await fetchTextWithTimeout("https://communitie.in/events", 10_000);
    const detailUrls = [];
    let match;
    ldJsonRegex.lastIndex = 0;
    while ((match = ldJsonRegex.exec(indexHtml)) !== null) {
      let parsed;
      try {
        parsed = JSON.parse((match[1] ?? "").trim());
      } catch {
        continue;
      }
      if (parsed?.["@type"] === "ItemList" && Array.isArray(parsed.itemListElement)) {
        for (const li of parsed.itemListElement) {
          const safe = sanitizeEventUrl(li?.url);
          if (safe && safe.includes("communitie.in/events/") && !detailUrls.includes(safe)) {
            detailUrls.push(safe);
          }
          if (detailUrls.length >= maxDetailChecks) break;
        }
      }
      if (detailUrls.length >= maxDetailChecks) break;
    }

    const detailTasks = detailUrls.map(async (eventUrl) => {
      try {
        const html = await fetchTextWithTimeout(eventUrl, 8_000);
        const rx = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
        let m;
        while ((m = rx.exec(html)) !== null) {
          let node;
          try {
            node = JSON.parse((m[1] ?? "").trim());
          } catch {
            continue;
          }
          if (!node || typeof node !== "object" || node["@type"] !== "Event") continue;
          const title = decodeHtmlEntities(node.name ?? "").slice(0, 220);
          if (!title) return null;
          const offersArr = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
          const allSoldOut =
            offersArr.length > 0 &&
            offersArr.every((o) => /SoldOut|Discontinued/i.test(String(o?.availability ?? "")));
          if (allSoldOut || isBookingClosedOrCancelled(title, node.eventStatus)) return null;
          const directUrl = sanitizeEventUrl(node.url) || eventUrl;
          const startIso = buildIsoDateTime(node.startDate, null, 13);
          if (!startIso) return null;
          const endIso = buildIsoDateTime(node.endDate || node.startDate, null, 16) || startIso;
          if (!isWithinEventWindow(startIso, endIso, cutoffMs, maxFutureMs)) return null;
          const isOnline = String(node.eventAttendanceMode ?? "").toLowerCase().includes("online");
          const loc = node.location && typeof node.location === "object" ? node.location : {};
          const addr = loc.address && typeof loc.address === "object" ? loc.address : {};
          const city = isOnline
            ? "Online"
            : normalizeCityName(addr.addressLocality || addr.addressRegion || "Hyderabad", "Hyderabad");
          const venue = isOnline
            ? decodeHtmlEntities(node.organizer?.name ? `${node.organizer.name} (Online)` : "Online via Communitie")
            : decodeHtmlEntities(loc.name || addr.streetAddress || city).slice(0, 240) || city;

          return {
            rowId: createEventRowId("communitie", directUrl),
            data: {
              title,
              category: inferCategory(title, "", []),
              city,
              venue,
              start_date: startIso,
              end_date: endIso,
              source_url: directUrl,
              verification_status: "officially_listed",
              last_checked_at: new Date().toISOString(),
              join_mode: "direct",
            },
            _source: "Communitie",
          };
        }
      } catch {
        return null;
      }
      return null;
    });

    const settled = await Promise.all(detailTasks);
    for (const item of settled) {
      if (item) results.push(item);
    }
    if (results.length > 0) {
      console.log(`[events] Communitie: ${results.length} upcoming local events kept.`);
    }
  } catch (err) {
    console.warn("[events] Communitie failed:", err?.message ?? err);
  }
  return results;
}

/**
 * Aggregates and deduplicates real upcoming events across India from Techsnap, Luma, AllEvents.in,
 * openCT, and Communitie. Strictly keeps events within [now - 2h, now + 10 days] and drops
 * completed / cancelled / booking-closed rows. Every event links straight back to its organizer.
 */
export async function fetchRealIndiaEvents(options = {}) {
  const maxEvents = Number.isFinite(options.maxEvents) ? options.maxEvents : 165;
  const windowDays = Number.isFinite(options.windowDays) ? options.windowDays : 10;
  const cutoffMs = Date.now() - 2 * 60 * 60 * 1000;
  const maxFutureMs = Date.now() + windowDays * 24 * 60 * 60 * 1000;
  const hubs = Array.isArray(options.hubs) && options.hubs.length > 0 ? options.hubs : INDIA_HUBS;

  const [techsnap, luma, allEvents, openCt, communitie] = await Promise.all([
    fetchTechsnapEvents(cutoffMs, maxFutureMs, 45),
    fetchLumaEvents(hubs, cutoffMs, maxFutureMs, 6),
    fetchAllEventsJsonLd(hubs, cutoffMs, maxFutureMs, 8),
    fetchOpenCtJsonLd(cutoffMs, maxFutureMs, 16),
    fetchCommunitieJsonLd(cutoffMs, maxFutureMs, 12),
  ]);

  const seen = new Set();
  const deduped = [];
  // Interleave local community sources first alongside AllEvents, Luma & Techsnap
  // so regional cities (Vizag, Hyderabad, Vijayawada, Guntur, etc.) get rich variety!
  const pools = [openCt, communitie, allEvents, luma, techsnap];
  const maxLen = Math.max(...pools.map((p) => p.length));
  for (let i = 0; i < maxLen && deduped.length < maxEvents; i += 1) {
    for (const pool of pools) {
      const candidate = pool[i];
      if (!candidate || deduped.length >= maxEvents) continue;
      const key = normalizeDedupKey(
        candidate.data.title,
        candidate.data.city,
        candidate.data.start_date
      );
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push({
        rowId: candidate.rowId,
        data: candidate.data,
      });
    }
  }

  console.log(
    `[events] Real India events ready: ${deduped.length} unique (openCT: ${openCt.length}, Communitie: ${communitie.length}, AllEvents: ${allEvents.length}, Luma: ${luma.length}, Techsnap: ${techsnap.length}).`
  );
  return {
    events: deduped,
    counts: {
      total: deduped.length,
      openCt: openCt.length,
      communitie: communitie.length,
      allEvents: allEvents.length,
      luma: luma.length,
      techsnap: techsnap.length,
    },
  };
}
