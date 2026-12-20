import type { Models } from "appwrite";

export type SpotinRoute =
  | "home"
  | "entertainment"
  | "explore"
  | "calendar"
  | "sports"
  | "communities"
  | "watchlist"
  | "my-events"
  | "profile"
  | "review"
  | "faq"
  | "feedback"
  | "legal";

export type ThemeMode = "dark" | "light";

export type EntertainmentType = "movie" | "series" | "documentary" | "anime";

export type EntertainmentSource = "tvmaze" | "anilist" | "jikan" | "kitsu" | "omdb" | "rss" | "manual";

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
  language?: string | null;
  region?: string | null;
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
  | "officially_listed"
  | "source_verified"
  | "community_submitted"
  | "verification_pending"
  | "date_changed"
  | "cancelled"
  | "officially_confirmed"
  | "community_confirmed"
  | "community_reported"
  | "needs_recheck"
  | "expired"
  | "verified"
  | "pending"
  | "unverified";

export type ReviewQueueStatus =
  | "pending_review"
  | "approved"
  | "officially_confirmed"
  | "rejected";

export type EventVisibility = "public" | "private";

export type EventMode = "offline" | "online" | "hybrid";

export type OrganizerType =
  | "Friend Group"
  | "Apartment / Society"
  | "Club / Community"
  | "College Group"
  | "Independent Host";

export type IndiaEventCategory =
  | "Anime & Manga"
  | "Gaming & Esports"
  | "Music & Concerts"
  | "Movies & Screenings"
  | "Food Festivals"
  | "Tech & Hackathons"
  | "College Festivals"
  | "Stand-up Comedy"
  | "Theatre & Arts"
  | "Community Meetups"
  | "Exhibitions"
  | "Sports Activities"
  | "Photography & Workshops"
  | "Family & Kids"
  | "Lifestyle & Auto Meets";

export type DiscoveryCategory =
  | IndiaEventCategory
  | "Events"
  | "Sports Events"
  | "Movie Night"
  | "Picnic / Outing"
  | "Potluck / Dinner"
  | "Game Night"
  | "Sports / Turf"
  | "Music / Jam"
  | "Workshop"
  | "Festival / Celebration"
  | "Meetup"
  | "Other"
  | "Restaurant Offers"
  | "Goodies"
  | "Places"
  | "Community";

export type LanguagePreference = "en" | "te" | "ta" | "hi" | "ml" | "kn";

export type AttendanceVisibility = "public" | "invite_group" | "hidden";

export type EventDigestFrequency = "off" | "daily" | "weekly";

export interface EventVerificationChecklist {
  officialSourceAvailable: boolean;
  venueConfirmed: boolean;
  dateTimeConfirmed: boolean;
  registrationLinkStatus: "active" | "missing" | "check_needed";
  lastVerifiedAt: string;
}

export type EventJoinMode = "direct" | "approval";

export type EventMemberStatus = "pending" | "approved" | "declined";

export interface EventMemberRow {
  $id: string;
  event_id: string;
  user_id: string;
  display_name: string;
  status: EventMemberStatus;
  created_at: string;
  updated_at?: string | null;
}

export interface EventMessageRow {
  $id: string;
  event_id: string;
  user_id: string;
  display_name: string;
  text: string;
  created_at: string;
}

export interface WatchPartyPrefill {
  title: string;
  category: DiscoveryCategory;
  sourceUrl?: string;
  posterUrl?: string;
  city?: string;
  note?: string;
}

