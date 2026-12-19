import type { DetailModalItem } from "../components/DetailModal";
import { sanitizeExternalUrl } from "./url";

const SITE_NAME = "Spotin";
const DEFAULT_TITLE = "Spotin — Anime, Entertainment & Local Events in India";
const DEFAULT_DESC =
  "Discover anime & manga meetups, movies, series, live sports, and verified local events across India with maps, calendars, and one-tap directions.";
const DEFAULT_IMAGE = "https://spotin.spotinmyapps.workers.dev/pwa-512x512.png";
const LD_JSON_ID = "spotin-ld-json";

function setMetaTag(attr: "name" | "property", key: string, content: string): void {
  if (typeof document === "undefined") return;
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

function setCanonical(url: string): void {
  if (typeof document === "undefined") return;
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", url);
}

function setJsonLd(payload: Record<string, unknown>): void {
  if (typeof document === "undefined") return;
  let script = document.getElementById(LD_JSON_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement("script");
    script.id = LD_JSON_ID;
    script.type = "application/ld+json";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applyDefaultSeo(): void {
  if (typeof document === "undefined") return;
  document.title = DEFAULT_TITLE;
  const pageUrl = `${window.location.origin}${window.location.pathname}`;
  setMetaTag("name", "description", DEFAULT_DESC);
  setMetaTag("property", "og:title", DEFAULT_TITLE);
  setMetaTag("property", "og:description", DEFAULT_DESC);
  setMetaTag("property", "og:image", DEFAULT_IMAGE);
  setMetaTag("property", "og:url", pageUrl);
  setMetaTag("property", "og:type", "website");
  setMetaTag("property", "og:site_name", SITE_NAME);
  setMetaTag("name", "twitter:card", "summary_large_image");
  setMetaTag("name", "twitter:title", DEFAULT_TITLE);
  setMetaTag("name", "twitter:description", DEFAULT_DESC);
  setMetaTag("name", "twitter:image", DEFAULT_IMAGE);
  setCanonical(pageUrl);

  setJsonLd({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "All",
    description: DEFAULT_DESC,
    url: pageUrl,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  });
}

export function applyItemSeo(item: DetailModalItem): void {
  if (typeof document === "undefined") return;
  const itemId = item.kind === "sport" ? item.data.id : item.data.$id;
  const shareUrl = `${window.location.origin}/?item=${encodeURIComponent(itemId)}`;

  if (item.kind === "event") {
    const ev = item.data;
    const title = `${ev.title} (${ev.city}) — Spotin`;
    const desc = `${ev.category} at ${ev.venue}, ${ev.city}. View timings, directions, Add to Google Calendar, and community updates on Spotin.`;
    const safeUrl = sanitizeExternalUrl(ev.source_url);
    document.title = title;
    setMetaTag("name", "description", desc.slice(0, 160));
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", desc.slice(0, 160));
    setMetaTag("property", "og:image", DEFAULT_IMAGE);
    setMetaTag("property", "og:url", shareUrl);
    setMetaTag("property", "og:type", "event");
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", desc.slice(0, 160));
    setCanonical(shareUrl);

    const statusUrl =
      ev.verification_status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : ev.verification_status === "date_changed"
          ? "https://schema.org/EventRescheduled"
          : "https://schema.org/EventScheduled";

    setJsonLd({
      "@context": "https://schema.org",
      "@type": "Event",
      name: ev.title,
      description: desc,
      startDate: ev.start_date,
      ...(ev.end_date ? { endDate: ev.end_date } : {}),
      eventStatus: statusUrl,
      eventAttendanceMode:
        ev.mode === "online"
          ? "https://schema.org/OnlineEventAttendanceMode"
          : "https://schema.org/OfflineEventAttendanceMode",
      location:
        ev.mode === "online"
          ? { "@type": "VirtualLocation", url: safeUrl || shareUrl }
          : {
              "@type": "Place",
              name: ev.venue,
              address: {
                "@type": "PostalAddress",
                streetAddress: ev.address || ev.venue,
                addressLocality: ev.city,
                addressCountry: "IN",
              },
            },
      organizer: {
        "@type": "Organization",
        name: ev.organizer_name || ev.venue,
      },
      offers: {
        "@type": "Offer",
        price: typeof ev.entry_fee === "number" ? String(ev.entry_fee) : "0",
        priceCurrency: "INR",
        url: safeUrl || shareUrl,
      },
    });
    return;
  }

  if (item.kind === "entertainment") {
    const media = item.data;
    const title = `${media.title} — Spotin`;
    const desc = (media.synopsis || `Discover ${media.title} on Spotin.`).slice(0, 160);
    const image = sanitizeExternalUrl(media.poster_url) || DEFAULT_IMAGE;
    document.title = title;
    setMetaTag("name", "description", desc);
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", desc);
    setMetaTag("property", "og:image", image);
    setMetaTag("property", "og:url", shareUrl);
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", desc);
    setCanonical(shareUrl);
    setJsonLd({
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: media.title,
      description: desc,
      image,
      url: shareUrl,
    });
    return;
  }

  const rawTitle =
    item.kind === "sport"
      ? `${item.data.homeTeam} vs ${item.data.awayTeam}`
      : item.data.title;
  const title = `${rawTitle} — Spotin`;
  const desc =
    item.kind === "promotion"
      ? item.data.benefit_details.slice(0, 160)
      : item.kind === "news"
        ? (item.data.summary || rawTitle).slice(0, 160)
        : `${item.data.competition} at ${item.data.venue}`.slice(0, 160);
  document.title = title;
  setMetaTag("name", "description", desc);
  setMetaTag("property", "og:title", title);
  setMetaTag("property", "og:description", desc);
  setMetaTag("property", "og:url", shareUrl);
  setCanonical(shareUrl);
}
