export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ActiveLocation {
  label: string;
  city: string;
  state?: string;
  area?: string;
  lat?: number;
  lng?: number;
  isDetected?: boolean;
  updatedAt?: string;
}

export interface LocationGroup {
  id: string;
  label: string;
  cities: ReadonlyArray<string>;
}

const SESSION_LOCATION_KEY = "spotin-session-location";
const ACTIVE_LOCATION_KEY = "spotin-active-location-v1";
const REVERSE_GEO_CACHE_KEY = "spotin-reverse-geo-cache-v1";
const MAX_GEO_CACHE_ENTRIES = 24;

export const INDIA_LOCATION_GROUPS: ReadonlyArray<LocationGroup> = [
  {
    id: "metros",
    label: "Major Metros",
    cities: [
      "Hyderabad",
      "Bengaluru",
      "Chennai",
      "Mumbai",
      "Delhi NCR",
      "Kolkata",
      "Pune",
      "Ahmedabad",
      "Kochi",
    ],
  },
  {
    id: "andhra",
    label: "Andhra Pradesh",
    cities: [
      "Visakhapatnam",
      "Vijayawada",
      "Guntur",
      "Tirupati",
      "Rajahmundry",
      "Kakinada",
      "Nellore",
      "Kurnool",
      "Anantapur",
      "Kadapa",
      "Srikakulam",
      "Vizianagaram",
      "Eluru",
      "Ongole",
      "Tadepalligudem",
      "Bhimavaram",
      "Chittoor",
      "Machilipatnam",
    ],
  },
  {
    id: "telangana",
    label: "Telangana",
    cities: [
      "Hyderabad",
      "Secunderabad",
      "Warangal",
      "Nizamabad",
      "Karimnagar",
      "Khammam",
      "Nalgonda",
      "Mahbubnagar",
      "Siddipet",
      "Mancherial",
      "Adilabad",
    ],
  },
  {
    id: "other",
    label: "Other Major Cities",
    cities: [
      "Jaipur",
      "Lucknow",
      "Chandigarh",
      "Indore",
      "Bhopal",
      "Nagpur",
      "Surat",
      "Coimbatore",
      "Madurai",
      "Mysuru",
      "Mangaluru",
      "Bhubaneswar",
      "Guwahati",
      "Patna",
      "Ranchi",
      "Dehradun",
      "Thiruvananthapuram",
      "Goa (Panaji)",
    ],
  },
];

export const ALL_INDIA_CITIES: ReadonlyArray<string> = Array.from(
  new Set(INDIA_LOCATION_GROUPS.flatMap((group) => group.cities))
);

export const INDIA_STATES: ReadonlyArray<string> = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

