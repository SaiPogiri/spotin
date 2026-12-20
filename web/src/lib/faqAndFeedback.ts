import { sanitizeExternalUrl } from "./url";

export type FeedbackCategory =
  | "General Feedback"
  | "Bug Report"
  | "Feature Request"
  | "Missing Local Event / Source"
  | "Content / Info Correction";

export const FEEDBACK_CATEGORIES: ReadonlyArray<FeedbackCategory> = [
  "General Feedback",
  "Bug Report",
  "Feature Request",
  "Missing Local Event / Source",
  "Content / Info Correction",
];

export interface AppFeedbackEntry {
  id: string;
  rating: number;
  category: FeedbackCategory;
  city: string;
  sourceUrl: string | null;
  message: string;
  createdAt: string;
}

const FEEDBACK_STORAGE_KEY = "spotin-app-feedback-v1";
const MAX_FEEDBACK_HISTORY = 50;

export function getSavedFeedbackEntries(): AppFeedbackEntry[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AppFeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackEntry(input: {
  rating: number;
  category: FeedbackCategory;
  city?: string;
  sourceUrl?: string;
  message: string;
}): AppFeedbackEntry {
  const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const cleanMessage = input.message.trim().slice(0, 1000);
  const cleanCity = (input.city ?? "").trim().slice(0, 80);
  const safeUrl = input.sourceUrl?.trim()
    ? sanitizeExternalUrl(input.sourceUrl.trim())
    : null;

  const entry: AppFeedbackEntry = {
    id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    rating: safeRating,
    category: input.category,
    city: cleanCity,
    sourceUrl: safeUrl,
    message: cleanMessage,
    createdAt: new Date().toISOString(),
  };

  const next = [entry, ...getSavedFeedbackEntries()].slice(0, MAX_FEEDBACK_HISTORY);
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
  return entry;
}

export function deleteFeedbackEntry(id: string): AppFeedbackEntry[] {
  const next = getSavedFeedbackEntries().filter((item) => item.id !== id);
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors.
  }
  return next;
}

export function formatFeedbackShareText(entry: AppFeedbackEntry): string {
  const stars = "★".repeat(entry.rating) + "☆".repeat(5 - entry.rating);
  const lines = [
    `Spotin Review & Feedback`,
    `Rating: ${stars} (${entry.rating}/5)`,
    `Category: ${entry.category}`,
  ];
  if (entry.city) lines.push(`City / Area: ${entry.city}`);
  if (entry.sourceUrl) lines.push(`Suggested Link: ${entry.sourceUrl}`);
  lines.push(`Message: ${entry.message}`);
  return lines.join("\n");
}

export interface FaqItem {
  id: string;
  category:
    | "Getting Started"
    | "Events & Live Updates"
    | "Hosting & Group Chat"
    | "Reviews & Feedback"
    | "Privacy & Safety";
  question: string;
  answer: string;
}

export const FAQ_CATEGORIES: ReadonlyArray<FaqItem["category"]> = [
  "Getting Started",
  "Events & Live Updates",
  "Hosting & Group Chat",
  "Reviews & Feedback",
  "Privacy & Safety",
];

