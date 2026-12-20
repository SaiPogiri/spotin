import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Plus,
  Radio,
  RefreshCw,
  Share2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { DetailModalItem } from "../components/DetailModal";
import { EventMap } from "../components/EventMap";
import { VerificationBadge } from "../components/VerificationBadge";
import { account, isAppwriteConfigured } from "../lib/appwrite";
import { formatLocalCurrency } from "../lib/currency";
import { getAllRsvps } from "../lib/data/SpotinDataAdapter";
import {
  type Coordinates,
  clearSessionLocation,
  formatDistanceKm,
  haversineDistanceKm,
  loadSessionLocation,
  resolveItemCoordinates,
  saveSessionLocation,
} from "../lib/geo";
import { ESPORTS_OFFICIAL_HUBS, fetchSportsFixtures } from "../lib/sportsAdapter";
import {
  buildGoogleMapsDirectionsUrl,
  formatDateTime,
  sanitizeExternalUrl,
  shareSpotinItem,
} from "../lib/url";
import type {
  AuthUser,
  LocalEventRow,
  SportCategory,
  SportsFixture,
} from "../types/spotin";

interface SportsPageProps {
  user: AuthUser | null;
  events?: LocalEventRow[];
  onOpenDetail?: (item: DetailModalItem) => void;
  onHostSportsEvent?: () => void;
  onNotify?: (message: string) => void;
}

type SportsTab = "online" | "nearby";
type SportFilter = "All" | SportCategory;

const SPORT_FILTERS: ReadonlyArray<SportFilter> = [
  "All",
  "Cricket",
  "Football",
  "F1 / Motorsport",
  "Esports",
];

const CITY_PILLS = ["All Cities", "Visakhapatnam", "Hyderabad", "Bengaluru"] as const;
const FOLLOWED_TEAMS_KEY = "spotin-followed-teams";

