export interface Coordinates {
  lat: number;
  lng: number;
}

const SESSION_LOCATION_KEY = "spotin-session-location";

// Public city-center coordinates used purely for client-side distance fallback.
export const CITY_COORDINATES: Record<string, Coordinates> = {
  visakhapatnam: { lat: 17.7231, lng: 83.3145 },
  hyderabad: { lat: 17.4126, lng: 78.4482 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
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

// Ephemeral tab-only storage (sessionStorage). Never writes GPS to localStorage or Appwrite.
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
