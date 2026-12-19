import type { IndiaEventCategory, LocalEventRow } from "../types/spotin";

export const INDIA_EVENT_CATEGORIES: ReadonlyArray<IndiaEventCategory> = [
  "Anime & Manga",
  "Gaming & Esports",
  "Music & Concerts",
  "Movies & Screenings",
  "Food Festivals",
  "Tech & Hackathons",
  "College Festivals",
  "Stand-up Comedy",
  "Theatre & Arts",
  "Community Meetups",
  "Exhibitions",
  "Sports Activities",
  "Photography & Workshops",
  "Family & Kids",
  "Lifestyle & Auto Meets",
];

export const ANIME_SUB_TAGS: ReadonlyArray<string> = [
  "Conventions",
  "Cosplay",
  "Screenings",
  "Manga Exhibitions",
  "Merch Pop-ups",
  "Fan Meetups",
  "Watch Parties",
  "Japanese Cultural",
  "Anime Gaming",
];

export const USER_INTEREST_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  keywords: string[];
}> = [
  { id: "anime", label: "Anime", keywords: ["anime", "cosplay", "convention", "watch party"] },
  { id: "manga", label: "Manga", keywords: ["manga", "comic", "japanese", "exhibition"] },
  { id: "gaming", label: "Gaming", keywords: ["gaming", "esports", "valorant", "bgmi", "lan"] },
  { id: "music", label: "Music", keywords: ["music", "concert", "live", "jam", "band", "gig"] },
  { id: "movies", label: "Movies", keywords: ["movie", "film", "screening", "cinema"] },
  { id: "tech", label: "Tech", keywords: ["tech", "hackathon", "coding", "startup", "ai", "dev"] },
  { id: "food", label: "Food", keywords: ["food", "festival", "cafe", "dining", "potluck", "street food"] },
  { id: "photography", label: "Photography", keywords: ["photo", "workshop", "camera", "walk"] },
  { id: "travel", label: "Travel", keywords: ["travel", "outing", "picnic", "trek", "auto", "ride"] },
  { id: "sports", label: "Sports", keywords: ["sport", "cricket", "football", "5k", "run", "cycling", "badminton"] },
  { id: "community", label: "Community", keywords: ["community", "meetup", "stand-up", "comedy", "theatre", "college", "family"] },
];

export type DateFilterId =
  | "all"
  | "today"
  | "tomorrow"
  | "weekend"
  | "next_7_days"
  | "this_month";