export const SPOTIN_FAQS: ReadonlyArray<FaqItem> = [
  {
    id: "what-is-spotin",
    category: "Getting Started",
    question: "What is Spotin?",
    answer:
      "Spotin is a free, India-first entertainment and local discovery app. You can browse movies, TV series, anime, live sports scores, and real upcoming nearby events—plus rate titles, save watchlists, host public or private gatherings, and chat with approved attendees.",
  },
  {
    id: "guest-vs-account",
    category: "Getting Started",
    question: "Do I need an account to use Spotin?",
    answer:
      "No. You can tap Continue as Guest to browse everything, use live search, check sports scores, and save watchlists locally on your device. Signing in lets you publish public events live, join event group chats, and sync your watchlist across devices.",
  },
  {
    id: "is-spotin-free",
    category: "Getting Started",
    question: "Is Spotin free on both Web and Android?",
    answer:
      "Yes. Both the Spotin web app (installable as a PWA) and the native Android APK are completely free, with zero hidden paywalls and no ads.",
  },
  {
    id: "where-events-come-from",
    category: "Events & Live Updates",
    question: "Where do real nearby events come from?",
    answer:
      "Spotin pulls verified upcoming India events from open, keyless public sources—including AllEvents.in, Luma, and Techsnap—alongside community-hosted events posted directly by Spotin users. Every listing includes a clickable Source button that opens the real organizer or registration page.",
  },
  {
    id: "ten-day-window",
    category: "Events & Live Updates",
    question: "Why do synced events only show today through the next 10 days?",
    answer:
      "We keep the events feed focused on what is actually happening soon (today to the next 10 days) so your nearby view stays fast, uncluttered, and easy to scan. User-hosted events remain visible until completed.",
  },
  {
    id: "event-updates-cleanup",
    category: "Events & Live Updates",
    question: "How often do events update, and when are closed events removed?",
    answer:
      "Automated feeds sync every 2 hours during active India daytime (06:47–22:47 IST), and both the Web and Android apps also refresh live on open with a 10-minute cache. Completed events (more than 2 hours past end time) and any booking-closed, sold-out, or cancelled listings are removed automatically.",
  },
  {
    id: "local-apps-instagram",
    category: "Events & Live Updates",
    question:
      "Can Spotin include events from niche local apps, clubs, or Instagram pages?",
    answer:
      "Yes, whenever an organizer or community publishes open, public event listings with structured dates and links, Spotin pulls them with direct credit back to the original page. Login-walled pages like Instagram are never scraped—organizers or locals can post those events directly with their official link, or suggest a local community through Submit Review & Feedback.",
  },
  {
    id: "city-not-showing",
    category: "Events & Live Updates",
    question: "What if my town or smaller city has few events?",
    answer:
      "Pick any city, town, or village from the Location Picker, or turn on Use My Location to filter nearby events. Online events across India are always available, and you can also post local meetups, society events, or watch parties yourself in seconds.",
  },
  {
    id: "join-modes",
    category: "Hosting & Group Chat",
    question: "What is the difference between Direct Join and Approval Join?",
    answer:
      "Direct Join lets signed-in users tap Join Event and immediately enter the event's Group Chat. Approval Join sends a pending request to the host inside My Events → Hosted by Me, where the host can approve or decline attendees one by one before unlocking the chat and private venue details.",
  },
  {
    id: "private-events",
    category: "Hosting & Group Chat",
    question: "Are Private / Invite-Only events visible to the public?",
    answer:
      "No. Private events are hidden from public feeds, maps, and search. Only people with your invite code or shareable invite link can open and join them.",
  },
  {
    id: "event-chat-rules",
    category: "Hosting & Group Chat",
    question: "How does Event Group Chat work?",
    answer:
      "Every event has a lightweight text-only chat (500-character limit per message, rate-limited to prevent spam) visible only to the host and approved members. You can delete your own messages, and the host can remove any message in their event.",
  },
  {
    id: "watch-party",
    category: "Hosting & Group Chat",
    question: "How do I plan a Watch Party for a movie, anime, or live match?",
    answer:
      "Open any movie, series, anime, or sports match detail screen and tap Plan a Watch Party. Spotin automatically pre-fills the event title, category, official source link, and your active city so you can publish in a few taps.",
  },
  {
    id: "how-to-review",
    category: "Reviews & Feedback",
    question: "How do I review a title, event, or the Spotin app itself?",
    answer:
      "To rate or review any movie, series, anime, match, or event, open its detail card and use the 1–5 star rating and review box. To rate Spotin overall, report a bug, suggest a feature, or recommend a local community app/Instagram page, use Submit Review & Feedback in the footer (Web) or the top-right two-line menu (Android).",
  },
  {
    id: "report-issue",
    category: "Reviews & Feedback",
    question: "How do I report wrong dates, broken links, or cancelled events?",
    answer:
      "Open the listing's detail card and tap Report Issue. Choose the reason (wrong date, cancelled, broken link, duplicate, or incorrect info) so we can keep listings accurate and clean.",
  },
  {
    id: "location-privacy",
    category: "Privacy & Safety",
    question: "Does Spotin track my GPS location in the background?",
    answer:
      "Never. Spotin only checks your location when you explicitly click Use My Location. Reverse-geocoding uses OpenStreetMap Nominatim in your browser or phone, and your exact GPS coordinates are never stored on our servers.",
  },
  {
    id: "streaming-safety",
    category: "Privacy & Safety",
    question: "Does Spotin host or stream movies and live sports?",
    answer:
      "No. Spotin strictly indexes official metadata, schedules, scores, news, and verified links from open sources (TVmaze, AniList, Jikan, Kitsu, OpenStreetMap, AllEvents.in, Luma, Techsnap, and linked publishers). We never host or promote pirated streams.",
  },
  {
    id: "android-install",
    category: "Privacy & Safety",
    question: "How do I install or update the Spotin Android app?",
    answer:
      "Tap Android App in the menu or footer on the Spotin website to download the latest APK (Android 7.0+). You can also verify the published SHA-256 checksum inside the install modal before installing.",
  },
];
