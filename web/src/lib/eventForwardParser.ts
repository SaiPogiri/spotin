import { ALL_INDIA_CITIES } from "./geo";
import type { DiscoveryCategory, EventMode } from "../types/spotin";

export interface ParsedWhatsAppEvent {
  title?: string;
  city?: string;
  venue?: string;
  startDateInput?: string;
  isFree?: boolean;
  entryFee?: string;
  maxGuests?: string;
  category?: DiscoveryCategory;
  mode?: EventMode;
  sourceUrl?: string;
  whatToBring?: string;
  matchedFields: string[];
}

export interface QuickPlanPreset {
  id: string;
  label: string;
  title: string;
  category: DiscoveryCategory;
  maxGuests: string;
  whatToBring: string;
  isFree: boolean;
}

export const QUICK_PLAN_PRESETS: ReadonlyArray<QuickPlanPreset> = [
  {
    id: "turf",
    label: "Need Turf Players",
    title: "Evening Box Cricket — Need Players",
    category: "Sports Activities",
    maxGuests: "10",
    whatToBring: "Sports shoes, water bottle, split turf fee on UPI.",
    isFree: false,
  },
  {
    id: "watch_party",
    label: "Tonight Watch Party",
    title: "Late-Night Match / Movie Screening",
    category: "Movie Night",
    maxGuests: "8",
    whatToBring: "Snacks & drinks — chill hangout.",
    isFree: true,
  },
  {
    id: "chai_ride",
    label: "Chai & Ride",
    title: "Sunset Chai & Evening Ride",
    category: "Community Meetups",
    maxGuests: "6",
    whatToBring: "Helmet, valid license, and good vibes.",
    isFree: true,
  },
  {
    id: "biryani",
    label: "Dinner / Biryani",
    title: "Who's Down for Biryani Tonight?",
    category: "Potluck / Dinner",
    maxGuests: "6",
    whatToBring: "Split bill equally via UPI after dinner.",
    isFree: true,
  },
];

const CITY_ALIASES: Record<string, string> = {
  vizag: "Visakhapatnam",
  vzg: "Visakhapatnam",
  hyd: "Hyderabad",
  secbad: "Secunderabad",
  blr: "Bengaluru",
  bangalore: "Bengaluru",
  bom: "Mumbai",
  bombay: "Mumbai",
  del: "Delhi NCR",
  delhi: "Delhi NCR",
  gurgaon: "Delhi NCR",
  gurugram: "Delhi NCR",
  noida: "Delhi NCR",
  madras: "Chennai",
  calcutta: "Kolkata",
  trivandrum: "Thiruvananthapuram",
  cochin: "Kochi",
  vijaywada: "Vijayawada",
  bza: "Vijayawada",
  panjim: "Goa (Panaji)",
  goa: "Goa (Panaji)",
};

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function detectCategory(text: string): DiscoveryCategory | undefined {
  const lower = text.toLowerCase();
  if (/cricket|football|badminton|turf|run\b|5k|10k|marathon|cycling|trek|sports/.test(lower)) {
    return "Sports Activities";
  }
  if (/anime|manga|cosplay|otaku|naruto|one piece|jjk/.test(lower)) {
    return "Anime & Manga";
  }
  if (/stand[\s-]?up|comedy|open mic|improv/.test(lower)) {
    return "Stand-up Comedy";
  }
  if (/concert|live music|jam\b|gig|dj\b|band|acoustic/.test(lower)) {
    return "Music & Concerts";
  }
  if (/hackathon|tech|coding|ai\b|startup|developer|devfest|meetup/.test(lower)) {
    return "Tech & Hackathons";
  }
  if (/food|biryani|potluck|dinner|brunch|chai|cafe|tasting/.test(lower)) {
    return "Food Festivals";
  }
  if (/movie|screening|fdfs|cinema|film|watch party/.test(lower)) {
    return "Movies & Screenings";
  }
  if (/valorant|bgmi|fifa|gaming|esports|board game|chess/.test(lower)) {
    return "Gaming & Esports";
  }
  if (/workshop|photo|painting|pottery|sketch|art\b/.test(lower)) {
    return "Photography & Workshops";
  }
  return undefined;
}

function detectCity(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const city of ALL_INDIA_CITIES) {
    const clean = city.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
    if (clean.length >= 3 && new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower)) {
      return city;
    }
  }
  for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
    if (new RegExp(`\\b${alias}\\b`, "i").test(lower)) {
      return canonical;
    }
  }
  return undefined;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function detectDateTimeLocal(text: string): string | undefined {
  const lower = text.toLowerCase();
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  let day = now.getDate();
  let dateMatched = false;

  if (/\btomorrow\b|\btmrw\b/.test(lower)) {
    const t = new Date(now.getTime() + 86400000);
    year = t.getFullYear();
    month = t.getMonth();
    day = t.getDate();
    dateMatched = true;
  } else if (/\btoday\b|\btonight\b/.test(lower)) {
    dateMatched = true;
  } else {
    const monthRegex = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;
    const m = lower.match(monthRegex);
    if (m) {
      const parsedDay = Number(m[1] || m[4]);
      const monthName = (m[2] || m[3] || "").toLowerCase();
      const mappedMonth = MONTH_MAP[monthName];
      if (parsedDay >= 1 && parsedDay <= 31 && mappedMonth !== undefined) {
        day = parsedDay;
        month = mappedMonth;
        if (month < now.getMonth() - 1) year += 1;
        dateMatched = true;
      }
    } else {
      const slash = lower.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
      if (slash) {
        const d = Number(slash[1]);
        const mo = Number(slash[2]) - 1;
        const yrRaw = slash[3] ? Number(slash[3]) : year;
        const yr = yrRaw < 100 ? 2000 + yrRaw : yrRaw;
        if (d >= 1 && d <= 31 && mo >= 0 && mo <= 11) {
          day = d;
          month = mo;
          year = yr;
          dateMatched = true;
        }
      }
    }
  }

  let hours = 19;
  let minutes = 0;
  let timeMatched = false;
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (timeMatch) {
    let h = Number(timeMatch[1]);
    const mins = Number(timeMatch[2] || 0);
    const mer = timeMatch[3];
    if (h >= 1 && h <= 12 && mins >= 0 && mins <= 59) {
      if (mer === "pm" && h < 12) h += 12;
      if (mer === "am" && h === 12) h = 0;
      hours = h;
      minutes = mins;
      timeMatched = true;
    }
  }

  if (!dateMatched && !timeMatched) return undefined;
  return `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(hours)}:${pad2(minutes)}`;
}