export const DATE_FILTER_OPTIONS: ReadonlyArray<{ id: DateFilterId; label: string }> = [
  { id: "all", label: "Any Date" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This Weekend" },
  { id: "next_7_days", label: "Next 7 Days" },
  { id: "this_month", label: "This Month" },
];

export type PriceFilterId = "all" | "free" | "paid";
export type ModeFilterId = "all" | "online" | "offline";

export const KNOWN_CITIES: ReadonlyArray<{ alias: string; canonical: string }> = [
  { alias: "visakhapatnam", canonical: "Visakhapatnam" },
  { alias: "vizag", canonical: "Visakhapatnam" },
  { alias: "hyderabad", canonical: "Hyderabad" },
  { alias: "hyd", canonical: "Hyderabad" },
  { alias: "bengaluru", canonical: "Bengaluru" },
  { alias: "bangalore", canonical: "Bengaluru" },
  { alias: "blr", canonical: "Bengaluru" },
  { alias: "mumbai", canonical: "Mumbai" },
  { alias: "delhi", canonical: "Delhi" },
  { alias: "chennai", canonical: "Chennai" },
  { alias: "pune", canonical: "Pune" },
  { alias: "kolkata", canonical: "Kolkata" },
];

export function matchesIndiaCategory(rawCategory: string, target: string): boolean {
  if (target === "all") return true;
  const raw = rawCategory.trim().toLowerCase();
  const goal = target.trim().toLowerCase();
  if (raw === goal) return true;

  switch (target) {
    case "Anime & Manga":
      return raw.includes("anime") || raw.includes("manga") || raw.includes("cosplay");
    case "Gaming & Esports":
      return raw.includes("game") || raw.includes("gaming") || raw.includes("esport");
    case "Music & Concerts":
      return raw.includes("music") || raw.includes("concert") || raw.includes("jam");
    case "Movies & Screenings":
      return raw.includes("movie") || raw.includes("film") || raw.includes("screening") || raw.includes("cinema");
    case "Food Festivals":
      return raw.includes("food") || raw.includes("restaurant") || raw.includes("potluck") || raw.includes("dining");
    case "Tech & Hackathons":
      return raw.includes("tech") || raw.includes("hackathon") || raw.includes("coding");
    case "College Festivals":
      return raw.includes("college") || raw.includes("campus") || raw.includes("fest");
    case "Stand-up Comedy":
      return raw.includes("comedy") || raw.includes("stand-up") || raw.includes("standup");
    case "Theatre & Arts":
      return raw.includes("theatre") || raw.includes("theater") || raw.includes("art");
    case "Community Meetups":
      return raw.includes("community") || raw.includes("meetup") || raw.includes("circle");
    case "Exhibitions":
      return raw.includes("exhibition") || raw.includes("expo") || raw.includes("showcase");
    case "Sports Activities":
      return raw.includes("sport") || raw.includes("turf") || raw.includes("cricket") || raw.includes("run");
    case "Photography & Workshops":
      return raw.includes("photo") || raw.includes("workshop");
    case "Family & Kids":
      return raw.includes("family") || raw.includes("kids") || raw.includes("picnic");
    case "Lifestyle & Auto Meets":
      return raw.includes("lifestyle") || raw.includes("auto") || raw.includes("car") || raw.includes("bike");
    default:
      return raw.includes(goal);
  }
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function matchesDateFilter(
  isoDate: string | null | undefined,
  filter: DateFilterId
): boolean {
  if (filter === "all") return true;
  if (!isoDate) return false;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffDays = Math.round((targetDay.getTime() - startToday.getTime()) / 86400000);

  switch (filter) {
    case "today":
      return diffDays === 0;
    case "tomorrow":
      return diffDays === 1;
    case "weekend": {
      const dow = targetDay.getDay();
      return diffDays >= 0 && diffDays <= 7 && (dow === 0 || dow === 6);
    }
    case "next_7_days":
      return diffDays >= 0 && diffDays <= 7;
    case "this_month":
      return (
        diffDays >= 0 &&
        targetDay.getMonth() === startToday.getMonth() &&
        targetDay.getFullYear() === startToday.getFullYear()
      );
    default:
      return true;
  }
}

export interface ParsedSearchQuery {
  cleanedKeywords: string[];
  city: string | null;
  category: IndiaEventCategory | null;
  price: PriceFilterId | null;
  dateFilter: DateFilterId | null;
  mode: ModeFilterId | null;
  nearMe: boolean;
  chips: string[];
}

const STOP_WORDS = new Set([
  "in",
  "at",
  "on",
  "for",
  "the",
  "a",
  "an",
  "events",
  "event",
  "near",
  "me",
  "this",
  "next",
  "entry",
  "shows",
  "show",
]);

const CATEGORY_HINTS: Array<{ pattern: RegExp; category: IndiaEventCategory }> = [
  { pattern: /\b(anime|manga|cosplay|otaku|japanese)\b/i, category: "Anime & Manga" },
  { pattern: /\b(gaming|esports|valorant|bgmi|lan)\b/i, category: "Gaming & Esports" },
  { pattern: /\b(concert|concerts|music|gig|gigs|live band)\b/i, category: "Music & Concerts" },
  { pattern: /\b(movie|movies|film|screening|screenings|cinema)\b/i, category: "Movies & Screenings" },
  { pattern: /\b(food|street food|food festival|dining)\b/i, category: "Food Festivals" },
  { pattern: /\b(tech|hackathon|hackathons|coding|startup)\b/i, category: "Tech & Hackathons" },
  { pattern: /\b(college|campus|fest|fests)\b/i, category: "College Festivals" },
  { pattern: /\b(stand-up|standup|comedy|open mic)\b/i, category: "Stand-up Comedy" },
  { pattern: /\b(theatre|theater|drama|arts)\b/i, category: "Theatre & Arts" },
  { pattern: /\b(meetup|meetups|community)\b/i, category: "Community Meetups" },
  { pattern: /\b(exhibition|exhibitions|expo|gallery)\b/i, category: "Exhibitions" },
  { pattern: /\b(sports|cricket|football|5k|run|cycling|badminton)\b/i, category: "Sports Activities" },
  { pattern: /\b(photography|photo walk|workshop|workshops)\b/i, category: "Photography & Workshops" },
  { pattern: /\b(family|kids|children)\b/i, category: "Family & Kids" },
  { pattern: /\b(auto|cars|supercar|bike meet|lifestyle)\b/i, category: "Lifestyle & Auto Meets" },
];

export function parseSmartSearchQuery(rawQuery: string): ParsedSearchQuery {
  const lower = rawQuery.trim().toLowerCase();
  const chips: string[] = [];

  let city: string | null = null;
  for (const entry of KNOWN_CITIES) {
    if (new RegExp(`\\b${entry.alias}\\b`, "i").test(lower)) {
      city = entry.canonical;
      chips.push(entry.canonical);
      break;
    }
  }

  let category: IndiaEventCategory | null = null;
  for (const hint of CATEGORY_HINTS) {
    if (hint.pattern.test(lower)) {
      category = hint.category;
      chips.push(hint.category);
      break;
    }
  }

  let price: PriceFilterId | null = null;
  if (/\bfree\b/i.test(lower)) {
    price = "free";
    chips.push("Free Entry");
  } else if (/\b(paid|ticketed)\b/i.test(lower)) {
    price = "paid";
    chips.push("Paid");
  }

  let dateFilter: DateFilterId | null = null;
  if (/\btoday|tonight\b/i.test(lower)) {
    dateFilter = "today";
    chips.push("Today");
  } else if (/\btomorrow\b/i.test(lower)) {
    dateFilter = "tomorrow";
    chips.push("Tomorrow");
  } else if (/\bweekend\b/i.test(lower)) {
    dateFilter = "weekend";
    chips.push("This Weekend");
  } else if (/\bthis week|next 7\b/i.test(lower)) {
    dateFilter = "next_7_days";
    chips.push("Next 7 Days");
  } else if (/\bthis month\b/i.test(lower)) {
    dateFilter = "this_month";
    chips.push("This Month");
  }

  let mode: ModeFilterId | null = null;
  if (/\bonline|virtual|livestream\b/i.test(lower)) {
    mode = "online";
    chips.push("Online");
  } else if (/\boffline|in-person|venue\b/i.test(lower)) {
    mode = "offline";
    chips.push("Offline");
  }

  const nearMe = /\bnear me|nearby|around me\b/i.test(lower);
  if (nearMe) chips.push("Near You");

  const stripped = lower
    .replace(/\b(this weekend|next 7 days|this month|this week|near me|around me|free entry|today|tonight|tomorrow|weekend|online|offline|virtual|free|paid|ticketed|conventions?|convention)\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ");

  const cityAlias = city ? KNOWN_CITIES.filter((c) => c.canonical === city).map((c) => c.alias) : [];
  const cleanedKeywords = stripped
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token) && !cityAlias.includes(token));

  return {
    cleanedKeywords,
    city,
    category,
    price,
    dateFilter,
    mode,
    nearMe,
    chips,
  };
}

export function eventMatchesInterests(
  evt: LocalEventRow,
  interests: string[],
  followAnimeHub: boolean
): boolean {
  const hay = `${evt.title} ${evt.category} ${evt.venue} ${(evt.anime_tags ?? []).join(" ")}`.toLowerCase();
  if (
    followAnimeHub &&
    (matchesIndiaCategory(evt.category, "Anime & Manga") ||
      hay.includes("anime") ||
      hay.includes("manga") ||
      hay.includes("cosplay"))
  ) {
    return true;
  }
  if (interests.length === 0) return false;
  return interests.some((interestId) => {
    const opt = USER_INTEREST_OPTIONS.find((o) => o.id === interestId);
    if (!opt) return false;
    return opt.keywords.some((kw) => hay.includes(kw));
  });
}

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  code: "en" | "te" | "ta" | "hi" | "ml" | "kn";
  label: string;
  nativeLabel: string;
}> = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "ml", label: "Malayalam", nativeLabel: "മലയാളം" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
];

