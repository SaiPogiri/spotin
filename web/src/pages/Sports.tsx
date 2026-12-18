import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  ExternalLink,
  MapPin,
  Radio,
  Trophy,
} from "lucide-react";
import { account, isAppwriteConfigured } from "../lib/appwrite";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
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
  const [providerLabel, setProviderLabel] = useState("Loading fixtures...");
  const [selectedSport, setSelectedSport] = useState<SportFilter>("All");
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followedTeams, setFollowedTeams] = useState<string[]>(() =>
    readLocalFollowedTeams()
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await fetchSportsFixtures();
      if (!active) return;
      setFixtures(result.fixtures);
      setProviderLabel(result.providerLabel);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  // Load followed teams from Appwrite user preferences when signed in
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
            : `Following ${teamName} (synced to your account).`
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Fixtures &amp; Schedules
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Sports
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Track upcoming cricket, football, motorsport, and esports matchups in{" "}
            <span className="font-mono text-xs text-[var(--text)]">{timeZoneName}</span>{" "}
            with official source links and team follows.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] shrink-0">
          <Trophy className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
          <span>{providerLabel}</span>
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter sports by discipline"
          className="flex flex-wrap items-center gap-2"
        >
          {SPORT_FILTERS.map((sport) => {
            const active = selectedSport === sport;
            return (
              <button
                key={sport}
                type="button"
                onClick={() => setSelectedSport(sport)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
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
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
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
          Guest Mode saves followed teams on this device. Sign in to sync follows across
          devices.
        </p>
      )}

      {/* Fixtures Grid */}
      {visibleFixtures.length === 0 ? (
        <div className="spotin-card rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-[var(--text)]">
            {followingOnly
              ? "No fixtures match your followed teams yet."
              : "No fixtures match this sport filter."}
          </p>
          {followingOnly && (
            <button
              type="button"
              onClick={() => setFollowingOnly(false)}
              className="spotin-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Show All Fixtures
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visibleFixtures.map((fixture) => {
            const safeUrl = isSafeHttpsUrl(fixture.sourceUrl)
              ? fixture.sourceUrl
              : null;
            const homeFollowed = followedTeams.includes(fixture.homeTeam);
            const awayFollowed = followedTeams.includes(fixture.awayTeam);
            const isLive = fixture.status === "live";

            return (
              <article
                key={fixture.id}
                className="spotin-card flex flex-col justify-between rounded-2xl p-5 sm:p-6"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--muted)]">
                      {fixture.sport}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[var(--text)]">{fixture.competition}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                        isLive
                          ? "text-[var(--accent)]"
                          : fixture.status === "scheduled"
                            ? "text-[var(--accent-secondary)]"
                            : "text-[var(--muted)]"
                      }`}
                    >
                      {isLive ? (
                        <Radio className="h-3.5 w-3.5" aria-hidden={true} />
                      ) : (
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden={true} />
                      )}
                      <span>
                        {isLive
                          ? "Live"
                          : fixture.status === "scheduled"
                            ? "Scheduled"
                            : "Upcoming"}
                      </span>
                    </span>
                  </div>

                  {/* Matchup */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-display text-lg font-semibold text-[var(--text)]">
                        {fixture.homeTeam}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleFollowTeam(fixture.homeTeam)}
                        aria-pressed={homeFollowed}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          homeFollowed
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                        }`}
                      >
                        {homeFollowed ? "Following" : "Follow"}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-display text-lg font-semibold text-[var(--text)]">
                        {fixture.awayTeam}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleFollowTeam(fixture.awayTeam)}
                        aria-pressed={awayFollowed}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          awayFollowed
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                        }`}
                      >
                        {awayFollowed ? "Following" : "Follow"}
                      </button>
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
                      <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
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
                      <span>Official Match Center</span>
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
