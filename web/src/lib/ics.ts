/**
 * Zero-dependency RFC 5545 (.ics) calendar export helper for Spotin.
 * Works with Apple Calendar, Outlook, Google Calendar, and mobile OS importers.
 */

export interface SpotinIcsEventInput {
  id: string;
  title: string;
  startDate: string;
  endDate?: string | null;
  description?: string;
  location?: string;
  url?: string | null;
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function formatIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function parseDateSafe(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T12:00:00.000Z`
    : trimmed;
  const parsed = new Date(normalized);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function safeFileSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "spotin-event";
}

/**
 * Generates an RFC 5545 compliant VCALENDAR string for a single event.
 * Returns null if startDate cannot be parsed.
 */
export function buildEventIcs(input: SpotinIcsEventInput): string | null {
  const start = parseDateSafe(input.startDate);
  if (!start) return null;
  const parsedEnd = parseDateSafe(input.endDate);
  const end =
    parsedEnd && parsedEnd.getTime() > start.getTime()
      ? parsedEnd
      : new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const safeUid = `${String(input.id || "event").replace(/[^a-zA-Z0-9_-]/g, "")}@spotin`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Spotin//Events Calendar Export//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeUid}`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(input.title.slice(0, 200))}`,
  ];

  if (input.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(input.description.slice(0, 900))}`);
  }
  if (input.location) {
    lines.push(`LOCATION:${escapeIcsText(input.location.slice(0, 240))}`);
  }
  if (input.url && input.url.startsWith("https://")) {
    lines.push(`URL:${input.url.slice(0, 400)}`);
  }

  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Triggers a client-side .ics file download. Returns true on success.
 */
export function downloadEventIcs(input: SpotinIcsEventInput): boolean {
  const ics = buildEventIcs(input);
  if (!ics || typeof document === "undefined") return false;
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `${safeFileSlug(input.title)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return true;
}