function readLocalFollowedTeams(): string[] {
  try {
    const raw = localStorage.getItem(FOLLOWED_TEAMS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function writeLocalFollowedTeams(teams: string[]): void {
  try {
    localStorage.setItem(FOLLOWED_TEAMS_KEY, JSON.stringify(teams));
  } catch {
    // Ignore restricted storage errors
  }
}

function formatLocalFixtureTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Time TBA";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function SportsPage({
  user,
  events = [],
  onOpenDetail,
  onHostSportsEvent,
  onNotify,
}: SportsPageProps) {
  const [activeTab, setActiveTab] = useState<SportsTab>("online");
  const [fixtures, setFixtures] = useState<SportsFixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [providerLabel, setProviderLabel] = useState("Loading live scores...");
  const [fetchedAtIso, setFetchedAtIso] = useState<string | null>(null);
  const [selectedSport, setSelectedSport] = useState<SportFilter>("All");
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followedTeams, setFollowedTeams] = useState<string[]>(() =>
    readLocalFollowedTeams()
  );

  // Nearby sports events state
  const [selectedCity, setSelectedCity] = useState<string>("All Cities");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [userLocation, setUserLocation] = useState<Coordinates | null>(() =>
    loadSessionLocation()
  );
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const rsvpMap = useMemo(() => getAllRsvps(), [activeTab]);

  const loadFixtures = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await fetchSportsFixtures({ forceRefresh });
      setFixtures(result.fixtures);
      setProviderLabel(result.providerLabel);
      setFetchedAtIso(result.fetchedAtIso);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFixtures(false);
  }, [loadFixtures]);

  useEffect(() => {
    if (!user) {
      setFollowedTeams(readLocalFollowedTeams());
      return;
    }
    const prefs = user.prefs as Record<string, unknown> | undefined;
    const remoteTeams = prefs?.followedTeams;
    if (Array.isArray(remoteTeams)) {
      const clean = remoteTeams.filter((t): t is string => typeof t === "string");
      setFollowedTeams(clean);
    }
  }, [user]);

  const toggleFollowTeam = async (teamName: string) => {
    const exists = followedTeams.includes(teamName);
    const next = exists
      ? followedTeams.filter((t) => t !== teamName)
      : [...followedTeams, teamName];
    setFollowedTeams(next);

    if (user && isAppwriteConfigured) {
      try {
        const currentPrefs = (user.prefs ?? {}) as Record<string, unknown>;
        await account.updatePrefs({ ...currentPrefs, followedTeams: next });
        onNotify?.(
          exists
            ? `Unfollowed ${teamName}.`
            : `Following ${teamName} across your devices.`
        );
        return;
      } catch {
        // Store locally if cloud update unavailable
      }
    }

    writeLocalFollowedTeams(next);
    onNotify?.(
      exists ? `Unfollowed ${teamName}.` : `Following ${teamName} on this device.`
    );
  };

  const handleRequestLocation = () => {
    if (!("geolocation" in navigator)) {
      setLocationNote("Location is unavailable here. Pick a city pill instead.");
      return;
    }
    setLocating(true);
    setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setLocating(false);
        setUserLocation(coords);
        saveSessionLocation(coords);
        setSelectedCity("All Cities");
        setLocationNote("Sorted nearest first for this session only.");
      },
      () => {
        setLocating(false);
        setLocationNote("Location permission denied. Pick a city pill to browse.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    clearSessionLocation();
    setLocationNote("Location cleared.");
  };

  const visibleFixtures = useMemo(() => {
    return fixtures.filter((fixture) => {
      if (selectedSport !== "All" && fixture.sport !== selectedSport) return false;
      if (followingOnly) {
        return (
          followedTeams.includes(fixture.homeTeam) ||
          followedTeams.includes(fixture.awayTeam)
        );
      }
      return true;
    });
  }, [fixtures, selectedSport, followingOnly, followedTeams]);

  const localSportsEvents = useMemo(() => {
    const seenKeys = new Set<string>();
    const filtered = events.filter((evt) => {
      const cat = evt.category.toLowerCase();
      const title = evt.title.toLowerCase();
      const isSportsScreening =
        /(cricket|football|soccer|match|ipl|f1|formula|world cup|premier league).{0,24}screening|screening.{0,24}(cricket|football|soccer|match|ipl|f1|live)/i.test(
          title
        );
      const isSports =
        cat.includes("sport") ||
        cat.includes("turf") ||
        /cricket|football|futsal|badminton|pickleball|marathon|\b5k\b|\b10k\b|cycling|\brun\b/i.test(
          title
        ) ||
        isSportsScreening;
      if (!isSports) return false;
      if (
        selectedCity !== "All Cities" &&
        evt.city.toLowerCase() !== selectedCity.toLowerCase()
      ) {
        return false;
      }
      const dedupeKey = `${evt.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}::${evt.city.toLowerCase().trim()}`;
      if (seenKeys.has(dedupeKey)) return false;
      seenKeys.add(dedupeKey);
      return true;
    });

    return filtered
      .map((evt) => {
        const coords = resolveItemCoordinates(evt.city, evt.lat, evt.lng);
        const distanceKm =
          userLocation && coords ? haversineDistanceKm(userLocation, coords) : null;
        return { evt, distanceKm };
      })
      .sort((a, b) => {
        if (userLocation) {
          return (
            (a.distanceKm ?? Number.MAX_SAFE_INTEGER) -
            (b.distanceKm ?? Number.MAX_SAFE_INTEGER)
          );
        }
        return (
          new Date(a.evt.start_date).getTime() - new Date(b.evt.start_date).getTime()
        );
      });
  }, [events, selectedCity, userLocation]);

  const timeZoneName = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "Local Time";
    }
  }, []);

  const updatedLabel = useMemo(() => {
    if (!fetchedAtIso) return null;
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(fetchedAtIso));
    } catch {
      return null;
    }
  }, [fetchedAtIso]);

  const handleShare = async (id: string, title: string, text?: string) => {
    const result = await shareSpotinItem({ id, title, text });
    if (result === "shared") onNotify?.("Shared!");
    else if (result === "copied") onNotify?.("Share link copied.");
    else onNotify?.("Could not share right now.");
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Live Matches &amp; Local Play
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Sports
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Follow live cricket, football, and Formula 1 in{" "}
            <span className="font-mono text-xs text-[var(--text)]">{timeZoneName}</span>{" "}
            or join local tournaments, runs, and screening nights nearby.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onHostSportsEvent && (
            <button
              type="button"
              onClick={onHostSportsEvent}
              className="spotin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden={true} />
              <span>Host a Sports Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Unified Tabs */}
      <div
        role="tablist"
        aria-label="Sports views"
        className="inline-flex w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "online"}
          onClick={() => setActiveTab("online")}
          className={`flex-1 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all sm:flex-none whitespace-nowrap ${
            activeTab === "online"
              ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          Live &amp; Online
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "nearby"}
          onClick={() => setActiveTab("nearby")}
          className={`flex-1 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all sm:flex-none whitespace-nowrap ${
            activeTab === "nearby"
              ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          Nearby Sports Events ({localSportsEvents.length})
        </button>
      </div>

      {activeTab === "online" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Trophy className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
              <span>
                {providerLabel}
                {updatedLabel ? ` · Updated ${updatedLabel}` : ""}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void loadFixtures(true)}
              disabled={refreshing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden={true}
              />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filter sports by discipline"
              className="no-scrollbar momentum-scroll -mx-3.5 flex items-center gap-2 overflow-x-auto px-3.5 sm:mx-0 sm:flex-wrap sm:px-0"
            >
              {SPORT_FILTERS.map((sport) => {
                const active = selectedSport === sport;
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => setSelectedSport(sport)}
                    className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                    }`}
                  >
                    {sport}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={followingOnly}
              onClick={() => setFollowingOnly((prev) => !prev)}
              className={`inline-flex min-h-[40px] self-start items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 sm:self-auto ${
                followingOnly
                  ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/18 text-[var(--text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              {followingOnly ? (
                <BellRing className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
              ) : (
                <Bell className="h-3.5 w-3.5" aria-hidden={true} />
              )}
              <span>Following ({followedTeams.length})</span>
            </button>
          </div>

          {selectedSport === "Esports" ? (
            <div className="space-y-4">
              <div className="spotin-card rounded-2xl p-5 sm:p-6">
                <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                  Official Esports Schedules
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  Jump directly to the official tournament calendars below for live bracket updates.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {ESPORTS_OFFICIAL_HUBS.map((hub) => {
                  const safeHubUrl = sanitizeExternalUrl(hub.url);
                  if (!safeHubUrl) return null;
                  return (
                    <a
                      key={hub.id}
                      href={safeHubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="spotin-card flex flex-col justify-between rounded-2xl p-5 transition-transform hover:-translate-y-0.5"
                    >
                      <div>
                        <h3 className="font-display text-base font-semibold text-[var(--text)]">
                          {hub.name}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--muted)]">{hub.subtitle}</p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                        <span>Open Schedule</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          ) : loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="h-48 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
                />
              ))}
            </div>
          ) : visibleFixtures.length === 0 ? (
            <div className="spotin-card rounded-2xl p-8 text-center">
              <p className="text-sm font-medium text-[var(--text)]">
                {followingOnly
                  ? "No current fixtures match your followed teams yet."
                  : "No live or scheduled matches available right now."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                {followingOnly && (
                  <button
                    type="button"
                    onClick={() => setFollowingOnly(false)}
                    className="spotin-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Show All Fixtures
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadFixtures(true)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)]"
                >
                  Try Again
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 sm:gap-5">
              {visibleFixtures.map((fixture) => {
                const safeUrl = sanitizeExternalUrl(fixture.sourceUrl);
                const homeFollowed = followedTeams.includes(fixture.homeTeam);
                const awayFollowed = followedTeams.includes(fixture.awayTeam);
                const isLive = fixture.status === "live";
                const isCompleted = fixture.status === "completed";
                const showAwayFollow = fixture.sport !== "F1 / Motorsport";

                return (
                  <article
                    key={fixture.id}
                    className="spotin-card flex flex-col justify-between rounded-2xl p-4 sm:p-6"
                  >
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate text-[var(--muted)]">
                          {fixture.sport}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[var(--text)]">{fixture.competition}</span>
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                            isLive
                              ? "text-[var(--accent)]"
                              : isCompleted
                                ? "text-emerald-600 dark:text-emerald-400"
                                : fixture.status === "scheduled"
                                  ? "text-[var(--accent-secondary)]"
                                  : "text-[var(--muted)]"
                          }`}
                        >
                          {isLive ? (
                            <Radio className="h-3.5 w-3.5 spotin-live-dot" aria-hidden={true} />
                          ) : isCompleted ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                          ) : (
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden={true} />
                          )}
                          <span>
                            {isLive
                              ? "Live"
                              : isCompleted
                                ? "Final"
                                : fixture.status === "scheduled"
                                  ? "Scheduled"
                                  : "Upcoming"}
                          </span>
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-display text-base font-semibold text-[var(--text)] sm:text-lg">
                            {fixture.homeTeam}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleFollowTeam(fixture.homeTeam)}
                            aria-pressed={homeFollowed}
                            className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              homeFollowed
                                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                            }`}
                          >
                            {homeFollowed ? "Following" : "Follow"}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <span className="font-display text-base font-semibold text-[var(--text)] sm:text-lg">
                            {fixture.awayTeam}
                          </span>
                          {showAwayFollow && (
                            <button
                              type="button"
                              onClick={() => void toggleFollowTeam(fixture.awayTeam)}
                              aria-pressed={awayFollowed}
                              className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                awayFollowed
                                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                                  : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                              }`}
                            >
                              {awayFollowed ? "Following" : "Follow"}
                            </button>
                          )}
                        </div>

                        {fixture.scoreLabel && (
                          <p className="font-mono text-xs font-medium tabular-nums text-[var(--accent)]">
                            {fixture.scoreLabel}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                        <span className="font-mono tabular-nums text-[var(--text)]">
                          {formatLocalFixtureTime(fixture.startTimeIso)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden={true} />
                          <span>{fixture.venue}</span>
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-soft)] transition-colors hover:border-[var(--accent)]/50"
                        >
                          <span>{fixture.sourceName}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden={true} />
                        </a>
                      ) : (
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] text-[var(--muted)]">
                          {fixture.sourceName}
                        </span>
                      )}
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            void handleShare(
                              fixture.id,
                              `${fixture.homeTeam} vs ${fixture.awayTeam}`,
                              fixture.competition
                            )
                          }
                          className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Share</span>
                        </button>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Match Center</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                          </a>
                        ) : (
                          <span className="text-[11px] text-[var(--muted)]">
                            Details from Spotin feed
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Local Sports Controls */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {CITY_PILLS.map((city) => {
                const active = selectedCity === city;
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setSelectedCity(city)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {userLocation ? (
                <button
                  type="button"
                  onClick={handleClearLocation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <X className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Clear Location</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>{locating ? "Locating..." : "Use My Location"}</span>
                </button>
              )}

              <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    viewMode === "list"
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    viewMode === "map"
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Map</span>
                </button>
              </div>
            </div>
          </div>

          {locationNote && (
            <p role="status" className="text-xs text-[var(--muted)]">
              {locationNote}
            </p>
          )}

          {viewMode === "map" ? (
            <EventMap
              items={localSportsEvents.map(({ evt }) => ({ kind: "event", data: evt }))}
              heightClass="h-[460px]"
              selectedCity={selectedCity !== "All Cities" ? selectedCity : undefined}
              onSelectItem={(pin) => onOpenDetail?.(pin)}
            />
          ) : localSportsEvents.length === 0 ? (
            <div className="spotin-card rounded-2xl p-10 text-center space-y-3">
              <p className="font-display text-xl font-semibold text-[var(--text)]">
                No local sports events in this city yet
              </p>
              <p className="mx-auto max-w-md text-sm text-[var(--muted)]">
                Hosting a box cricket cup, 5K run, badminton open, or match screening?
                List it free in under a minute.
              </p>
              {onHostSportsEvent && (
                <button
                  type="button"
                  onClick={onHostSportsEvent}
                  className="spotin-btn-primary mt-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  + Host a Sports Event
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {localSportsEvents.map(({ evt, distanceKm }) => {
                const rsvp = rsvpMap[evt.$id];
                const goingCount =
                  (evt.base_going_count ?? 12) + (rsvp?.status === "going" ? 1 : 0);
                const mapsUrl = buildGoogleMapsDirectionsUrl(
                  evt.address
                    ? `${evt.venue}, ${evt.address}, ${evt.city}`
                    : `${evt.venue}, ${evt.city}`,
                  evt.lat,
                  evt.lng
                );
                return (
                  <article
                    key={evt.$id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenDetail?.({ kind: "event", data: evt })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail?.({ kind: "event", data: evt });
                      }
                    }}
                    className="spotin-card flex cursor-pointer flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          <span>{evt.city}</span>
                          {evt.is_verified_host && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-500">
                              <BadgeCheck className="h-3.5 w-3.5" aria-hidden={true} />
                              <span>Verified Host</span>
                            </span>
                          )}
                        </span>
                        <VerificationBadge status={evt.verification_status} />
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-semibold text-[var(--text)]">
                          {evt.title}
                        </h3>
                        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[var(--muted)]">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                            aria-hidden={true}
                          />
                          <span>
                            {evt.venue}
                            {evt.address ? ` — ${evt.address}` : ""}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[var(--muted)]">
                        <span className="text-[var(--text)]">
                          {formatDateTime(evt.start_date)}
                        </span>
                        {distanceKm !== null && (
                          <span className="font-semibold text-[var(--accent)]">
                            {formatDistanceKm(distanceKm)}
                          </span>
                        )}
                        <span className="font-semibold text-[var(--text)]">
                          {typeof evt.entry_fee === "number"
                            ? evt.entry_fee === 0
                              ? "Free entry"
                              : formatLocalCurrency(evt.entry_fee, evt.city)
                            : "Free / TBA"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                        <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                        <span>
                          {goingCount} going
                          {rsvp?.status === "going" ? " (incl. you)" : ""}
                        </span>
                      </span>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleShare(evt.$id, evt.title, `${evt.venue}, ${evt.city}`);
                          }}
                          className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Share</span>
                        </button>
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
                        >
                          <Navigation className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Get Directions</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SportsPage;
