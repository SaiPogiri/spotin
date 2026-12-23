import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Bell,
  BellRing,
  Bookmark,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { DigitalEventPassModal } from "./DigitalEventPassModal";
import { EventChatPanel } from "./EventChatPanel";
import { EventExtrasPanel } from "./EventExtrasPanel";
import { ReportIssueModal } from "./ReportIssueModal";
import { ReviewsAndComments } from "./ReviewsAndComments";
import { VerificationBadge } from "./VerificationBadge";
import { formatLocalCurrency } from "../lib/currency";
import { downloadEventIcs } from "../lib/ics";
import { resolveSourceInfo } from "../lib/sourceLinks";
import {
  fetchEventMembers,
  joinOrRequestEvent,
  resolveEventJoinMode,
} from "../services/eventSocialService";
import {
  cacheLiveEntertainmentItem,
  getEventRsvp,
  getQuickTitleStatus,
  getReminderIds,
  redeemEventPassCode,
  revokePrivateEventInvite,
  rotatePrivateEventInvite,
  setEventRsvp,
  setQuickTitleStatus,
  toggleReminderId,
} from "../lib/data/SpotinDataAdapter";
import {
  buildGoogleCalendarUrl,
  buildGoogleMapsDirectionsUrl,
  buildSpotinInviteUrl,
  formatDateTime,
  formatRating,
  formatRelativeTime,
  formatShortDate,
  getEventCountdown,
  isSafeImageSrc,
  sanitizeExternalUrl,
  shareSpotinInvite,
  shareSpotinItem,
} from "../lib/url";
import type {
  AuthUser,
  EntertainmentItemRow,
  EventMemberRow,
  EventRsvpRecord,
  ListingIssueReason,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  QuickTitleStatus,
  RsvpStatus,
  SocialTargetType,
  SportsFixture,
  VerificationStatus,
  WatchPartyPrefill,
} from "../types/spotin";

export type DetailModalItem =
  | { kind: "entertainment"; data: EntertainmentItemRow }
  | { kind: "news"; data: NewsFeedRow }
  | { kind: "event"; data: LocalEventRow }
  | { kind: "promotion"; data: PromotionRow }
  | { kind: "sport"; data: SportsFixture };

interface DetailModalProps {
  item: DetailModalItem | null;
  currentUser?: AuthUser | null;
  currentUserId?: string;
  currentUserName?: string;
  onClose: () => void;
  onOpenAuth?: () => void;
  isSaved?: boolean;
  onAddToWatchlist?: (itemId: string) => void;
  onPlanWatchParty?: (prefill: WatchPartyPrefill) => void;
  onUpdateVerification?: (
    kind: "event" | "promotion",
    rowId: string,
    status: VerificationStatus
  ) => void;
  onSubmitReport?: (input: {
    targetId: string;
    targetTitle: string;
    targetKind: "event" | "promotion" | "entertainment";
    reason: ListingIssueReason;
    details?: string;
  }) => void;
  onNotify?: (message: string) => void;
}

function getTargetId(item: DetailModalItem): string {
  return item.kind === "sport" ? item.data.id : item.data.$id;
}

function getSocialTargetType(item: DetailModalItem): SocialTargetType {
  if (item.kind === "entertainment") {
    const t = item.data.type.toLowerCase();
    if (t === "movie") return "movie";
    if (t === "anime") return "anime";
    return "series";
  }
  if (item.kind === "event") {
    return item.data.category.toLowerCase().includes("sport") ? "sports_event" : "event";
  }
  if (item.kind === "promotion") return "promotion";
  if (item.kind === "sport") return "sport";
  return "post";
}

function getCategoryLabel(item: DetailModalItem): string {
  if (item.kind === "entertainment") {
    const t = item.data.type.toLowerCase();
    if (t === "movie") return "Movie";
    if (t === "series") return "Series";
    if (t === "anime") return "Anime";
    if (t === "documentary") return "Documentary";
    return item.data.type;
  }
  if (item.kind === "news") {
    const cat = (item.data.category || "").toLowerCase();
    if (cat === "movie") return "Movie";
    if (cat === "series") return "Series";
    if (cat === "anime") return "Anime";
    if (cat === "schedule") return "Airing Soon";
    return "Headline";
  }
  if (item.kind === "event") {
    const rawCat = item.data.category || "Event";
    return rawCat.toLowerCase().includes("sport") ? "Sports Event" : rawCat;
  }
  if (item.kind === "sport") return item.data.sport;
  return "Offer";
}

function getStatusLabel(item: DetailModalItem): string | null {
  if (item.kind === "entertainment") {
    const today = new Date().toISOString().slice(0, 10);
    const rel = item.data.release_date?.slice(0, 10);
    if (!rel) return "Featured";
    if (rel > today) return "Upcoming";
    if (rel === today) return "Out Today";
    return "Now Available";
  }
  if (item.kind === "news") {
    const cat = item.data.category.toLowerCase();
    return cat.includes("schedule") ? "Scheduled" : "Latest";
  }
  if (item.kind === "sport") {
    if (item.data.status === "live") return "Live Now";
    if (item.data.status === "completed") return "Final";
    if (item.data.status === "scheduled") return "Today";
    return "Upcoming";
  }
  return null;
}

