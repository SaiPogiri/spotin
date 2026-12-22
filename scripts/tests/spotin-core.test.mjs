import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import {
  RETENTION_LIMITS,
  inferLanguageFromText,
  isClosedOrCancelledEvent,
  isWithinEventWindow,
  normalizeTitleKey,
  stripTrackingParams,
  toSafeHttpsUrl,
} from "../lib/validators.mjs";

describe("toSafeHttpsUrl & stripTrackingParams", () => {
  it("keeps clean HTTPS URLs and removes tracking params", () => {
    const cleaned = toSafeHttpsUrl(
      "https://example.com/events/hyderabad?id=42&utm_source=ig&fbclid=abc123&gclid=xyz&keep=yes"
    );
    assert.equal(cleaned, "https://example.com/events/hyderabad?id=42&keep=yes");
  });

  it("rejects non-HTTPS schemes and malformed URLs", () => {
    assert.equal(toSafeHttpsUrl("http://example.com/page"), null);
    assert.equal(toSafeHttpsUrl("javascript:alert(1)"), null);
    assert.equal(toSafeHttpsUrl("data:text/html,<h1>x</h1>"), null);
    assert.equal(toSafeHttpsUrl("not-a-url"), null);
    assert.equal(toSafeHttpsUrl(""), null);
  });

  it("blocks shorteners and Google redirect wrapper URLs", () => {
    assert.equal(toSafeHttpsUrl("https://bit.ly/3abc"), null);
    assert.equal(toSafeHttpsUrl("https://t.co/xyz"), null);
    assert.equal(toSafeHttpsUrl("https://l.instagram.com/?u=https://example.com"), null);
    assert.equal(toSafeHttpsUrl("https://www.google.com/url?q=https://example.com"), null);
  });

  it("strips tracking params directly from a URL object", () => {
    const u = new URL("https://spotin.example/show?a=1&utm_campaign=fall&mc_eid=99&igshid=77");
    stripTrackingParams(u);
    assert.equal(u.toString(), "https://spotin.example/show?a=1");
  });
});

describe("isClosedOrCancelledEvent", () => {
  it("detects closed, cancelled, and sold-out titles", () => {
    assert.equal(isClosedOrCancelledEvent("Hyderabad Anime Fest - Sold Out"), true);
    assert.equal(isClosedOrCancelledEvent("Stand-up Night (Bookings Closed)"), true);
    assert.equal(isClosedOrCancelledEvent("Tech Meetup — Cancelled"), true);
    assert.equal(isClosedOrCancelledEvent("Indie Screening", "booking_closed"), true);
    assert.equal(isClosedOrCancelledEvent("Live Concert", "https://schema.org/EventCancelled"), true);
  });

  it("keeps active upcoming events", () => {
    assert.equal(isClosedOrCancelledEvent("Bengaluru Indie Film Night", "source_verified"), false);
    assert.equal(isClosedOrCancelledEvent("Open Mic at Jubilee Hills", ""), false);
  });
});

describe("isWithinEventWindow", () => {
  const now = Date.parse("2026-05-10T10:00:00.000Z");
  const cutoff = now - 2 * 60 * 60 * 1000;
  const maxFuture = now + 10 * 24 * 60 * 60 * 1000;

  it("accepts ongoing and near-future events", () => {
    assert.equal(
      isWithinEventWindow("2026-05-10T09:00:00.000Z", "2026-05-10T12:00:00.000Z", cutoff, maxFuture),
      true
    );
    assert.equal(
      isWithinEventWindow("2026-05-15T14:00:00.000Z", "2026-05-15T17:00:00.000Z", cutoff, maxFuture),
      true
    );
  });

  it("rejects completed past events, far-future events, and invalid dates", () => {
    assert.equal(
      isWithinEventWindow("2026-05-10T03:00:00.000Z", "2026-05-10T06:00:00.000Z", cutoff, maxFuture),
      false
    );
    assert.equal(
      isWithinEventWindow("2026-06-25T14:00:00.000Z", "2026-06-25T17:00:00.000Z", cutoff, maxFuture),
      false
    );
    assert.equal(isWithinEventWindow("invalid-date", "", cutoff, maxFuture), false);
  });
});

describe("normalizeTitleKey & inferLanguageFromText", () => {
  it("normalizes punctuation and case consistently", () => {
    assert.equal(normalizeTitleKey("Kalki 2898 AD! — (Teaser)"), "kalki 2898 ad teaser");
  });

  it("infers Indian regional and East Asian languages with safe fallback", () => {
    assert.equal(inferLanguageFromText("Big Tollywood release hits theatres"), "Telugu");
    assert.equal(inferLanguageFromText("New Tamil thriller announced"), "Tamil");
    assert.equal(inferLanguageFromText("Bollywood weekend roundup"), "Hindi");
    assert.equal(inferLanguageFromText("Malayalam drama premieres"), "Malayalam");
    assert.equal(inferLanguageFromText("Seasonal anime simulcast schedule"), "Japanese");
    assert.equal(inferLanguageFromText("Generic global festival news", "English"), "English");
    assert.equal(inferLanguageFromText("Unknown entry"), null);
  });
});

describe("RETENTION_LIMITS single source of truth", () => {
  it("enforces positive free-tier retention caps and windows", () => {
    assert.equal(RETENTION_LIMITS.expiredEventsGraceHours, 2);
    assert.equal(RETENTION_LIMITS.upcomingEventsWindowDays, 10);
    assert.equal(RETENTION_LIMITS.maxLocalEventsRows, 180);
    assert.equal(RETENTION_LIMITS.maxEntertainmentRows, 220);
    assert.equal(RETENTION_LIMITS.maxNewsRows, 120);
    assert.equal(RETENTION_LIMITS.maxNewsAgeDays, 14);
  });

  it("is wired directly into cleanup-db.mjs", () => {
    const cleanupSrc = fs.readFileSync(new URL("../cleanup-db.mjs", import.meta.url), "utf8");
    assert.match(cleanupSrc, /import\s*\{\s*RETENTION_LIMITS\s*\}\s*from\s*["']\.\/lib\/validators\.mjs["']/);
    assert.match(cleanupSrc, /export const RETENTION_POLICY = RETENTION_LIMITS/);
  });
});