const TRANSLITERATION_SYNONYMS: Record<string, string[]> = {
  vizag: ["visakhapatnam"],
  visakhapatnam: ["vizag"],
  hyd: ["hyderabad"],
  hyderabad: ["hyd"],
  blr: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "blr"],
  bengaluru: ["bangalore", "blr"],
  tollywood: ["telugu", "movie", "cinema"],
  telugu: ["tollywood"],
  kollywood: ["tamil", "movie", "cinema"],
  tamil: ["kollywood"],
  bollywood: ["hindi", "movie", "cinema"],
  hindi: ["bollywood"],
  mollywood: ["malayalam", "movie", "cinema"],
  malayalam: ["mollywood"],
  sandalwood: ["kannada", "movie", "cinema"],
  kannada: ["sandalwood"],
  chitra: ["movie", "film", "cinema"],
  cinema: ["movie", "film"],
  natakam: ["theatre", "drama"],
  katcheri: ["concert", "music"],
  sankranti: ["sankranthi", "festival"],
  sankranthi: ["sankranti", "festival"],
  diwali: ["deepavali", "festival"],
  deepavali: ["diwali", "festival"],
  sammelana: ["meetup", "community"],
  bahubali: ["baahubali"],
  baahubali: ["bahubali"],
  sankranthiki: ["sankranti", "telugu"],
  manjummel: ["manjummel boys", "malayalam"],
  kgf: ["k.g.f", "kannada"],
  rrr: ["rise roar revolt", "telugu"],
  kalki: ["kalki 2898 ad", "telugu"],
  pushpa: ["pushpa the rise", "pushpa 2", "telugu"],
  devara: ["devara part 1", "telugu"],
  salaar: ["salaar ceasefire", "telugu"],
  kantara: ["kannada"],
  maharaja: ["tamil"],
  vikram: ["tamil"],
  drishyam: ["malayalam", "hindi"],
  stree: ["stree 2", "hindi"],
  jawan: ["hindi"],
  aot: ["attack on titan", "shingeki"],
  jjk: ["jujutsu kaisen"],
  mha: ["my hero academia"],
  op: ["one piece"],
  ds: ["demon slayer", "kimetsu"],
};