function getLastUpdated(item: DetailModalItem): string {
  if (item.kind === "news") return item.data.published_at;
  if (item.kind === "sport") return item.data.startTimeIso;
  if (item.kind === "event" || item.kind === "promotion") {
    return item.data.last_checked_at || item.data.$updatedAt;
  }
  return item.data.$updatedAt;
}

function getSourceLabel(item: DetailModalItem): string {
  if (item.kind === "entertainment") {
    const src = item.data.source.toLowerCase();
    if (src === "tvmaze") return "TVmaze";
    if (src === "anilist") return "AniList";
    if (src === "manual") return "Spotin Picks";
    if (src === "imdb" || src === "omdb") return "IMDb";
    return item.data.source;
  }
  if (item.kind === "news") return item.data.source_name || "Official Source";
  if (item.kind === "event") return item.data.venue || "Venue";
  if (item.kind === "sport") return item.data.sourceName || "Official Match Center";
  return item.data.brand || "Partner";
}

function getExternalUrl(item: DetailModalItem): string | null {
  const candidate =
    item.kind === "entertainment"
      ? item.data.official_url
      : item.kind === "sport"
        ? item.data.sourceUrl
        : item.data.source_url;
  return sanitizeExternalUrl(candidate);
}

function getImageUrl(item: DetailModalItem): string | null {
  const candidate =
    item.kind === "entertainment"
      ? item.data.backdrop_url || item.data.poster_url
      : item.kind === "news"
        ? item.data.image_url
        : null;
  return candidate && isSafeImageSrc(candidate) ? candidate : null;
}

