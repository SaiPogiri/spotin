import type { Models } from "appwrite";

export type SpotinRoute =
  | "home"
  | "entertainment"
  | "explore"
  | "calendar"
  | "communities"
  | "watchlist"
  | "profile";

export type EntertainmentType = "movie" | "series" | "documentary" | "anime";

export type EntertainmentSource = "tmdb" | "omdb" | "manual";

export interface EntertainmentItemRow extends Models.Row {
  external_id: string;
  source: EntertainmentSource | string;
  type: EntertainmentType | string;
  title: string;
  poster_url?: string | null;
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

export type VerificationStatus = "verified" | "pending" | "expired" | "unverified";

export interface LocalEventRow extends Models.Row {
  title: string;
  category: string;
  city: string;
  venue: string;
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
  min_bill?: number | null;
  benefit_details: string;
  end_date?: string | null;
  source_url?: string | null;
  verification_status: VerificationStatus | string;
  last_checked_at?: string | null;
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
