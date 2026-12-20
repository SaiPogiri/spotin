import type { DetailModalItem } from "../components/DetailModal";
import { buildGoogleMapsDirectionsUrl, sanitizeExternalUrl } from "./url";

export interface ResolvedSourceInfo {
  /** Safe external HTTPS URL (never javascript:, data:, or raw unverified URLs). */
  url: string | null;
  /** Friendly human-readable source name (e.g. "AniList", "Wikipedia", "ESPN Cricinfo"). */
  sourceName: string;
  /** Crisp clickable action label (e.g. "View on AniList", "Open Article", "Venue Map"). */
  actionLabel: string;
  /** Subtle badge text when an event is hosted directly on Spotin without an external website. */
  isCommunityHosted: boolean;
  /** True when url points to a maps view rather than an organizer/publisher site. */
  isMapFallback: boolean;
}

function inferHostLabel(url: string, fallback: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (host.includes("anilist.co")) return "AniList";
    if (host.includes("myanimelist.net") || host.includes("jikan.moe")) return "MyAnimeList";
    if (host.includes("tvmaze.com")) return "TVmaze";
    if (host.includes("itunes.apple.com") || host.includes("books.apple.com") || host.includes("tv.apple.com")) return "iTunes";
    if (host.includes("wikipedia.org")) return "Wikipedia";
    if (host.includes("imdb.com")) return "IMDb";
    if (host.includes("kitsu.io") || host.includes("kitsu.app")) return "Kitsu";
    if (host.includes("espncricinfo.com") || host.includes("espn.com")) return "ESPN";
    if (host.includes("formula1.com")) return "Formula 1";
    if (host.includes("crunchyroll.com")) return "Crunchyroll";
    if (host.includes("variety.com")) return "Variety";
    if (host.includes("hollywoodreporter.com")) return "THR";
    if (host.includes("deadline.com")) return "Deadline";
    if (host.includes("indiewire.com")) return "IndieWire";
    if (host.includes("lu.ma") || host.includes("luma.com")) return "Luma";
    if (host.includes("allevents.in")) return "AllEvents";
    if (host.includes("techsnap.in")) return "Techsnap";
    if (host.includes("devfolio.co")) return "Devfolio";
    if (host.includes("devsemble.com")) return "Devsemble";
    if (host.includes("unstop.com")) return "Unstop";
    if (host.includes("konfhub.com")) return "KonfHub";
    if (host.includes("meetup.com")) return "Meetup";
    if (host.includes("eventbrite.")) return "Eventbrite";
    if (host.includes("townscript.com")) return "Townscript";
    if (host.includes("bookmyshow.com")) return "BookMyShow";
    if (host.includes("district.in")) return "District";
    if (host.includes("insider.in")) return "Insider";
    if (host.includes("communitie.in")) return "Communitie";
    if (host.includes("openct.co")) return "openCT";
    if (host.includes("instagram.com")) return "Instagram";
    if (host.includes("openstreetmap.org")) return "OpenStreetMap";
    if (host.includes("google.com/maps") || host.includes("maps.google.")) return "Google Maps";
    if (fallback.trim()) return fallback.trim();
    const parts = host.split(".");
    return parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : "Official Site";
  } catch {
    return fallback.trim() || "Official Site";
  }
}

export function resolveSourceInfo(item: DetailModalItem): ResolvedSourceInfo {
  if (item.kind === "entertainment") {
    const raw = item.data.official_url;
    const safe = sanitizeExternalUrl(raw);
    const rawSrc = (item.data.source || "").toLowerCase();
    let defaultName = item.data.source || "Official Source";
    if (rawSrc === "tvmaze") defaultName = "TVmaze";
    else if (rawSrc === "anilist") defaultName = "AniList";
    else if (rawSrc === "jikan") defaultName = "MyAnimeList";
    else if (rawSrc === "kitsu") defaultName = "Kitsu";
    else if (rawSrc.includes("itunes")) defaultName = "iTunes";
    else if (rawSrc.includes("wiki")) defaultName = "Wikipedia";
    else if (rawSrc === "omdb" || rawSrc === "imdb") defaultName = "IMDb";
    else if (rawSrc === "manual") defaultName = "Official Site";

    const labelName = safe ? inferHostLabel(safe, defaultName) : defaultName;
    return {
      url: safe,
      sourceName: labelName,
      actionLabel: `View on ${labelName}`,
      isCommunityHosted: !safe,
      isMapFallback: false,
    };
  }

  if (item.kind === "news") {
    const safe = sanitizeExternalUrl(item.data.source_url);
    const name = item.data.source_name?.trim() || (safe ? inferHostLabel(safe, "Publisher") : "Publisher");
    return {
      url: safe,
      sourceName: name,
      actionLabel: "Open Article",
      isCommunityHosted: !safe,
      isMapFallback: false,
    };
  }

  if (item.kind === "sport") {
    const safe = sanitizeExternalUrl(item.data.sourceUrl);
    const name = item.data.sourceName?.trim() || (safe ? inferHostLabel(safe, "Match Center") : "Match Center");
    return {
      url: safe,
      sourceName: name,
      actionLabel: safe ? `Open ${name}` : "Match Center",
      isCommunityHosted: !safe,
      isMapFallback: false,
    };
  }

  if (item.kind === "promotion") {
    const safe = sanitizeExternalUrl(item.data.source_url);
    if (safe) {
      const name = inferHostLabel(safe, item.data.brand || "Partner");
      return {
        url: safe,
        sourceName: name,
        actionLabel: "Official Offer",
        isCommunityHosted: false,
        isMapFallback: false,
      };
    }
    const mapUrl = buildGoogleMapsDirectionsUrl(
      `${item.data.brand}, ${item.data.city}`,
      item.data.lat,
      item.data.lng
    );
    return {
      url: mapUrl,
      sourceName: "Venue Map",
      actionLabel: "Venue Map",
      isCommunityHosted: true,
      isMapFallback: true,
    };
  }

  // Local Event
  const safe = sanitizeExternalUrl(item.data.source_url);
  if (safe) {
    const name = inferHostLabel(safe, "Organizer Site");
    const isMap = name === "Google Maps" || name === "OpenStreetMap";
    return {
      url: safe,
      sourceName: name,
      actionLabel: isMap ? "Venue Map" : `Open on ${name}`,
      isCommunityHosted: false,
      isMapFallback: isMap,
    };
  }

  if (item.data.visibility === "private") {
    return {
      url: null,
      sourceName: "Community Hosted on Spotin",
      actionLabel: "Community Hosted",
      isCommunityHosted: true,
      isMapFallback: false,
    };
  }

  const mapUrl = buildGoogleMapsDirectionsUrl(
    `${item.data.venue}, ${item.data.city}`,
    item.data.lat,
    item.data.lng
  );
  return {
    url: mapUrl,
    sourceName: "Community Hosted on Spotin",
    actionLabel: "Venue Map",
    isCommunityHosted: true,
    isMapFallback: true,
  };
}