export function DetailModal({
  item,
  currentUser = null,
  currentUserId = "guest-local",
  currentUserName = "Guest Member",
  onClose,
  onOpenAuth,
  isSaved = false,
  onAddToWatchlist,
  onPlanWatchParty,
  onUpdateVerification,
  onSubmitReport,
  onNotify,
}: DetailModalProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [rsvp, setRsvp] = useState<EventRsvpRecord | null>(null);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reminderActive, setReminderActive] = useState(false);
  const [titleStatus, setTitleStatus] = useState<QuickTitleStatus | null>(null);
  const [liveRating, setLiveRating] = useState<{ average: number | null; count: number }>({
    average: null,
    count: 0,
  });
  const handleLiveRatingChange = useCallback((average: number | null, count: number) => {
    setLiveRating((prev) =>
      prev.average === average && prev.count === count ? prev : { average, count }
    );
  }, []);
  const [localInviteCode, setLocalInviteCode] = useState<string | null>(null);
  const [localInviteRevoked, setLocalInviteRevoked] = useState(false);
  const [checkInInput, setCheckInInput] = useState("");
  const [checkInResult, setCheckInResult] = useState<{
    tone: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [detailTab, setDetailTab] = useState<"details" | "chat">("details");
  const [eventMembers, setEventMembers] = useState<EventMemberRow[]>([]);
  const [joiningEvent, setJoiningEvent] = useState(false);
  const [showGuestJoinPrompt, setShowGuestJoinPrompt] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setPassModalOpen(false);
    setReportModalOpen(false);
    setCheckInInput("");
    setCheckInResult(null);
    setDetailTab("details");
    setEventMembers([]);
    setShowGuestJoinPrompt(false);
    if (!item) return;
    const targetId = getTargetId(item);
    setReminderActive(getReminderIds().includes(targetId));
    setTitleStatus(item.kind === "entertainment" ? getQuickTitleStatus(targetId) : null);
    setLiveRating({ average: null, count: 0 });
    if (item.kind === "event") {
      setRsvp(getEventRsvp(item.data.$id));
      setLocalInviteCode(item.data.invite_code ?? null);
      setLocalInviteRevoked(Boolean(item.data.invite_revoked));
      let active = true;
      void fetchEventMembers(item.data.$id).then((res) => {
        if (active) setEventMembers(res.members);
      });
      return () => {
        active = false;
      };
    } else {
      setRsvp(null);
      setLocalInviteCode(null);
      setLocalInviteRevoked(false);
    }
    return undefined;
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !passModalOpen && !reportModalOpen) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, passModalOpen, reportModalOpen, onClose]);

  if (!item) return null;

  const targetId = getTargetId(item);
  const socialType = getSocialTargetType(item);
  const title =
    item.kind === "sport"
      ? `${item.data.homeTeam} vs ${item.data.awayTeam}`
      : item.data.title;
  const category = getCategoryLabel(item);
  const sourceLabel = getSourceLabel(item);
  const externalUrl = getExternalUrl(item);
  const sourceInfo = resolveSourceInfo(item);
  const rawImageUrl = getImageUrl(item);
  const showImage = Boolean(rawImageUrl && !imageFailed);
  const statusLabel = getStatusLabel(item);
  const lastUpdated = getLastUpdated(item);

  const directionsUrl =
    item.kind === "event"
      ? buildGoogleMapsDirectionsUrl(
          `${item.data.venue}, ${item.data.city}`,
          item.data.lat,
          item.data.lng
        )
      : item.kind === "promotion"
        ? buildGoogleMapsDirectionsUrl(
            `${item.data.brand}, ${item.data.city}`,
            item.data.lat,
            item.data.lng
          )
        : null;

  const calendarUrl =
    item.kind === "event"
      ? buildGoogleCalendarUrl({
          title,
          startDate: item.data.start_date,
          endDate: item.data.end_date,
          details: `${item.data.category} at ${item.data.venue}, ${item.data.city}`,
          location: item.data.address
            ? `${item.data.venue}, ${item.data.address}, ${item.data.city}`
            : `${item.data.venue}, ${item.data.city}`,
        })
      : item.kind === "entertainment" && item.data.release_date
        ? buildGoogleCalendarUrl({
            title: `${title} (${category})`,
            startDate: item.data.release_date,
            details: item.data.synopsis ?? "Saved from Spotin",
          })
        : item.kind === "sport"
          ? buildGoogleCalendarUrl({
              title,
              startDate: item.data.startTimeIso,
              details: item.data.competition,
              location: item.data.venue,
            })
          : null;

  const isFreeEvent =
    item.kind === "event" &&
    (item.data.entry_fee === undefined ||
      item.data.entry_fee === null ||
      item.data.entry_fee === 0);

  const isPrivateEvent =
    item.kind === "event" && item.data.visibility === "private";

  const hasValidPrivateInvite =
    !isPrivateEvent || Boolean(localInviteCode && !localInviteRevoked);

  const eventJoinMode =
    item.kind === "event" ? resolveEventJoinMode(item.data) : "direct";

  const isEventHost =
    item.kind === "event" &&
    Boolean(currentUser && item.data.created_by && item.data.created_by === currentUser.$id);

  const myMemberRecord =
    item.kind === "event" && currentUser
      ? eventMembers.find((m) => m.user_id === currentUser.$id) ?? null
      : null;

  const myMemberStatus = myMemberRecord?.status ?? null;

  const canAccessEventChat =
    item.kind === "event" && Boolean(currentUser && (isEventHost || myMemberStatus === "approved"));

  const canSeeExactAddress =
    item.kind !== "event" ||
    (hasValidPrivateInvite &&
      (eventJoinMode !== "approval" || isEventHost || myMemberStatus === "approved"));

  const approvedMemberCount = eventMembers.filter((m) => m.status === "approved").length;

  const eventCountdown =
    item.kind === "event"
      ? getEventCountdown(item.data.start_date, item.data.registration_deadline)
      : null;

  const goingCount =
    item.kind === "event"
      ? (isPrivateEvent ? item.data.base_going_count ?? 1 : item.data.base_going_count ?? 12) +
        (rsvp?.status === "going" ? 1 : 0) +
        approvedMemberCount
      : 0;

  const maxGuests =
    item.kind === "event" && typeof item.data.max_guests === "number" && item.data.max_guests > 0
      ? item.data.max_guests
      : null;

  const spotsRemaining =
    maxGuests !== null ? Math.max(0, maxGuests - goingCount) : null;

  const handleJoinOrRequest = async () => {
    if (item.kind !== "event") return;
    if (!currentUser) {
      setShowGuestJoinPrompt(true);
      onNotify?.("Sign in to join & unlock Event Chat.");
      return;
    }
    setJoiningEvent(true);
    try {
      const { member } = await joinOrRequestEvent({
        event: item.data,
        user: currentUser,
      });
      setEventMembers((prev) => {
        const exists = prev.some((m) => m.$id === member.$id);
        return exists ? prev.map((m) => (m.$id === member.$id ? member : m)) : [...prev, member];
      });
      if (member.status === "approved") {
        setRsvp(setEventRsvp(item.data.$id, "going"));
        setDetailTab("chat");
        onNotify?.("You joined! Group Chat is now unlocked.");
      } else {
        onNotify?.("Join request sent to the host for approval.");
      }
    } catch (err) {
      onNotify?.(
        err instanceof Error && err.message
          ? err.message
          : "Could not join event right now."
      );
    } finally {
      setJoiningEvent(false);
    }
  };

  const canPlanWatchParty =
    Boolean(onPlanWatchParty) &&
    (item.kind === "entertainment" || item.kind === "sport");

  const handlePlanWatchPartyClick = () => {
    if (!onPlanWatchParty) return;
    if (item.kind === "entertainment") {
      onPlanWatchParty({
        title: `${title} Watch Party`,
        category: item.data.type.toLowerCase() === "anime" ? "Anime & Manga" : "Movie Night",
        sourceUrl: sourceInfo.url ?? undefined,
        note: `Watching ${title} together — bring snacks & good energy!`,
      });
      onClose();
    } else if (item.kind === "sport") {
      onPlanWatchParty({
        title: `${title} Screening`,
        category: "Sports Events",
        sourceUrl: sourceInfo.url ?? undefined,
        note: `${item.data.competition} live watch meetup.`,
      });
      onClose();
    }
  };

  const handleRsvp = (nextStatus: RsvpStatus) => {
    if (item.kind !== "event") return;
    const resolved: RsvpStatus = rsvp?.status === nextStatus ? "none" : nextStatus;
    const updated = setEventRsvp(item.data.$id, resolved);
    setRsvp(updated);
    if (resolved === "going") {
      onNotify?.(
        isFreeEvent
          ? "You're going! Digital Event Pass unlocked."
          : "Marked as Going and added to your plans."
      );
      if (isFreeEvent) setPassModalOpen(true);
    } else if (resolved === "interested") {
      onNotify?.("Marked as Interested.");
    } else {
      onNotify?.("RSVP cleared.");
    }
  };

  const handleShare = async () => {
    if (item.kind === "event" && item.data.visibility === "private" && localInviteCode && !localInviteRevoked) {
      const result = await shareSpotinInvite({
        code: localInviteCode,
        title,
        subtitle: `${item.data.venue}, ${item.data.city}`,
      });
      if (result === "copied") onNotify?.("Invite link copied!");
      return;
    }
    const result = await shareSpotinItem({
      id: targetId,
      title,
      text: `${category} on Spotin`,
    });
    if (result === "copied") onNotify?.("Link copied!");
  };

  const handleCopyInviteLink = async () => {
    if (item.kind !== "event" || !localInviteCode || localInviteRevoked) return;
    try {
      await navigator.clipboard.writeText(buildSpotinInviteUrl(localInviteCode));
      onNotify?.("Invite link copied!");
    } catch {
      onNotify?.("Could not copy invite link.");
    }
  };

  const handleRevokeInvite = () => {
    if (item.kind !== "event") return;
    revokePrivateEventInvite(item.data.$id);
    setLocalInviteCode(null);
    setLocalInviteRevoked(true);
    onNotify?.("Invite link revoked.");
  };

  const handleRotateInvite = () => {
    if (item.kind !== "event") return;
    const updated = rotatePrivateEventInvite(item.data.$id);
    const nextCode = updated?.invite_code ?? null;
    setLocalInviteCode(nextCode);
    setLocalInviteRevoked(false);
    onNotify?.(nextCode ? `New invite code generated: ${nextCode}` : "Invite rotated.");
  };

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (item.kind !== "event") return;
    const result = redeemEventPassCode(item.data.$id, checkInInput);
    if (result.status === "redeemed") {
      setCheckInResult({ tone: "success", text: "Pass verified and checked in." });
      setCheckInInput("");
    } else if (result.status === "already_used") {
      setCheckInResult({
        tone: "warning",
        text: "Already redeemed — duplicate scan blocked.",
      });
    } else {
      setCheckInResult({ tone: "error", text: "Enter a valid pass code to verify." });
    }
  };

  const handleToggleReminder = async () => {
    const next = toggleReminderId(targetId);
    setReminderActive(next.enabled);
    if (
      next.enabled &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore permission dialog issues in embedded frames
      }
    }
    onNotify?.(next.enabled ? "Reminder saved for this item." : "Reminder removed.");
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div className="spotin-glass-solid relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[90vh] sm:rounded-3xl sm:pb-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-2.5 z-30 h-1 w-10 -translate-x-1/2 rounded-full bg-white/40 sm:hidden"
          />

          <div className="absolute right-3.5 top-3.5 z-20 flex items-center gap-2 sm:right-4 sm:top-4">
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label="Share link"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 active:scale-[0.96]"
            >
              <Share2 className="h-4 w-4" aria-hidden={true} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details dialog"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 active:scale-[0.96]"
            >
              <X className="h-4 w-4" aria-hidden={true} />
            </button>
          </div>

          {/* Visual Header */}
          <div className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-[#15131e] via-[#0e0d14] to-[#000000] sm:h-60">
            {showImage && rawImageUrl ? (
              <img
                src={rawImageUrl}
                alt={`${title} artwork`}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="absolute -right-12 -top-12 h-56 w-56 rounded-full opacity-40 blur-3xl"
                style={{ background: "var(--accent-glow)" }}
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] via-black/35 to-black/25"
            />

            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center gap-2 sm:left-6 sm:right-6">
              <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]">
                {category}
              </span>

              {item.kind === "entertainment" && typeof item.data.rating === "number" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/65 px-3 py-1 font-mono text-xs font-medium tabular-nums text-white backdrop-blur-md">
                  <Star
                    className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                    aria-hidden={true}
                  />
                  <span>{formatRating(item.data.rating)} / 10</span>
                </span>
              )}

              {liveRating.average !== null && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-soft)]/50 bg-[var(--surface-elevated)]/90 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-[var(--text)] backdrop-blur-md">
                  <Star
                    className="h-3.5 w-3.5 fill-[var(--accent-soft)] text-[var(--accent-soft)]"
                    aria-hidden={true}
                  />
                  <span>
                    Community {liveRating.average.toFixed(1)}/5 ({liveRating.count})
                  </span>
                </span>
              )}

              {statusLabel && (
                <span className="rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                  {statusLabel}
                </span>
              )}

              {item.kind === "event" && item.data.visibility === "private" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/25 px-2.5 py-1 text-[11px] font-semibold text-indigo-100 backdrop-blur-md">
                  <Lock className="h-3 w-3" aria-hidden={true} />
                  <span>Invite-Only</span>
                </span>
              )}

              {item.kind === "event" && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                    eventJoinMode === "approval"
                      ? "border-amber-400/40 bg-amber-500/25 text-amber-100"
                      : "border-emerald-400/40 bg-emerald-500/25 text-emerald-100"
                  }`}
                >
                  {eventJoinMode === "approval" ? (
                    <UserCheck className="h-3 w-3" aria-hidden={true} />
                  ) : (
                    <Users className="h-3 w-3" aria-hidden={true} />
                  )}
                  <span>{eventJoinMode === "approval" ? "Approval" : "Direct Join"}</span>
                </span>
              )}

              {item.kind === "event" && isFreeEvent && (
                <span className="rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 backdrop-blur-md">
                  Free
                </span>
              )}

              {(item.kind === "event" || item.kind === "promotion") &&
                !(item.kind === "event" && item.data.visibility === "private") && (
                  <VerificationBadge status={item.data.verification_status} />
                )}

              {item.kind === "event" && (item.data.is_verified_host || item.data.organizer_verified) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-md">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Verified Host</span>
                </span>
              )}

              {item.kind === "event" && item.data.is_promoted && (
                <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 backdrop-blur-md">
                  Promoted
                </span>
              )}

              {eventCountdown && (
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                    eventCountdown.expired
                      ? "border-white/20 bg-black/60 text-slate-300"
                      : eventCountdown.urgent
                        ? "border-rose-400/45 bg-rose-500/25 text-rose-100"
                        : "border-violet-400/45 bg-violet-500/25 text-violet-100"
                  }`}
                >
                  {eventCountdown.label}
                </span>
              )}
            </div>
          </div>

          {/* Body Content */}
          <div className="space-y-5 p-5 sm:p-7">
            <div>
              <p className="text-xs font-semibold text-[var(--accent-soft)]">{sourceLabel}</p>
              <h2
                id="detail-modal-title"
                className="mt-1 font-display text-2xl font-bold leading-snug text-[var(--text)] sm:text-3xl"
              >
                {title}
              </h2>
            </div>

            {/* Consistent One-Tap Action Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {item.kind === "event" && !isEventHost && (
                <button
                  type="button"
                  disabled={joiningEvent || myMemberStatus === "pending"}
                  onClick={() => void handleJoinOrRequest()}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap disabled:opacity-70 ${
                    myMemberStatus === "approved"
                      ? "border border-emerald-400/45 bg-emerald-500/18 text-emerald-200"
                      : myMemberStatus === "pending"
                        ? "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                        : "spotin-btn-primary"
                  }`}
                >
                  {myMemberStatus === "approved" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                  ) : myMemberStatus === "pending" ? (
                    <Clock className="h-3.5 w-3.5" aria-hidden={true} />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" aria-hidden={true} />
                  )}
                  <span>
                    {joiningEvent
                      ? "Joining..."
                      : myMemberStatus === "approved"
                        ? "Joined ✓"
                        : myMemberStatus === "pending"
                          ? "Pending Approval"
                          : eventJoinMode === "approval"
                            ? "Request to Join"
                            : "Join Event"}
                  </span>
                </button>
              )}

              {item.kind === "event" && (
                <button
                  type="button"
                  onClick={() => setDetailTab(detailTab === "chat" ? "details" : "chat")}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                    detailTab === "chat"
                      ? "spotin-chip-active"
                      : "spotin-btn-secondary"
                  }`}
                >
                  {canAccessEventChat ? (
                    <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden={true} />
                  )}
                  <span>Chat</span>
                </button>
              )}

              {item.kind === "entertainment" && onAddToWatchlist && (
                <button
                  type="button"
                  onClick={() => {
                    cacheLiveEntertainmentItem(item.data);
                    onAddToWatchlist(item.data.$id);
                  }}
                  disabled={isSaved}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                    isSaved
                      ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      : "spotin-btn-primary"
                  }`}
                >
                  {isSaved ? (
                    <Check className="h-3.5 w-3.5" aria-hidden={true} />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden={true} />
                  )}
                  <span>{isSaved ? "Saved" : "Save"}</span>
                </button>
              )}

              {canPlanWatchParty && (
                <button
                  type="button"
                  onClick={handlePlanWatchPartyClick}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-100 transition-all hover:bg-violet-500/25 active:scale-[0.98] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                  <span>Plan a Watch Party</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleShare()}
                className="spotin-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                <span>Share</span>
              </button>

              {sourceInfo.url ? (
                <a
                  href={sourceInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spotin-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all hover:border-[var(--accent)]/60 active:scale-[0.98] whitespace-nowrap"
                >
                  <span>{sourceInfo.actionLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                </a>
              ) : (
                <span className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] whitespace-nowrap">
                  <span>{sourceInfo.sourceName}</span>
                </span>
              )}
            </div>

            {showGuestJoinPrompt && !currentUser && item.kind === "event" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/35 bg-violet-500/12 px-4 py-3">
                <p className="text-xs text-[var(--text)]">
                  <strong className="font-semibold text-[var(--accent-soft)]">Sign in to join</strong>{" "}
                  and unlock this event&apos;s group chat and venue details.
                </p>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    className="spotin-btn-primary shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}

            {/* Event Details / Chat Tabs */}
            {item.kind === "event" && (
              <div
                role="tablist"
                aria-label="Event sections"
                className="flex items-center gap-2 border-b border-[var(--border)] pb-3"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === "details"}
                  onClick={() => setDetailTab("details")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    detailTab === "details" ? "spotin-chip-active" : "spotin-chip-inactive"
                  }`}
                >
                  <span>Details</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === "chat"}
                  onClick={() => setDetailTab("chat")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    detailTab === "chat" ? "spotin-chip-active" : "spotin-chip-inactive"
                  }`}
                >
                  {canAccessEventChat ? (
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden={true} />
                  ) : (
                    <Lock className="h-3 w-3" aria-hidden={true} />
                  )}
                  <span>Event Chat</span>
                </button>
              </div>
            )}

            {item.kind === "event" && detailTab === "chat" ? (
              <EventChatPanel
                event={item.data}
                currentUser={currentUser}
                joinMode={eventJoinMode}
                memberStatus={myMemberStatus}
                isHost={isEventHost}
                joining={joiningEvent}
                onJoinOrRequest={() => void handleJoinOrRequest()}
                onOpenAuth={() => {
                  onClose();
                  onOpenAuth?.();
                }}
                onNotify={onNotify}
              />
            ) : (
            <>

            {/* Metadata Strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-xs text-[var(--muted)]">
              {item.kind === "entertainment" && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text)]">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>{formatShortDate(item.data.release_date)}</span>
                  </span>
                  {item.data.language && (
                    <span className="font-semibold text-[var(--accent-soft)]">
                      {item.data.language}
                    </span>
                  )}
                  {item.data.genres && item.data.genres.length > 0 && (
                    <span>{item.data.genres.join(" · ")}</span>
                  )}
                </>
              )}

              {item.kind === "news" && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--text)]">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>
                      {formatShortDate(item.data.published_at)} ·{" "}
                      {formatRelativeTime(item.data.published_at)}
                    </span>
                  </span>
                  <span>From {item.data.source_name}</span>
                </>
              )}

              {item.kind === "sport" && (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>{item.data.venue}</span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(item.data.startTimeIso)}
                  </span>
                  {item.data.scoreLabel && (
                    <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                      {item.data.scoreLabel}
                    </span>
                  )}
                </>
              )}

              {item.kind === "event" && (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>
                      {canSeeExactAddress
                        ? `${item.data.venue}${item.data.address ? ` · ${item.data.address}` : `, ${item.data.city}`}`
                        : `${item.data.city} · ${
                            hasValidPrivateInvite
                              ? "Exact address unlocks after host approval"
                              : "Exact address hidden until valid invite is entered"
                          }`}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(item.data.start_date)}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                    {isFreeEvent
                      ? "Free"
                      : formatLocalCurrency(item.data.entry_fee, item.data.city)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--text)] tabular-nums">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                    <span>
                      {goingCount} going
                      {spotsRemaining !== null
                        ? spotsRemaining === 0
                          ? " · Full"
                          : ` · ${spotsRemaining} spot${spotsRemaining === 1 ? "" : "s"} left`
                        : ""}
                    </span>
                  </span>
                </>
              )}

              {item.kind === "promotion" && (
                <>
                  <span className="text-[var(--text)]">
                    {item.data.brand}
                    {item.data.address ? ` · ${item.data.address}` : ` · ${item.data.city}`}
                  </span>
                  <span className="font-mono tabular-nums">
                    {item.data.min_bill === 0
                      ? "Free / No minimum"
                      : `Min spend ${formatLocalCurrency(item.data.min_bill, item.data.city)}`}
                  </span>
                  <span className="font-mono tabular-nums">
                    Valid until {formatShortDate(item.data.end_date)}
                  </span>
                </>
              )}

              {item.kind === "event" && item.data.mode && (
                <span className="inline-flex items-center gap-1 capitalize text-[var(--text)]">
                  <Globe className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                  <span>{item.data.mode}</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>
                  {item.kind === "sport"
                    ? item.data.competition
                    : item.kind === "event" || item.kind === "promotion"
                      ? `Last checked ${formatShortDate(lastUpdated)}`
                      : `Updated ${formatRelativeTime(lastUpdated)}`}
                </span>
              </span>
            </div>

            {item.kind === "event" &&
              item.data.verification_status === "date_changed" &&
              item.data.previous_start_date && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
                  Date updated — previously scheduled for{" "}
                  <span className="font-mono font-medium">
                    {formatShortDate(item.data.previous_start_date)}
                  </span>
                  .
                </div>
              )}

            {item.kind === "event" &&
              item.data.anime_tags &&
              item.data.anime_tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.data.anime_tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

            {/* Summary */}
            <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
              {item.kind === "entertainment"
                ? item.data.synopsis || "Featured entertainment pick on Spotin."
                : item.kind === "news"
                  ? item.data.summary || "Headline summary from the original publisher."
                  : item.kind === "sport"
                    ? `${item.data.competition} at ${item.data.venue}. Open the official match center below for live updates and full stats.`
                    : item.kind === "promotion"
                      ? item.data.benefit_details
                      : `${item.data.category} hosted by ${item.data.organizer_name || item.data.venue}${
                          item.data.organizer_type ? ` (${item.data.organizer_type})` : ""
                        } at ${item.data.venue} in ${item.data.city}. ${
                          isPrivateEvent
                            ? "Private group gathering — visible only to people with this invite link or code."
                            : "Please verify timing and pricing with the venue before visiting."
                        }`}
            </p>

            {/* Event Verification Checklist (public events) */}
            {item.kind === "event" && !isPrivateEvent && (() => {
              const checklist = item.data.verification_checklist ?? {
                officialSourceAvailable: Boolean(externalUrl),
                venueConfirmed: Boolean(item.data.venue && item.data.city),
                dateTimeConfirmed: Boolean(item.data.start_date),
                registrationLinkStatus: externalUrl ? "active" : "missing",
                lastVerifiedAt: item.data.last_checked_at || item.data.$updatedAt,
              };
              const checks = [
                { label: "Official source", ok: checklist.officialSourceAvailable },
                { label: "Venue confirmed", ok: checklist.venueConfirmed },
                { label: "Date & time confirmed", ok: checklist.dateTimeConfirmed },
                {
                  label:
                    checklist.registrationLinkStatus === "active"
                      ? "Registration link active"
                      : checklist.registrationLinkStatus === "check_needed"
                        ? "Link check needed"
                        : "No external link",
                  ok: checklist.registrationLinkStatus === "active",
                },
              ];
              return (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Verification Checklist</span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--muted)]">
                      Checked {formatShortDate(checklist.lastVerifiedAt)}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {checks.map((chk) => (
                      <div
                        key={chk.label}
                        className="flex items-center gap-1.5 text-xs text-[var(--text)]"
                      >
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            chk.ok ? "text-emerald-500" : "text-[var(--muted)]/60"
                          }`}
                          aria-hidden={true}
                        />
                        <span className={chk.ok ? "text-[var(--text)]" : "text-[var(--muted)]"}>
                          {chk.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Live Weather / Rain-Backup + Zero-Fee UPI Bill Split */}
            {item.kind === "event" && (
              <EventExtrasPanel
                eventId={item.data.$id}
                title={item.data.title}
                category={item.data.category}
                city={item.data.city}
                venue={item.data.venue}
                startDate={item.data.start_date}
                mode={item.data.mode}
                lat={item.data.lat}
                lng={item.data.lng}
                defaultEntryFee={item.data.entry_fee}
                onNotify={onNotify}
              />
            )}

            {/* Lightweight Group Notes: What to Bring, Private Invite Security & Pass Check-In */}
            {item.kind === "event" &&
              (item.data.what_to_bring || isPrivateEvent || isFreeEvent) && (
                <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
                  {item.data.what_to_bring && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                        What to Bring
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">
                        {item.data.what_to_bring}
                      </p>
                    </div>
                  )}

                  {isPrivateEvent && (
                    <div className="space-y-3 border-t border-[var(--border)] pt-3 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">
                            Private Invite Code
                          </p>
                          <p className="mt-0.5 font-mono text-base font-bold tracking-widest text-[var(--text)]">
                            {localInviteRevoked || !localInviteCode
                              ? "REVOKED"
                              : localInviteCode}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {localInviteCode && !localInviteRevoked && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleCopyInviteLink()}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                                <span>Copy Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleShare()}
                                className="spotin-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                              >
                                <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                                <span>Share Invite</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={handleRotateInvite}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Rotate</span>
                          </button>
                          {!localInviteRevoked && localInviteCode && (
                            <button
                              type="button"
                              onClick={handleRevokeInvite}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                            >
                              <span>Revoke</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {isFreeEvent && (
                    <form
                      onSubmit={handleCheckInSubmit}
                      className="space-y-2 border-t border-[var(--border)] pt-3 first:border-t-0 first:pt-0"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                        Organiser Pass Check-In (Blocks Duplicate Scans)
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={checkInInput}
                          onChange={(e) => setCheckInInput(e.target.value.toUpperCase())}
                          placeholder="Enter pass code (e.g. SPTN-XXXX)"
                          aria-label="Event pass code"
                          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20"
                        >
                          Verify Pass
                        </button>
                      </div>
                      {checkInResult && (
                        <p
                          role="status"
                          className={`text-xs font-medium ${
                            checkInResult.tone === "success"
                              ? "text-emerald-600 dark:text-emerald-300"
                              : checkInResult.tone === "warning"
                                ? "text-amber-600 dark:text-amber-300"
                                : "text-rose-600 dark:text-rose-300"
                          }`}
                        >
                          {checkInResult.text}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] pt-4">
              {item.kind === "entertainment" && onAddToWatchlist && (
                <button
                  type="button"
                  onClick={() => {
                    cacheLiveEntertainmentItem(item.data);
                    onAddToWatchlist(item.data.$id);
                  }}
                  disabled={isSaved}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                    isSaved
                      ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                      : "spotin-btn-primary"
                  }`}
                >
                  {isSaved ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden={true} />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" aria-hidden={true} />
                      <span>Save to Watchlist</span>
                    </>
                  )}
                </button>
              )}

              {item.kind === "entertainment" &&
                (["watched", "watching", "interested"] as const).map((statusOption) => {
                  const active = titleStatus === statusOption;
                  const label =
                    statusOption === "watched"
                      ? "Watched"
                      : statusOption === "watching"
                        ? "Watching"
                        : "Interested";
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => {
                        cacheLiveEntertainmentItem(item.data);
                        const next = active ? null : statusOption;
                        setQuickTitleStatus(item.data.$id, next);
                        setTitleStatus(next);
                        onNotify?.(next ? `Marked as ${label}.` : `${label} cleared.`);
                      }}
                      className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                        active ? "spotin-chip-active" : "spotin-btn-secondary"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" aria-hidden={true} />}
                      <span>{label}</span>
                    </button>
                  );
                })}

              {item.kind === "event" && (
                <>
                  <button
                    type="button"
                    onClick={() => handleRsvp("interested")}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      rsvp?.status === "interested"
                        ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/18 text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--accent)]/60"
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>{rsvp?.status === "interested" ? "Interested ✓" : "Interested"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRsvp("going")}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      rsvp?.status === "going"
                        ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "spotin-btn-primary"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>{rsvp?.status === "going" ? "Going ✓" : "Going"}</span>
                  </button>
                  {rsvp?.status === "going" && isFreeEvent && rsvp.passCode && (
                    <button
                      type="button"
                      onClick={() => setPassModalOpen(true)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-4 py-2 text-xs font-semibold text-[var(--accent)] whitespace-nowrap shrink-0"
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>View Pass</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => void handleToggleReminder()}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  reminderActive
                    ? "spotin-chip-active"
                    : "spotin-btn-secondary"
                }`}
              >
                {reminderActive ? (
                  <BellRing className="h-3.5 w-3.5" aria-hidden={true} />
                ) : (
                  <Bell className="h-3.5 w-3.5" aria-hidden={true} />
                )}
                <span>{reminderActive ? "Reminding" : "Remind Me"}</span>
              </button>

              {directionsUrl && canSeeExactAddress && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spotin-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                  <span>Get Directions</span>
                </a>
              )}

              {calendarUrl && (
                <>
                  <a
                    href={calendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="spotin-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                    <span>Add to Google Calendar</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const ok =
                        item.kind === "event"
                          ? downloadEventIcs({
                              id: item.data.$id,
                              title,
                              startDate: item.data.start_date,
                              endDate: item.data.end_date,
                              description: `${item.data.category} at ${item.data.venue}, ${item.data.city}`,
                              location: canSeeExactAddress && item.data.address
                                ? `${item.data.venue}, ${item.data.address}, ${item.data.city}`
                                : `${item.data.venue}, ${item.data.city}`,
                              url: sourceInfo.url,
                            })
                          : item.kind === "entertainment" && item.data.release_date
                            ? downloadEventIcs({
                                id: item.data.$id,
                                title: `${title} (${category})`,
                                startDate: item.data.release_date,
                                description: item.data.synopsis ?? "Saved from Spotin",
                                url: sourceInfo.url,
                              })
                            : item.kind === "sport"
                              ? downloadEventIcs({
                                  id: item.data.id,
                                  title,
                                  startDate: item.data.startTimeIso,
                                  description: item.data.competition,
                                  location: item.data.venue,
                                  url: sourceInfo.url,
                                })
                              : false;
                      onNotify?.(
                        ok
                          ? "Calendar file (.ics) downloaded."
                          : "Could not create calendar file for this item."
                      );
                    }}
                    className="spotin-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent-soft)]" aria-hidden={true} />
                    <span>Add to Calendar (.ics)</span>
                  </button>
                </>
              )}

              {(item.kind === "event" || item.kind === "promotion") &&
                !isPrivateEvent &&
                onUpdateVerification && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVerification(item.kind, item.data.$id, "source_verified")
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Confirm Active</span>
                  </button>
                )}

              {(item.kind === "event" ||
                item.kind === "promotion" ||
                item.kind === "entertainment") && (
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 whitespace-nowrap shrink-0"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Report Issue</span>
                </button>
              )}
            </div>

            {/* Dedicated Clickable "Where to Check / Source" Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Where to Check / Source
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-[var(--text)]">
                  {sourceInfo.sourceName}
                  {sourceInfo.isMapFallback ? " · Directions & location check" : ""}
                </p>
              </div>
              {sourceInfo.url ? (
                <a
                  href={sourceInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-500/25"
                >
                  <span>{sourceInfo.actionLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
                </a>
              ) : (
                <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--muted)]">
                  Community Hosted on Spotin
                </span>
              )}
            </div>

            {/* Universal Ratings, Reviews, Threaded Comments & Episode Check-In */}
            <ReviewsAndComments
              targetType={socialType}
              targetId={targetId}
              currentUserId={currentUserId}
              currentUserName={currentUserName}
              onNotify={onNotify}
              onBeforePersist={() => {
                if (item.kind === "entertainment") {
                  cacheLiveEntertainmentItem(item.data);
                }
              }}
              onRatingChange={handleLiveRatingChange}
            />
            </>
            )}
          </div>
        </div>
      </div>

      {item.kind === "event" && rsvp?.passCode && (
        <DigitalEventPassModal
          open={passModalOpen}
          event={item.data}
          passCode={rsvp.passCode}
          guestName={currentUserName}
          onClose={() => setPassModalOpen(false)}
        />
      )}

      {(item.kind === "event" ||
        item.kind === "promotion" ||
        item.kind === "entertainment") && (
        <ReportIssueModal
          open={reportModalOpen}
          targetTitle={title}
          onClose={() => setReportModalOpen(false)}
          onSubmit={(reason, details) => {
            onSubmitReport?.({
              targetId,
              targetTitle: title,
              targetKind: item.kind,
              reason,
              details,
            });
            onNotify?.("Issue report submitted to review queue.");
          }}
        />
      )}
    </>
  );
}
