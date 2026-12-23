import { CITY_COORDINATES, type Coordinates } from "./geo";

export type WeatherRiskLevel = "clear" | "warm" | "rain_watch" | "rain_likely";

export interface EventWeatherForecast {
  date: string;
  tempMaxC: number;
  rainProb: number;
  weatherCode: number;
  label: string;
  level: WeatherRiskLevel;
  rainBackupRecommended: boolean;
}

const WEATHER_CACHE_KEY = "spotin-weather-cache-v1";
const CACHE_TTL_MS = 30 * 60 * 1000;

const memoryCache = new Map<
  string,
  { savedAt: number; value: EventWeatherForecast }
>();

function readStorageCache(): Record<
  string,
  { savedAt: number; value: EventWeatherForecast }
> {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorageCache(
  key: string,
  value: EventWeatherForecast
): void {
  try {
    const store = readStorageCache();
    store[key] = { savedAt: Date.now(), value };
    const entries = Object.entries(store)
      .sort((a, b) => b[1].savedAt - a[1].savedAt)
      .slice(0, 30);
    localStorage.setItem(
      WEATHER_CACHE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function isOutdoorEvent(
  category: string,
  mode?: string | null
): boolean {
  if ((mode || "").toLowerCase() === "online") return false;
  const cat = (category || "").toLowerCase();
  if (
    cat.includes("movie") ||
    cat.includes("gaming") ||
    cat.includes("esports") ||
    cat.includes("theatre") ||
    cat.includes("tech") ||
    cat.includes("exhibition")
  ) {
    return false;
  }
  return true;
}

function resolveCoordsForCity(
  city?: string | null,
  lat?: number | null,
  lng?: number | null
): Coordinates | null {
  if (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0)
  ) {
    return { lat, lng };
  }
  const normalized = (city || "").trim().toLowerCase();
  if (!normalized) return null;
  if (CITY_COORDINATES[normalized]) return CITY_COORDINATES[normalized];
  for (const [k, coords] of Object.entries(CITY_COORDINATES)) {
    if (normalized.includes(k) || k.includes(normalized)) return coords;
  }
  return null;
}

function toIsoDate(raw?: string | null): string {
  if (raw) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const now = new Date();
      const diffDays = (parsed.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays >= -0.5 && diffDays <= 14) {
        return parsed.toISOString().slice(0, 10);
      }
    }
  }
  return new Date().toISOString().slice(0, 10);
}

function classifyWeather(
  code: number,
  tempMaxC: number,
  rainProb: number
): Pick<EventWeatherForecast, "label" | "level" | "rainBackupRecommended"> {
  if (code >= 95 || rainProb >= 65) {
    return {
      label: code >= 95 ? "Storm Risk" : "High Rain Chance",
      level: "rain_likely",
      rainBackupRecommended: true,
    };
  }
  if (
    (code >= 51 && code <= 82) ||
    rainProb >= 35
  ) {
    return {
      label: "Light Rain Possible",
      level: "rain_watch",
      rainBackupRecommended: true,
    };
  }
  if (tempMaxC >= 36) {
    return {
      label: "Hot Outdoors",
      level: "warm",
      rainBackupRecommended: false,
    };
  }
  if (code === 0 || code === 1) {
    return {
      label: "Clear Skies",
      level: "clear",
      rainBackupRecommended: false,
    };
  }
  return {
    label: "Partly Cloudy",
    level: "clear",
    rainBackupRecommended: false,
  };
}

export async function fetchEventWeatherForecast(params: {
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  startDate?: string | null;
}): Promise<EventWeatherForecast | null> {
  const coords = resolveCoordsForCity(params.city, params.lat, params.lng);
  if (!coords) return null;

  const targetDate = toIsoDate(params.startDate);
  const cacheKey = `${coords.lat.toFixed(2)},${coords.lng.toFixed(2)}:${targetDate}`;

  const memHit = memoryCache.get(cacheKey);
  if (memHit && Date.now() - memHit.savedAt < CACHE_TTL_MS) {
    return memHit.value;
  }

  const stored = readStorageCache()[cacheKey];
  if (stored && Date.now() - stored.savedAt < CACHE_TTL_MS) {
    memoryCache.set(cacheKey, stored);
    return stored.value;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(4)}` +
    `&longitude=${coords.lng.toFixed(4)}` +
    `&daily=weather_code,temperature_2m_max,precipitation_probability_max` +
    `&timezone=Asia%2FKolkata&start_date=${targetDate}&end_date=${targetDate}`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const daily = data?.daily;
    const code = Number(daily?.weather_code?.[0] ?? 0);
    const tempMaxC = Math.round(Number(daily?.temperature_2m_max?.[0] ?? 0));
    const rainProb = Math.round(
      Number(daily?.precipitation_probability_max?.[0] ?? 0)
    );
    if (!Number.isFinite(tempMaxC) || !Number.isFinite(rainProb)) return null;

    const classification = classifyWeather(code, tempMaxC, rainProb);
    const forecast: EventWeatherForecast = {
      date: targetDate,
      tempMaxC,
      rainProb,
      weatherCode: code,
      ...classification,
    };
    memoryCache.set(cacheKey, { savedAt: Date.now(), value: forecast });
    writeStorageCache(cacheKey, forecast);
    return forecast;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function buildRainBackupMessage(params: {
  eventTitle: string;
  originalVenue: string;
  backupVenue: string;
  rainProb: number;
  timeNote?: string;
}): string {
  const backup = params.backupVenue.trim() || "TBD indoor spot";
  const lines = [
    `Weather Update — ${params.eventTitle}`,
    `Rain chance is ${params.rainProb}%. Switching backup plan:`,
    `Original: ${params.originalVenue}`,
    `Rain Backup: ${backup}`,
  ];
  if (params.timeNote?.trim()) {
    lines.push(`Time: ${params.timeNote.trim()}`);
  }
  lines.push("Check Spotin for latest updates.");
  return lines.join("\n");
}