export function parseWhatsAppEventText(raw: string): ParsedWhatsAppEvent {
  const result: ParsedWhatsAppEvent = { matchedFields: [] };
  const cleaned = raw.replace(/\r/g, "").trim();
  if (!cleaned) return result;

  // URL
  const urlMatch = cleaned.match(/https?:\/\/[^\s)>"']+/i);
  if (urlMatch) {
    result.sourceUrl = urlMatch[0].replace(/[.,;]+$/, "");
    result.matchedFields.push("Link");
  }

  // Lines for title & venue extraction
  const lines = cleaned
    .split("\n")
    .map((l) => l.replace(/^\s*(?:fwd|forwarded)[:\s-]*/i, "").replace(/[*_~`]+/g, "").trim())
    .filter((l) => l.length > 0);

  for (const line of lines) {
    const venueLabel = line.match(/(?:venue|location|where|place|address)\s*[:\-–]\s*(.+)/i);
    const venueGroup = venueLabel?.[1]?.trim();
    if (venueGroup && venueGroup.length >= 3) {
      result.venue = venueGroup.slice(0, 120);
      result.matchedFields.push("Venue");
      break;
    }
  }
  if (!result.venue) {
    const atMatch = cleaned.match(/(?:^|\s)(?:@|at)\s+([A-Z][A-Za-z0-9 '&.,-]{2,55})/);
    const atGroup = atMatch?.[1];
    if (atGroup) {
      const candidate = atGroup.replace(/\s+(?:on|at|from|by|this|tomorrow|today|tonight|\d{1,2}(?::\d{2})?\s*(?:am|pm)).*$/i, "").trim();
      if (candidate.length >= 3 && !/^\d/.test(candidate)) {
        result.venue = candidate;
        result.matchedFields.push("Venue");
      }
    }
  }

  // Title: first clean descriptive line without label prefix or URL
  for (const line of lines) {
    if (/^https?:\/\//i.test(line)) continue;
    if (/^(?:date|time|when|venue|location|where|fee|entry|price|cost|link|register|rsvp|contact|call|whatsapp|note)\s*[:\-–]/i.test(line)) {
      continue;
    }
    const stripped = line
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .replace(/[^\p{L}\p{N}\s'&():,!./-]+$/u, "")
      .trim();
    if (stripped.length >= 4) {
      result.title = stripped.slice(0, 120);
      result.matchedFields.push("Title");
      break;
    }
  }

  // City
  const city = detectCity(cleaned);
  if (city) {
    result.city = city;
    result.matchedFields.push("City");
  }

  // Date & Time
  const dt = detectDateTimeLocal(cleaned);
  if (dt) {
    result.startDateInput = dt;
    result.matchedFields.push("Date/Time");
  }

  // Fee
  if (/\bfree(?:\s+entry|\s+for\s+all|\s+event)?\b|\bno\s+(?:entry\s+)?fee\b|\b₹\s*0\b/i.test(cleaned)) {
    result.isFree = true;
    result.entryFee = "0";
    result.matchedFields.push("Free Entry");
  } else {
    const feeMatch = cleaned.match(/(?:₹|rs\.?|inr)\s*(\d{1,6})/i) ||
      cleaned.match(/(?:fee|entry|price|cost|pass|ticket|per\s+head)\s*[:\-–]?\s*(\d{1,6})/i);
    if (feeMatch) {
      result.isFree = false;
      result.entryFee = feeMatch[1];
      result.matchedFields.push("Fee");
    }
  }

  // Max Guests / Slots ("need 4 players", "max 12", "only 8 spots")
  const slotMatch = cleaned.match(
    /(?:need|max|limit|cap|only|spots?|slots?|players?|seats?)\s*[:\-–]?\s*(\d{1,4})/i
  ) || cleaned.match(/(\d{1,3})\s*(?:players?|spots?|slots?|seats?|people|members)\b/i);
  if (slotMatch) {
    const count = Number(slotMatch[1]);
    if (count >= 2 && count <= 1000) {
      result.maxGuests = String(count);
      result.matchedFields.push("Slots");
    }
  }

  // Category & Mode
  const cat = detectCategory(cleaned);
  if (cat) {
    result.category = cat;
    result.matchedFields.push("Category");
  }
  if (/\b(?:online|zoom|google\s+meet|discord|virtual|livestream|live\s+stream)\b/i.test(cleaned)) {
    result.mode = "online";
    result.matchedFields.push("Online");
  }

  // What to bring
  const bringLine = lines.find((l) => /bring|carry|wear|note\s*[:\-]/i.test(l));
  if (bringLine) {
    result.whatToBring = bringLine.replace(/^(?:bring|note)\s*[:\-–]\s*/i, "").trim().slice(0, 180);
  }

  return result;
}
