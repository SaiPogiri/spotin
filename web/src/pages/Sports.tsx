import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Radio,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { account, isAppwriteConfigured } from "../lib/appwrite";
import { ESPORTS_OFFICIAL_HUBS, fetchSportsFixtures } from "../lib/sportsAdapter";
import { isSafeHttpsUrl } from "../lib/url";
import type { AuthUser, SportCategory, SportsFixture } from "../types/spotin";

interface SportsPageProps {
  user: AuthUser | null;
  onNotify?: (message: string) => void;
}

type SportFilter = "All" | SportCategory;

const SPORT_FILTERS: ReadonlyArray<SportFilter> = [
  "All",
  "Cricket",
  "Football",
  "F1 / Motorsport",
  "Esports",
];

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

export function SportsPage({ user, onNotify }: SportsPageProps) {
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
        await account.updatePrefs({
          ...currentPrefs,
          followedTeams: next,
        });
        onNotify?.(
          exists
            ? `Unfollowed ${teamName}.`
            : `Following ${teamName} across your devices.`
        );
        return;
      } catch {
        // Fallback to local preference storage
      }
    }

    writeLocalFollowedTeams(next);
    onNotify?.(
      exists
        ? `Unfollowed ${teamName}.`
        : `Following ${teamName} on this device.`
    );
  };

  const visibleFixtures = useMemo(() => {
    return fixtures.filter((fixture) => {
      if (selectedSport !== "All" && fixture.sport !== selectedSport) {
        return false;
      }
      if (followingOnly) {
        return (
          followedTeams.includes(fixture.homeTeam) ||
          followedTeams.includes(fixture.awayTeam)
        );
      }
      return true;
    });
  }, [fixtures, selectedSport, followingOnly, followedTeams]);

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

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Live Scores &amp; Fixtures
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Sports
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Real cricket, football, and Formula 1 scores and schedules in{" "}
            <span className="font-mono text-xs text-[var(--text)]">{timeZoneName}</span>{" "}
            with official match-center links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 active:scale-[0.97] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden={true}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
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
                className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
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
          className={`inline-flex min-h-[40px] self-start items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 sm:self-auto ${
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

      {!user && (
        <p className="text-xs text-[var(--muted)]">
          Browsing as Guest — sign in to keep followed teams saved across devices.
        </p>
      )}

      {/* Esports Official Hubs (no fake live scores) */}
      {selectedSport === "Esports" ? (
        <div className="space-y-4">
          <div className="spotin-card rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-[var(--text)]">
              Official Esports Schedules
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Esports live feeds aren&apos;t connected right now, so instead of showing
              outdated numbers, jump straight to the official tournament calendars below.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {ESPORTS_OFFICIAL_HUBS.map((hub) => (
              <a
                key={hub.id}
                href={hub.url}
                target="_blank"
                rel="noopener noreferrer"
                className="spotin-card flex flex-col justify-between rounded-2xl p-5 transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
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
            ))}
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
              : "No live or scheduled matches returned right now."}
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
            const safeUrl = isSafeHttpsUrl(fixture.sourceUrl)
              ? fixture.sourceUrl
              : null;
            const homeFollowed = followedTeams.includes(fixture.homeTeam);
            const awayFollowed = followedTeams.includes(fixture.awayTeam);
            const isLive = fixture.status === "live";
            const isCompleted = fixture.status === "completed";
            const showAwayFollow =
              fixture.sport !== "F1 / Motorsport";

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

                  {/* Matchup */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-display text-base font-semibold text-[var(--text)] sm:text-lg">
                        {fixture.homeTeam}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleFollowTeam(fixture.homeTeam)}
                        aria-pressed={homeFollowed}
                        className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors active:scale-[0.97] whitespace-nowrap shrink-0 ${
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
                          className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors active:scale-[0.97] whitespace-nowrap shrink-0 ${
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

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs">
                  <span className="text-[var(--muted)]">
                    Source: {fixture.sourceName}
                  </span>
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
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default SportsPage;