// Public city-center coordinates used purely for client-side distance fallback.
export const CITY_COORDINATES: Record<string, Coordinates> = {
  // Major Metros
  hyderabad: { lat: 17.4126, lng: 78.4482 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  "delhi ncr": { lat: 28.6139, lng: 77.209 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  pune: { lat: 18.5204, lng: 73.8567 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  // Andhra Pradesh
  visakhapatnam: { lat: 17.7231, lng: 83.3145 },
  vizag: { lat: 17.7231, lng: 83.3145 },
  vijayawada: { lat: 16.5062, lng: 80.648 },
  guntur: { lat: 16.3067, lng: 80.4365 },
  tirupati: { lat: 13.6288, lng: 79.4192 },
  rajahmundry: { lat: 17.0005, lng: 81.804 },
  kakinada: { lat: 16.9891, lng: 82.2475 },
  nellore: { lat: 14.4426, lng: 79.9865 },
  kurnool: { lat: 15.8281, lng: 78.0373 },
  anantapur: { lat: 14.6819, lng: 77.6006 },
  kadapa: { lat: 14.4673, lng: 78.8242 },
  srikakulam: { lat: 18.2949, lng: 83.8938 },
  vizianagaram: { lat: 18.1067, lng: 83.3956 },
  eluru: { lat: 16.7107, lng: 81.0952 },
  ongole: { lat: 15.5057, lng: 80.0499 },
  tadepalligudem: { lat: 16.8147, lng: 81.5266 },
  bhimavaram: { lat: 16.5449, lng: 81.5212 },
  chittoor: { lat: 13.2172, lng: 79.1003 },
  machilipatnam: { lat: 16.1875, lng: 81.1389 },
  // Telangana
  secunderabad: { lat: 17.4399, lng: 78.4983 },
  warangal: { lat: 17.9689, lng: 79.5941 },
  nizamabad: { lat: 18.6725, lng: 78.0941 },
  karimnagar: { lat: 18.4386, lng: 79.1288 },
  khammam: { lat: 17.2473, lng: 80.1514 },
  nalgonda: { lat: 17.0575, lng: 79.269 },
  mahbubnagar: { lat: 16.7488, lng: 78.0035 },
  siddipet: { lat: 18.1019, lng: 78.8521 },
  mancherial: { lat: 18.8714, lng: 79.4443 },
  adilabad: { lat: 19.6641, lng: 78.532 },
  // Other Major Cities
  jaipur: { lat: 26.9124, lng: 75.7873 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  chandigarh: { lat: 30.7333, lng: 76.7794 },
  indore: { lat: 22.7196, lng: 75.8577 },
  bhopal: { lat: 23.2599, lng: 77.4126 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  surat: { lat: 21.1702, lng: 72.8311 },
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  madurai: { lat: 9.9252, lng: 78.1198 },
  mysuru: { lat: 12.2958, lng: 76.6394 },
  mangaluru: { lat: 12.9141, lng: 74.856 },
  bhubaneswar: { lat: 20.2961, lng: 85.8245 },
  guwahati: { lat: 26.1445, lng: 91.7362 },
  patna: { lat: 25.5941, lng: 85.1376 },
  ranchi: { lat: 23.3441, lng: 85.3096 },
  dehradun: { lat: 30.3165, lng: 78.0322 },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  "goa (panaji)": { lat: 15.4909, lng: 73.8278 },
  goa: { lat: 15.4909, lng: 73.8278 },
  panaji: { lat: 15.4909, lng: 73.8278 },
};

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(origin: Coordinates, target: Coordinates): number {
  const dLat = toRadians(target.lat - origin.lat);
  const dLng = toRadians(target.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(target.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);

  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  return EARTH_RADIUS_KM * c;
}

export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "";
  return `${distanceKm.toFixed(1)} km away`;
}

export function resolveItemCoordinates(
  city: string,
  lat?: number | null,
  lng?: number | null
): Coordinates | null {
  if (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return { lat, lng };
  }
  const normalizedCity = city.trim().toLowerCase();
  return CITY_COORDINATES[normalizedCity] ?? null;
}

// Ephemeral tab-only storage (sessionStorage). Never writes raw GPS continuously.
export function loadSessionLocation(): Coordinates | null {
  try {
    const raw = sessionStorage.getItem(SESSION_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Coordinates>;
    if (
      typeof parsed.lat === "number" &&
      typeof parsed.lng === "number" &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng)
    ) {
      return { lat: parsed.lat, lng: parsed.lng };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSessionLocation(coords: Coordinates): void {
  try {
    sessionStorage.setItem(
      SESSION_LOCATION_KEY,
      JSON.stringify({ lat: coords.lat, lng: coords.lng })
    );
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function clearSessionLocation(): void {
  try {
    sessionStorage.removeItem(SESSION_LOCATION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadActiveLocation(): ActiveLocation | null {
  try {
    const raw = localStorage.getItem(ACTIVE_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveLocation>;
    if (typeof parsed.label === "string" && parsed.label.trim().length > 0) {
      return {
        label: parsed.label.trim(),
        city: (parsed.city ?? parsed.label).trim(),
        state: typeof parsed.state === "string" ? parsed.state.trim() : undefined,
        area: typeof parsed.area === "string" ? parsed.area.trim() : undefined,
        lat: typeof parsed.lat === "number" ? parsed.lat : undefined,
        lng: typeof parsed.lng === "number" ? parsed.lng : undefined,
        isDetected: Boolean(parsed.isDetected),
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveLocation(location: ActiveLocation): void {
  try {
    localStorage.setItem(
      ACTIVE_LOCATION_KEY,
      JSON.stringify({
        ...location,
        label: location.label.trim(),
        city: location.city.trim(),
        updatedAt: location.updatedAt ?? new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearActiveLocation(): void {
  try {
    localStorage.removeItem(ACTIVE_LOCATION_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  city_district?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
}

interface ReverseGeoCacheEntry {
  location: ActiveLocation;
  cachedAt: number;
}

function geoCacheKey(coords: Coordinates): string {
  return `${coords.lat.toFixed(2)},${coords.lng.toFixed(2)}`;
}

function readReverseGeoCache(key: string): ActiveLocation | null {
  try {
    const raw = localStorage.getItem(REVERSE_GEO_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ReverseGeoCacheEntry>;
    const entry = map[key];
    if (!entry?.location) return null;
    // Reuse cached label for up to 7 days
    if (Date.now() - entry.cachedAt > 7 * 24 * 60 * 60 * 1000) return null;
    return entry.location;
  } catch {
    return null;
  }
}

function writeReverseGeoCache(key: string, location: ActiveLocation): void {
  try {
    const raw = localStorage.getItem(REVERSE_GEO_CACHE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ReverseGeoCacheEntry>) : {};
    const entries = Object.entries(map);
    if (entries.length >= MAX_GEO_CACHE_ENTRIES) {
      entries
        .sort((a, b) => a[1].cachedAt - b[1].cachedAt)
        .slice(0, entries.length - MAX_GEO_CACHE_ENTRIES + 1)
        .forEach(([oldKey]) => delete map[oldKey]);
    }
    map[key] = { location, cachedAt: Date.now() };
    localStorage.setItem(REVERSE_GEO_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function findNearestPresetCity(coords: Coordinates): string | null {
  let bestCity: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [key, center] of Object.entries(CITY_COORDINATES)) {
    const d = haversineDistanceKm(coords, center);
    if (d < bestDistance && d < 65) {
      bestDistance = d;
      bestCity = key
        .split(" ")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
    }
  }
  return bestCity;
}

/**
 * Keyless OpenStreetMap Nominatim reverse-geocoding.
 * Only called after explicit user click on "Use My Location".
 */
export async function reverseGeocodeLocation(
  coords: Coordinates
): Promise<ActiveLocation> {
  const key = geoCacheKey(coords);
  const cached = readReverseGeoCache(key);
  if (cached) {
    return {
      ...cached,
      lat: coords.lat,
      lng: coords.lng,
      isDetected: true,
      updatedAt: new Date().toISOString(),
    };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(
      coords.lat.toFixed(5)
    )}&lon=${encodeURIComponent(coords.lng.toFixed(5))}&format=jsonv2&addressdetails=1`;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    }).finally(() => window.clearTimeout(timer));

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = (await res.json()) as { address?: NominatimAddress; name?: string };
    const addr = payload.address ?? {};

    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.hamlet ||
      addr.village ||
      undefined;
    const city =
      addr.city ||
      addr.town ||
      addr.city_district ||
      addr.county ||
      addr.state_district ||
      area ||
      findNearestPresetCity(coords) ||
      "Current Location";
    const state = addr.state || undefined;

    let label = city;
    if (area && area.toLowerCase() !== city.toLowerCase()) {
      label = `${area}, ${city}`;
    } else if (state && state.toLowerCase() !== city.toLowerCase()) {
      label = `${city}, ${state}`;
    }

    const result: ActiveLocation = {
      label,
      city,
      state,
      area,
      lat: coords.lat,
      lng: coords.lng,
      isDetected: true,
      updatedAt: new Date().toISOString(),
    };
    writeReverseGeoCache(key, result);
    return result;
  } catch {
    const nearest = findNearestPresetCity(coords);
    const label = nearest ? `Near ${nearest}` : "Current Location";
    return {
      label,
      city: nearest ?? "India",
      lat: coords.lat,
      lng: coords.lng,
      isDetected: true,
      updatedAt: new Date().toISOString(),
    };
  }
}

export function requestBrowserLocationAndGeocode(): Promise<ActiveLocation> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Location access is unavailable in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        saveSessionLocation(coords);
        void reverseGeocodeLocation(coords).then(resolve).catch(reject);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "Location permission was denied. Select a town below or type your area manually."
            )
          );
        } else {
          reject(
            new Error(
              "Could not detect your location right now. Please pick a town or enter it below."
            )
          );
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  });
}