/**
 * Expands transliterated or alternate-spelling tokens while preserving original titles.
 */
export function expandTransliteratedTokens(query: string): string[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((tok) => tok.length >= 2);
  const expanded = new Set<string>(tokens);
  for (const tok of tokens) {
    const syns = TRANSLITERATION_SYNONYMS[tok];
    if (syns) syns.forEach((s) => expanded.add(s));
  }
  return Array.from(expanded);
}

const LANGUAGE_SYNONYMS: Record<string, ReadonlyArray<string>> = {
  en: ["en", "english", "hollywood", "international"],
  te: ["te", "telugu", "tollywood", "hyderabad", "andhra", "telangana"],
  ta: ["ta", "tamil", "kollywood", "chennai"],
  hi: ["hi", "hindi", "bollywood", "mumbai"],
  ml: ["ml", "malayalam", "mollywood", "kerala", "kochi"],
  kn: ["kn", "kannada", "sandalwood", "karnataka", "bengaluru"],
};

export const LANGUAGE_FILTER_OPTIONS: ReadonlyArray<{
  code: "all" | "en" | "te" | "ta" | "hi" | "ml" | "kn";
  label: string;
}> = [
  { code: "all", label: "All Languages" },
  { code: "en", label: "English" },
  { code: "te", label: "Telugu" },
  { code: "ta", label: "Tamil" },
  { code: "hi", label: "Hindi" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" },
];

/**
 * Loose, case-insensitive language matcher supporting ISO codes, full names,
 * and regional industry synonyms (e.g., te / Telugu / Tollywood).
 */
export function matchesLanguageFilter(
  itemLanguage: string | null | undefined,
  textHint: string,
  selectedCode: string
): boolean {
  const normSel = selectedCode.trim().toLowerCase();
  if (!normSel || normSel === "all") return true;
  const aliases = LANGUAGE_SYNONYMS[normSel] ?? [normSel];
  const langLower = (itemLanguage ?? "").trim().toLowerCase();
  const hayLower = textHint.trim().toLowerCase();
  if (langLower) {
    if (aliases.some((alias) => langLower === alias || langLower.includes(alias))) {
      return true;
    }
  }
  return aliases.some((alias) => {
    if (alias.length <= 2) return false;
    return hayLower.includes(alias);
  });
}
