import type { SportsFixture } from "../types/spotin";

const hoursFromNowIso = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();

/**
 * Curated fixture preview rows with official source links.
 * Swap `fetchSportsFixtures()` to call a permitted sports API later
 * without changing `Sports.tsx`.
 */
export const CURATED_SPORTS_FIXTURES: ReadonlyArray<SportsFixture> = [
  {
    id: "fix_cric_1",
    sport: "Cricket",
    competition: "International T20 Series · 2nd Match",
    homeTeam: "India",
    awayTeam: "Australia",
    status: "live",
    scoreLabel: "IND 142/3 (15.4 ov)",
    startTimeIso: hoursFromNowIso(-1.5),
    venue: "ACA-VDCA Stadium, Visakhapatnam",
    sourceName: "ESPNcricinfo",
    sourceUrl: "https://www.espncricinfo.com/live-cricket-score",
  },
  {
    id: "fix_cric_2",
    sport: "Cricket",
    competition: "Domestic T20 Trophy · Quarterfinal",
    homeTeam: "Hyderabad XI",
    awayTeam: "Bengaluru Challengers",
    status: "scheduled",
    startTimeIso: hoursFromNowIso(6),
    venue: "Rajiv Gandhi Intl Stadium, Hyderabad",
    sourceName: "BCCI",
    sourceUrl: "https://www.bcci.tv/",
  },
  {
    id: "fix_foot_1",
    sport: "Football",
    competition: "Premier League · Matchweek 17",
    homeTeam: "Arsenal",
    awayTeam: "Liverpool",
    status: "scheduled",
    startTimeIso: hoursFromNowIso(4.5),
    venue: "Emirates Stadium, London",
    sourceName: "Premier League",
    sourceUrl: "https://www.premierleague.com/fixtures",
  },
  {
    id: "fix_foot_2",
    sport: "Football",
    competition: "UEFA Champions League · League Phase",
    homeTeam: "Real Madrid",
    awayTeam: "AC Milan",
    status: "upcoming",
    startTimeIso: hoursFromNowIso(28),
    venue: "Santiago Bernabéu, Madrid",
    sourceName: "UEFA",
    sourceUrl: "https://www.uefa.com/uefachampionsleague/",
  },
  {
    id: "fix_f1_1",
    sport: "F1 / Motorsport",
    competition: "Formula 1 · Qualifying Session",
    homeTeam: "20-Car Grid",
    awayTeam: "Q1–Q3 Shootout",
    status: "scheduled",
    startTimeIso: hoursFromNowIso(19),
    venue: "Grand Prix Circuit (Track Time)",
    sourceName: "Formula 1",
    sourceUrl: "https://www.formula1.com/en/racing/2026",
  },
  {
    id: "fix_f1_2",
    sport: "F1 / Motorsport",
    competition: "MotoGP · Sprint Race",
    homeTeam: "Premier Class",
    awayTeam: "12 Laps",
    status: "upcoming",
    startTimeIso: hoursFromNowIso(42),
    venue: "International Circuit",
    sourceName: "MotoGP",
    sourceUrl: "https://www.motogp.com/en/calendar",
  },
  {
    id: "fix_esp_1",
    sport: "Esports",
    competition: "VCT Pacific · Upper Bracket Final",
    homeTeam: "Paper Rex",
    awayTeam: "DRX",
    status: "live",
    scoreLabel: "Map 2 · 9–7",
    startTimeIso: hoursFromNowIso(-0.5),
    venue: "COEX Artium, Seoul (Broadcast)",
    sourceName: "Valorant Esports",
    sourceUrl: "https://valorantesports.com/",
  },
  {
    id: "fix_esp_2",
    sport: "Esports",
    competition: "CS2 Major · Playoff Quarterfinal",
    homeTeam: "Natus Vincere",
    awayTeam: "Team Vitality",
    status: "upcoming",
    startTimeIso: hoursFromNowIso(31),
    venue: "Arena LAN Stage",
    sourceName: "HLTV",
    sourceUrl: "https://www.hltv.org/matches",
  },
];

export interface SportsAdapterResult {
  fixtures: SportsFixture[];
  mode: "preview" | "live";
  providerLabel: string;
}

/**
 * Placeholder adapter for future permitted sports APIs.
 * Currently returns curated preview rows with official source links.
 */
export async function fetchSportsFixtures(): Promise<SportsAdapterResult> {
  return {
    fixtures: [...CURATED_SPORTS_FIXTURES],
    mode: "preview",
    providerLabel: "Curated fixture preview (ready for permitted sports API)",
  };
}
