import { isSafeHttpsUrl } from "./url";
import type { SportsFixture } from "../types/spotin";

export interface SportsAdapterResult {
  fixtures: SportsFixture[];
  mode: "live" | "unavailable";
  providerLabel: string;
  fetchedAtIso: string;
}

export const ESPORTS_OFFICIAL_HUBS: ReadonlyArray<{
  id: string;
  name: string;
  subtitle: string;
  url: string;
}> = [
  {
    id: "vct",
    name: "VALORANT Esports",
    subtitle: "Official VCT schedules & brackets",
    url: "https://valorantesports.com/schedule",
  },
  {
    id: "hltv",
    name: "HLTV (CS2)",
    subtitle: "Live Counter-Strike 2 match calendar",
    url: "https://www.hltv.org/matches",
  },
  {
    id: "lol",
    name: "LoL Esports",
    subtitle: "League of Legends global fixtures",
    url: "https://lolesports.com/schedule",
  },
];

// Kept empty so no fake live matches are ever shown when offline.
export const CURATED_SPORTS_FIXTURES: ReadonlyArray<SportsFixture> = [];

const CACHE_TTL_MS = 120_000;
let cachedResult: { timestamp: number; result: SportsAdapterResult } | null = null;

function safeUrl(raw: unknown, fallback: string): string {
  if (typeof raw === "string" && isSafeHttpsUrl(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function mapStateToStatus(
  stateRaw: unknown,
  dateIso: string
): SportsFixture["status"] {
  const state = typeof stateRaw === "string" ? stateRaw.toLowerCase() : "";
  if (state === "in") return "live";
  if (state === "post") return "completed";
  const timeMs = new Date(dateIso).getTime();
  if (Number.isFinite(timeMs)) {
    const diffHours = (timeMs - Date.now()) / 3_600_000;
    if (diffHours <= 24 && diffHours >= -6) return "scheduled";
  }
  return "upcoming";
}

interface EspnCricketCompetitor {
  name?: string;
  shortDisplayName?: string;
  displayName?: string;
  score?: string;
}

interface EspnCricketEvent {
  id?: string;
  name?: string;
  shortName?: string;
  date?: string;
  status?: string;
  summary?: string;
  fullStatus?: {
    type?: {
      state?: string;
      shortDetail?: string;
      detail?: string;
      description?: string;
    };
  };
  link?: string;
  location?: string;
  competitors?: EspnCricketCompetitor[];
}

interface EspnCricketLeague {
  name?: string;
  shortName?: string;
  events?: EspnCricketEvent[];
}

function scoreCricketPriority(leagueName: string, homeName: string, awayName: string, status: SportsFixture["status"]): number {
  const combined = `${leagueName} ${homeName} ${awayName}`.toLowerCase();
  let score = 0;
  if (status === "live") score += 1000;
  else if (status === "scheduled") score += 400;
  else if (status === "upcoming") score += 200;

  if (/\bindia\b/.test(combined) && !/\b(a|u19|legends|street|vijay hazare|ranji|syed mushtaq|duleep)\b/.test(combined)) {
    score += 500;
  } else if (/\bindia\b/.test(combined)) {
    score += 220;
  }
  if (/\b(icc|world cup|champions trophy|ipl|wpl|asia cup|sri lanka|australia|england|south africa|pakistan|new zealand|west indies|bangladesh|afghanistan)\b/.test(combined)) {
    score += 180;
  }
  if (/\b(bbl|big bash|psl|cpl|sa20|ilt20|vijay hazare|ranji)\b/.test(combined)) {
    score += 80;
  }
  // Slightly deprioritize minor domestic 3-day/4-day club leagues
  if (/\b(logan cup|csa 3-day|major league 4-day|silver league|bhutan|thailand)\b/.test(combined)) {
    score -= 120;
  }
  return score;
}

async function fetchCricketFixtures(): Promise<SportsFixture[]> {
  try {
    const res = await fetch(
      "https://site.web.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=in&lang=en",
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      sports?: Array<{ leagues?: EspnCricketLeague[] }>;
    };
    const leagues = json.sports?.[0]?.leagues ?? [];
    const candidates: Array<{ fixture: SportsFixture; priority: number }> = [];
    const seenIds = new Set<string>();

    for (const league of leagues) {
      const leagueLabel = league.shortName || league.name || "Cricket";
      for (const ev of league.events ?? []) {
        if (!ev?.id || !ev.date || seenIds.has(ev.id)) continue;
        const comps = ev.competitors ?? [];
        if (comps.length < 2) continue;

        const homeComp = comps[0];
        const awayComp = comps[1];
        if (!homeComp || !awayComp) continue;
        seenIds.add(ev.id);

        const homeName =
          homeComp.displayName || homeComp.name || homeComp.shortDisplayName || "Team A";
        const awayName =
          awayComp.displayName || awayComp.name || awayComp.shortDisplayName || "Team B";
        const scoreParts = comps
          .slice(0, 2)
          .filter((c) => c.score && c.score.trim().length > 0)
          .map((c) => `${c.shortDisplayName || c.name}: ${c.score}`);
        const rawState = ev.fullStatus?.type?.state || ev.status;
        const status = mapStateToStatus(rawState, ev.date);
        const summary =
          ev.fullStatus?.type?.shortDetail?.trim() ||
          ev.summary?.trim() ||
          ev.fullStatus?.type?.description?.trim();
        const scoreLabel =
          scoreParts.length > 0
            ? `${summary ? `${summary} · ` : ""}${scoreParts.join("  |  ")}`
            : summary || undefined;

        const fixture: SportsFixture = {
          id: `cric_${ev.id}`,
          sport: "Cricket",
          competition: leagueLabel,
          homeTeam: homeName,
          awayTeam: awayName,
          status,
          scoreLabel,
          startTimeIso: ev.date,
          venue: ev.location || "Match Venue",
          sourceName: "ESPNcricinfo",
          sourceUrl: safeUrl(ev.link, "https://www.espncricinfo.com/live-cricket-score"),
        };

        candidates.push({
          fixture,
          priority: scoreCricketPriority(leagueLabel, homeName, awayName, status),
        });
      }
    }

    return candidates
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 18)
      .map((entry) => entry.fixture);
  } catch {
    return [];
  }
}

interface EspnSoccerCompetitor {
  homeAway?: string;
  score?: string;
  team?: {
    shortDisplayName?: string;
    displayName?: string;
  };
}

interface EspnSoccerEvent {
  id?: string;
  date?: string;
  status?: {
    type?: {
      state?: string;
      shortDetail?: string;
    };
  };
  links?: Array<{ href?: string }>;
  competitions?: Array<{
    venue?: { fullName?: string };
    competitors?: EspnSoccerCompetitor[];
  }>;
}

async function fetchSoccerLeagueFixtures(
  leagueSlug: string,
  leagueLabel: string,
  fallbackUrl: string,
  maxItems: number
): Promise<SportsFixture[]> {
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/scoreboard`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { events?: EspnSoccerEvent[] };
    const events = json.events ?? [];
    const fixtures: SportsFixture[] = [];

    for (const ev of events) {
      if (fixtures.length >= maxItems) break;
      const comp = ev.competitions?.[0];
      const comps = comp?.competitors ?? [];
      if (!ev.id || !ev.date || comps.length < 2) continue;

      const home = comps.find((c) => c.homeAway === "home") ?? comps[0];
      const away = comps.find((c) => c.homeAway === "away") ?? comps[1];
      if (!home || !away) continue;
      const homeName = home.team?.shortDisplayName || home.team?.displayName || "Home";
      const awayName = away.team?.shortDisplayName || away.team?.displayName || "Away";
      const state = ev.status?.type?.state;
      const status = mapStateToStatus(state, ev.date);
      const detail = ev.status?.type?.shortDetail?.trim();

      let scoreLabel: string | undefined;
      if (status === "live" || status === "completed") {
        const hScore = home.score ?? "0";
        const aScore = away.score ?? "0";
        scoreLabel = `${homeName} ${hScore} – ${aScore} ${awayName}${detail ? ` (${detail})` : ""}`;
      }

      fixtures.push({
        id: `soc_${leagueSlug}_${ev.id}`,
        sport: "Football",
        competition: leagueLabel,
        homeTeam: homeName,
        awayTeam: awayName,
        status,
        scoreLabel,
        startTimeIso: ev.date,
        venue: comp?.venue?.fullName || "Stadium",
        sourceName: "ESPN Football",
        sourceUrl: safeUrl(ev.links?.[0]?.href, fallbackUrl),
      });
    }

    return fixtures;
  } catch {
    return [];
  }
}

interface EspnF1Event {
  id?: string;
  name?: string;
  date?: string;
  status?: {
    type?: {
      state?: string;
      shortDetail?: string;
    };
  };
  circuit?: { fullName?: string };
  season?: { year?: number };
  links?: Array<{ href?: string }>;
}

async function fetchF1Fixtures(): Promise<SportsFixture[]> {
  try {
    const res = await fetch(
      "https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard",
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { events?: EspnF1Event[] };
    const events = json.events ?? [];
    const fixtures: SportsFixture[] = [];

    for (const ev of events.slice(0, 3)) {
      if (!ev.id || !ev.date || !ev.name) continue;
      const status = mapStateToStatus(ev.status?.type?.state, ev.date);
      const seasonYear = ev.season?.year ?? new Date(ev.date).getUTCFullYear();
      const detail = ev.status?.type?.shortDetail?.trim();

      fixtures.push({
        id: `f1_${ev.id}`,
        sport: "F1 / Motorsport",
        competition: `Formula 1 · ${seasonYear} Season`,
        homeTeam: ev.name,
        awayTeam: status === "completed" ? "Race Result" : "Grand Prix Weekend",
        status,
        scoreLabel:
          status === "completed"
            ? detail || "Completed"
            : status === "live"
              ? detail || "Session Live"
              : undefined,
        startTimeIso: ev.date,
        venue: ev.circuit?.fullName || "Grand Prix Circuit",
        sourceName: "Formula 1",
        sourceUrl: safeUrl(ev.links?.[0]?.href, "https://www.formula1.com/en/racing"),
      });
    }

    return fixtures;
  } catch {
    return [];
  }
}

const STATUS_PRIORITY: Record<SportsFixture["status"], number> = {
  live: 0,
  scheduled: 1,
  upcoming: 2,
  completed: 3,
};

export async function fetchSportsFixtures(
  options?: { forceRefresh?: boolean }
): Promise<SportsAdapterResult> {
  if (
    !options?.forceRefresh &&
    cachedResult &&
    Date.now() - cachedResult.timestamp < CACHE_TTL_MS
  ) {
    return cachedResult.result;
  }

  const [cricket, epl, laliga, ucl, f1] = await Promise.all([
    fetchCricketFixtures(),
    fetchSoccerLeagueFixtures(
      "eng.1",
      "Premier League",
      "https://www.premierleague.com/fixtures",
      6
    ),
    fetchSoccerLeagueFixtures(
      "esp.1",
      "La Liga",
      "https://www.laliga.com/en-GB/laliga-easports/calendar",
      4
    ),
    fetchSoccerLeagueFixtures(
      "uefa.champions",
      "UEFA Champions League",
      "https://www.uefa.com/uefachampionsleague/",
      4
    ),
    fetchF1Fixtures(),
  ]);

  const combined = [...cricket, ...epl, ...laliga, ...ucl, ...f1].sort((a, b) => {
    const prioDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (prioDiff !== 0) return prioDiff;
    if (a.status === "live" && b.status === "live") {
      const rank = (f: SportsFixture) => {
        const text = `${f.competition} ${f.homeTeam} ${f.awayTeam}`.toLowerCase();
        if (
          f.sport === "Cricket" &&
          /\bindia\b/.test(text) &&
          !/\b(a|u19|legends|street|vijay hazare|ranji)\b/.test(text)
        ) {
          return 0;
        }
        if (f.sport === "Cricket" && /\b(sri lanka|australia|england|south africa|pakistan|new zealand|west indies|icc|ipl|wpl)\b/.test(text)) {
          return 1;
        }
        if (f.sport === "Cricket" && /\bindia\b/.test(text)) return 2;
        if (f.sport === "Football") return 3;
        return 4;
      };
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
    }
    const tA = new Date(a.startTimeIso).getTime() || 0;
    const tB = new Date(b.startTimeIso).getTime() || 0;
    // Completed results newest-first; live/scheduled/upcoming soonest-first.
    if (a.status === "completed") return tB - tA;
    return tA - tB;
  });

  const result: SportsAdapterResult = {
    fixtures: combined,
    mode: combined.length > 0 ? "live" : "unavailable",
    providerLabel:
      combined.length > 0 ? "Live sports scoreboard" : "Live scores unavailable right now",
    fetchedAtIso: new Date().toISOString(),
  };

  if (combined.length > 0) {
    cachedResult = { timestamp: Date.now(), result };
  }

  return result;
}