export interface LocalEventRow extends Models.Row {
  title: string;
  category: string;
  city: string;
  state?: string | null;
  venue: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  start_date: string;
  end_date?: string | null;
  registration_deadline?: string | null;
  previous_start_date?: string | null;
  mode?: EventMode;
  join_mode?: EventJoinMode;
  anime_tags?: string[];
  language?: LanguagePreference | string;
  source_url?: string | null;
  social_post_url?: string | null;
  verification_status: VerificationStatus | string;
  verification_checklist?: EventVerificationChecklist;
  last_checked_at?: string | null;
  entry_fee?: number | null;
  is_verified_host?: boolean;
  organizer_verified?: boolean;
  is_promoted?: boolean;
  review_status?: ReviewQueueStatus;
  organizer_name?: string | null;
  organizer_type?: OrganizerType | string | null;
  visibility?: EventVisibility;
  invite_code?: string | null;
  invite_revoked?: boolean;
  max_guests?: number | null;
  what_to_bring?: string | null;
  base_going_count?: number;
  created_by?: string | null;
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
  state?: string;
  venue: string;
  address?: string;
  startDate?: string;
  endDate?: string;
  minBill?: number | null;
  entryFee?: number | null;
  isFreeEvent?: boolean;
  organizerName?: string;
  organizerType?: OrganizerType;
  visibility?: EventVisibility;
  joinMode?: EventJoinMode;
  maxGuests?: number | null;
  whatToBring?: string;
  terms?: string;
  sourceUrl?: string;
  socialPostUrl?: string;
  mode?: EventMode;
  anime_tags?: string[];
  language?: LanguagePreference;
}

export interface NewsFeedRow extends Models.Row {
  external_id: string;
  source_name: string;
  source_type: "anilist" | "tvmaze" | "jikan" | "kitsu" | "omdb" | "rss" | string;
  category: string;
  title: string;
  summary?: string | null;
  image_url?: string | null;
  source_url: string;
  published_at: string;
  language?: string | null;
  region?: string | null;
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

export type SocialTargetType =
  | "movie"
  | "series"
  | "anime"
  | "sport"
  | "sports_event"
  | "event"
  | "promotion"
  | "post";

export type ReviewTag = "Must Watch" | "Regional Gem" | "Rewatch" | "Skip";

export type QuickTitleStatus = "watched" | "watching" | "interested" | "planned";

export interface UserReview {
  id: string;
  targetType: SocialTargetType;
  targetId: string;
  authorId: string;
  authorName: string;
  rating: number;
  body: string;
  tag?: ReviewTag | null;
  isSpoiler: boolean;
  helpfulCount: number;
  helpfulByMe?: boolean;
  reported?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ThreadedReply {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  isSpoiler: boolean;
  likes: number;
  likedByMe?: boolean;
  reported?: boolean;
  createdAt: string;
}

export interface ThreadedComment {
  id: string;
  targetType: SocialTargetType;
  targetId: string;
  episodeNumber?: number | null;
  authorId: string;
  authorName: string;
  body: string;
  isSpoiler: boolean;
  likes: number;
  likedByMe?: boolean;
  reported?: boolean;
  createdAt: string;
  replies: ThreadedReply[];
}

export type RsvpStatus = "none" | "interested" | "going";

export interface EventRsvpRecord {
  eventId: string;
  status: RsvpStatus;
  passCode?: string;
  updatedAt: string;
}

export interface PublicCollectionList {
  id: string;
  title: string;
  description: string;
  authorName: string;
  itemIds: string[];
  tags: string[];
  createdAt: string;
}

export interface PendingSubmission {
  id: string;
  kind: "event" | "promotion";
  row: LocalEventRow | PromotionRow;
  status: ReviewQueueStatus;
  submittedAt: string;
}

export type ListingIssueReason =
  | "Incorrect info"
  | "Cancelled"
  | "Wrong date"
  | "Broken link"
  | "Duplicate";

export interface ListingReport {
  id: string;
  targetId: string;
  targetTitle: string;
  targetKind: "event" | "promotion" | "entertainment";
  reason: ListingIssueReason;
  details?: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface SyncSourceFailure {
  source: string;
  reason: string;
  timestamp: string;
}

export interface SyncHealthLog {
  lastSyncAt: string;
  status: "healthy" | "partial" | "degraded";
  counts: {
    movies: number;
    series: number;
    anime: number;
    events: number;
    news: number;
    sports: number;
    duplicatesRemoved: number;
    datesChanged: number;
    expiredPruned: number;
  };
  failures: SyncSourceFailure[];
}
