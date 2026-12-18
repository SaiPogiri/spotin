import type { Models } from "appwrite";

export type SpotinRoute =
  | "home"
  | "entertainment"
  | "explore"
  | "calendar"
  | "sports"
  | "communities"
  | "watchlist"
  | "profile"
  | "legal";

export type ThemeMode = "dark" | "light";

export type EntertainmentType = "movie" | "series" | "documentary" | "anime";

export type EntertainmentSource = "tmdb" | "omdb" | "manual";

export interface EntertainmentItemRow extends Models.Row {
  external_id: string;
  source: EntertainmentSource | string;
  type: EntertainmentType | string;
  title: string;
  poster_url?: string | null;
  backdrop_url?: string | null;
  release_date?: string | null;
  rating?: number | null;
  genres?: string[] | null;
  synopsis?: string | null;
  official_url?: string | null;
}

export type WatchlistStatus = "planned" | "watching" | "completed" | "dropped";

export interface WatchlistRow extends Models.Row {
  user_id: string;
  item_id: string;
  status: WatchlistStatus;
  progress: number;
  is_favorite: boolean;
}

export type VerificationStatus =
  | "officially_confirmed"
  | "community_confirmed"
  | "community_reported"
  | "needs_recheck"
  | "expired"
  | "verified"
  | "pending"
  | "unverified";

export type DiscoveryCategory =
  | "Events"
  | "Restaurant Offers"
  | "Goodies"
  | "Places"
  | "Community";

export interface LocalEventRow extends Models.Row {
  title: string;
  category: string;
  city: string;
  venue: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  start_date: string;
  end_date?: string | null;
  source_url?: string | null;
  verification_status: VerificationStatus | string;
  last_checked_at?: string | null;
}

export interface PromotionRow extends Models.Row {
  title: string;
  brand: string;
  category: string;
  city: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  min_bill?: number | null;
  benefit_details: string;
  end_date?: string | null;
  source_url?: string | null;
  verification_status: VerificationStatus | string;
  last_checked_at?: string | null;
}

export interface SubmitDiscoveryInput {
  title: string;
  category: DiscoveryCategory;
  city: string;
  venue: string;
  address?: string;
  startDate?: string;
  endDate?: string;
  minBill?: number | null;
  terms?: string;
  sourceUrl?: string;
}

export interface NewsFeedRow extends Models.Row {
  external_id: string;
  source_name: string;
  source_type: "anilist" | "tmdb" | "rss" | string;
  category: string;
  title: string;
  summary?: string | null;
  image_url?: string | null;
  source_url: string;
  published_at: string;
}

export interface CommunityCircle {
  id: string;
  name: string;
  city: string;
  focus: string;
  memberCount: number;
  cadence: string;
  summary: string;
}

export interface CreateWatchlistInput {
  item_id: string;
  status?: WatchlistStatus;
  progress?: number;
  is_favorite?: boolean;
}

export interface UpdateWatchlistInput {
  status?: WatchlistStatus;
  progress?: number;
  is_favorite?: boolean;
}

export type AuthUser = Models.User<Models.Preferences>;

export type CommunityTopic =
  | "Anime Hub"
  | "Movies & Cinema"
  | "Series & Streaming"
  | "Local Hangouts & Offers"
  | "Sports Talk";

export type ReportReason =
  | "spam"
  | "harassment"
  | "piracy link"
  | "inaccurate offer";

export interface CommunityComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  topic: CommunityTopic;
  title: string;
  body: string;
  authorName: string;
  isSpoiler: boolean;
  likes: number;
  createdAt: string;
  source: "appwrite" | "preview";
  comments: CommunityComment[];
}

export type SportCategory =
  | "Cricket"
  | "Football"
  | "F1 / Motorsport"
  | "Esports";

export interface SportsFixture {
  id: string;
  sport: SportCategory;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  status: "live" | "scheduled" | "upcoming" | "completed";
  scoreLabel?: string;
  startTimeIso: string;
  venue: string;
  sourceName: string;
  sourceUrl: string;
}

