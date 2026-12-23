import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lock,
  Share2,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  parseWhatsAppEventText,
  QUICK_PLAN_PRESETS,
} from "../lib/eventForwardParser";
import {
  ANIME_SUB_TAGS,
  INDIA_EVENT_CATEGORIES,
  SUPPORTED_LANGUAGES,
} from "../lib/categories";
import { resolveLocalCurrency } from "../lib/currency";
import { ALL_INDIA_CITIES, INDIA_STATES } from "../lib/geo";
import {
  buildSpotinInviteUrl,
  sanitizeExternalUrl,
  shareSpotinInvite,
} from "../lib/url";
import type {
  DiscoveryCategory,
  EventJoinMode,
  EventMode,
  EventVisibility,
  LanguagePreference,
  LocalEventRow,
  OrganizerType,
  SubmitDiscoveryInput,
  WatchPartyPrefill,
} from "../types/spotin";

export interface SubmitDiscoveryOutcome {
  kind: "event" | "promotion";
  visibility: EventVisibility;
  eventRow?: LocalEventRow;
  inviteCode?: string;
}

interface SubmitDiscoveryModalProps {
  open: boolean;
  defaultCity?: string;
  defaultCategory?: DiscoveryCategory;
  prefill?: WatchPartyPrefill | null;
  isSignedIn: boolean;
  onClose: () => void;
  onOpenAuth?: () => void;
  onSubmit: (
    input: SubmitDiscoveryInput
  ) => Promise<SubmitDiscoveryOutcome | void>;
  onOpenEventDetail?: (row: LocalEventRow) => void;
}

const EVENT_CATEGORIES: ReadonlyArray<DiscoveryCategory> = [
  ...INDIA_EVENT_CATEGORIES,
  "Movie Night",
  "Picnic / Outing",
  "Potluck / Dinner",
  "Game Night",
  "Other",
];

const OFFER_CATEGORIES: ReadonlyArray<DiscoveryCategory> = [
  "Restaurant Offers",
  "Goodies",
  "Places",
];

const ORGANIZER_TYPES: ReadonlyArray<OrganizerType> = [
  "Friend Group",
  "Apartment / Society",
  "Club / Community",
  "College Group",
  "Independent Host",
];

const QUICK_CITIES: ReadonlyArray<string> = ALL_INDIA_CITIES;

export function SubmitDiscoveryModal({
  open,
  defaultCity = "",
  defaultCategory = "Events",
  prefill = null,
  isSignedIn,
  onClose,
  onOpenAuth,
  onSubmit,
  onOpenEventDetail,
}: SubmitDiscoveryModalProps) {
  const [visibility, setVisibility] = useState<EventVisibility>("public");
  const [joinMode, setJoinMode] = useState<EventJoinMode>("direct");
  const [organizerType, setOrganizerType] =
    useState<OrganizerType>("Friend Group");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DiscoveryCategory>(defaultCategory);
  const [city, setCity] = useState(defaultCity || "Visakhapatnam");
  const [stateName, setStateName] = useState("");
  const [venue, setVenue] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [address, setAddress] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFreeEvent, setIsFreeEvent] = useState(true);
  const [entryFee, setEntryFee] = useState("0");
  const [mode, setMode] = useState<EventMode>("offline");
  const [animeTags, setAnimeTags] = useState<string[]>([]);
  const [maxGuests, setMaxGuests] = useState("");
  const [whatToBring, setWhatToBring] = useState("");
  const [minBill, setMinBill] = useState("");
  const [terms, setTerms] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [socialPostUrl, setSocialPostUrl] = useState("");
  const [language, setLanguage] = useState<LanguagePreference>("en");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    visibility: EventVisibility;
    title: string;
    venue: string;
    city: string;
    inviteCode?: string;
    eventRow?: LocalEventRow;
  } | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [forwardText, setForwardText] = useState("");
  const [showForwardParser, setShowForwardParser] = useState(false);
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(prefill?.category ?? defaultCategory);
    setVisibility("public");
    setJoinMode("direct");
    setMode("offline");
    setAnimeTags([]);
    setOrganizerType("Friend Group");
    setConfirmation(null);
    setInviteCopied(false);
    setError(null);
    if (prefill) {
      setTitle(prefill.title.slice(0, 200));
      setSourceUrl(prefill.sourceUrl ?? "");
      setWhatToBring(prefill.note ?? "Snacks, drinks, and good energy!");
      if (prefill.city && prefill.city !== "all") {
        setCity(prefill.city);
      } else if (defaultCity && defaultCity !== "all") {
        setCity(defaultCity);
      }
    } else if (defaultCity && defaultCity !== "all") {
      setCity(defaultCity);
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, defaultCity, defaultCategory, prefill, onClose]);

  if (!open) return null;

  const isPrivate = visibility === "private";
  const isPromoCategory =
    !isPrivate &&
    (category === "Restaurant Offers" || category === "Goodies");
  const isEventLike = !isPromoCategory;

  const handleVisibilityChange = (next: EventVisibility) => {
    setVisibility(next);
    if (
      next === "private" &&
      (category === "Restaurant Offers" || category === "Goodies" || category === "Places")
    ) {
      setCategory("Movie Night");
    }
  };

  const handleResetAndClose = () => {
    setError(null);
    setConfirmation(null);
    setInviteCopied(false);
    onClose();
  };

  const handleCopyInviteLink = async (code: string) => {
    const url = buildSpotinInviteUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isPrivate && isEventLike && !isSignedIn) {
      setError("Sign in to publish a public event live — or switch to Private / Invite-Only to create a local invite right now.");
      return;
    }

    const cleanTitle = title.trim();
    const cleanCity = city.trim();
    const cleanVenue = venue.trim();
    const cleanUrl = sourceUrl.trim();
    const safeUrl = cleanUrl ? sanitizeExternalUrl(cleanUrl) : undefined;
    const cleanSocialUrl = socialPostUrl.trim();
    const safeSocialUrl = cleanSocialUrl ? sanitizeExternalUrl(cleanSocialUrl) : undefined;

    if (cleanTitle.length < 3) {
      setError("Please enter a title (at least 3 characters).");
      return;
    }
    if (!cleanCity) {
      setError("Please enter a city.");
      return;
    }
    if (!cleanVenue) {
      setError("Please enter a venue, terrace, park, or brand name.");
      return;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setError("End date must be on or after the start date.");
      return;
    }
    if (cleanUrl && !safeUrl) {
      setError("Please enter a valid https:// link (or leave it blank).");
      return;
    }
    if (cleanSocialUrl && !safeSocialUrl) {
      setError("Please enter a valid https:// X or Instagram post link (or leave it blank).");
      return;
    }

    let parsedMinBill: number | null = null;
    if (isPromoCategory && minBill.trim()) {
      const n = Number(minBill);
      if (!Number.isFinite(n) || n < 0) {
        setError("Minimum spend must be a valid non-negative number.");
        return;
      }
      parsedMinBill = n;
    }

    let parsedFee: number | null = 0;
    if (isEventLike && !isFreeEvent && entryFee.trim()) {
      const n = Number(entryFee);
      if (!Number.isFinite(n) || n < 0) {
        setError("Entry fee must be a valid non-negative number.");
        return;
      }
      parsedFee = n;
    }

    let parsedMaxGuests: number | null = null;
    if (isEventLike && maxGuests.trim()) {
      const n = Math.floor(Number(maxGuests));
      if (!Number.isFinite(n) || n < 1 || n > 10000) {
        setError("Max guests must be between 1 and 10,000.");
        return;
      }
      parsedMaxGuests = n;
    }

    setSubmitting(true);
    try {
      const outcome = await onSubmit({
        title: cleanTitle,
        category,
        city: cleanCity,
        state: stateName.trim() || undefined,
        venue: cleanVenue,
        organizerName: organizerName.trim() || `${organizerType} · ${cleanVenue}`,
        organizerType: isEventLike ? organizerType : undefined,
        visibility: isEventLike ? visibility : "public",
        joinMode: isEventLike ? joinMode : "direct",
        address: address.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        minBill: parsedMinBill,
        entryFee: isEventLike ? parsedFee : null,
        isFreeEvent: isEventLike ? isFreeEvent : undefined,
        maxGuests: isEventLike ? parsedMaxGuests : null,
        whatToBring: isEventLike ? whatToBring.trim().slice(0, 200) || undefined : undefined,
        terms: terms.trim() || undefined,
        sourceUrl: safeUrl ?? undefined,
        socialPostUrl: safeSocialUrl ?? undefined,
        language,
        mode: isEventLike ? mode : undefined,
        anime_tags:
          isEventLike && category === "Anime & Manga" && animeTags.length > 0
            ? animeTags
            : undefined,
      });

      setConfirmation({
        visibility: outcome?.visibility ?? (isEventLike ? visibility : "public"),
        title: cleanTitle,
        venue: cleanVenue,
        city: cleanCity,
        inviteCode: outcome?.inviteCode,
        eventRow: outcome?.eventRow,
      });

      setTitle("");
      setVenue("");
      setStateName("");
      setOrganizerName("");
      setAddress("");
      setStartDate("");
      setEndDate("");
      setIsFreeEvent(true);
      setEntryFee("0");
      setMaxGuests("");
      setWhatToBring("");
      setMinBill("");
      setTerms("");
      setSourceUrl("");
      setSocialPostUrl("");
      setLanguage("en");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not publish event. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-discovery-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleResetAndClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-7">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />
        <button
          type="button"
          onClick={handleResetAndClose}
          aria-label="Close submission dialog"
          className="absolute right-3.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)] active:scale-[0.96] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        {confirmation ? (
          confirmation.visibility === "private" && confirmation.inviteCode ? (
            <div className="space-y-5 py-6 text-center">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)]">
                <Lock className="h-7 w-7" aria-hidden={true} />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--accent)]">
                  Private Invite-Only Event Ready
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text)]">
                  {confirmation.title}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--muted)]">
                  This gathering is hidden from public feeds, maps, and search. Share the
                  invite code or link below with your apartment, friends, or group.
                </p>
              </div>

              <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-[var(--accent)]/30 bg-[var(--surface-elevated)] p-4 text-left">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    Invite Code
                  </span>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-2xl font-bold tracking-widest text-[var(--accent)]">
                      {confirmation.inviteCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyInviteLink(confirmation.inviteCode!)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                    >
                      {inviteCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden={true} />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <p className="truncate rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[11px] text-[var(--muted)]">
                  {buildSpotinInviteUrl(confirmation.inviteCode)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void shareSpotinInvite({
                      code: confirmation.inviteCode!,
                      title: confirmation.title,
                      subtitle: `${confirmation.venue}, ${confirmation.city}`,
                    })
                  }
                  className="spotin-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
                >
                  <Share2 className="h-4 w-4" aria-hidden={true} />
                  <span>Share Invite Link</span>
                </button>
                {confirmation.eventRow && onOpenEventDetail && (
                  <button
                    type="button"
                    onClick={() => {
                      const row = confirmation.eventRow!;
                      handleResetAndClose();
                      onOpenEventDetail(row);
                    }}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                  >
                    Open Event Details
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-8 text-center">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-8 w-8" aria-hidden={true} />
              </div>
              <h2 className="font-display text-2xl font-bold text-[var(--text)]">
                Event Published Live!
              </h2>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--muted)]">
                Your event is now live immediately for everyone on Spotin Web &amp; Android, tagged as{" "}
                <strong className="text-[var(--text)]">Community Submitted</strong>. Other members
                can RSVP, comment, or report issues.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="spotin-btn-primary rounded-xl px-6 py-2.5 text-sm font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          )
        ) : (
          <>
            <div className="pr-10">
              <p className="text-xs font-semibold text-[var(--accent)]">
                Apartments · Friend Groups · Clubs · Any Host
              </p>
              <h2
                id="submit-discovery-title"
                className="mt-1 font-display text-2xl font-bold text-[var(--text)]"
              >
                Host or Submit an Event
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {isSignedIn
                  ? "Organize a terrace movie night, society potluck, Sunday picnic, or public meetup — free to host."
                  : "Anyone can host a public community event or a private invite-only gathering for friends and neighbors."}
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              {/* Quick Spontaneous Plans ("Who's Down Tonight?") & WhatsApp Forward Parser */}
              <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Quick Plan or Paste WhatsApp Forward</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowForwardParser((v) => !v)}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                  >
                    {showForwardParser ? "Hide Parser" : "Paste Forward Text"}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PLAN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setTitle(preset.title);
                        setCategory(preset.category);
                        setMaxGuests(preset.maxGuests);
                        setWhatToBring(preset.whatToBring);
                        setIsFreeEvent(preset.isFree);
                        if (preset.isFree) setEntryFee("0");
                        setParseFeedback(`Preset applied: ${preset.label}`);
                      }}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {showForwardParser && (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={3}
                      value={forwardText}
                      onChange={(e) => setForwardText(e.target.value)}
                      placeholder="Paste any messy WhatsApp/Instagram event forward here (e.g. 'Box Cricket tomorrow 7pm @ Rush Arena Vizag, ₹250, need 6 players')..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseWhatsAppEventText(forwardText);
                        if (parsed.matchedFields.length === 0) {
                          setParseFeedback("Could not detect event details — try adding venue, city, or time.");
                          return;
                        }
                        if (parsed.title) setTitle(parsed.title);
                        if (parsed.city) setCity(parsed.city);
                        if (parsed.venue) setVenue(parsed.venue);
                        if (parsed.startDateInput) setStartDate(parsed.startDateInput);
                        if (typeof parsed.isFree === "boolean") setIsFreeEvent(parsed.isFree);
                        if (parsed.entryFee) setEntryFee(parsed.entryFee);
                        if (parsed.maxGuests) setMaxGuests(parsed.maxGuests);
                        if (parsed.category) setCategory(parsed.category);
                        if (parsed.mode) setMode(parsed.mode);
                        if (parsed.sourceUrl) setSourceUrl(parsed.sourceUrl);
                        if (parsed.whatToBring) setWhatToBring(parsed.whatToBring);
                        setParseFeedback(`Auto-filled: ${parsed.matchedFields.join(", ")}`);
                      }}
                      className="spotin-btn-primary inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Auto-Fill Details</span>
                    </button>
                  </div>
                )}

                {parseFeedback && (
                  <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                    {parseFeedback}
                  </p>
                )}
              </div>

              {/* Visibility Toggle */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--text)]">
                  Who can see this event?
                </span>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleVisibilityChange("public")}
                    aria-pressed={!isPrivate}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      !isPrivate
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/40"
                    }`}
                  >
                    <Globe
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        !isPrivate ? "text-[var(--accent)]" : "text-[var(--muted)]"
                      }`}
                      aria-hidden={true}
                    />
                    <span>
                      <span className="block text-xs font-semibold text-[var(--text)]">
                        Public Event
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--muted)]">
                        Listed live on Nearby, Map, Sports &amp; Home right away.
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVisibilityChange("private")}
                    aria-pressed={isPrivate}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      isPrivate
                        ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/12 text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent-secondary)]/50"
                    }`}
                  >
                    <Lock
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isPrivate ? "text-[var(--accent-secondary)]" : "text-[var(--muted)]"
                      }`}
                      aria-hidden={true}
                    />
                    <span>
                      <span className="block text-xs font-semibold text-[var(--text)]">
                        Private / Invite-Only
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--muted)]">
                        Hidden from public search. Share via link or invite code.
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Join Mode Toggle (Direct Join vs Approval Join) */}
              {isEventLike && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[var(--text)]">
                    How can people join &amp; unlock Group Chat?
                  </span>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setJoinMode("direct")}
                      aria-pressed={joinMode === "direct"}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        joinMode === "direct"
                          ? "border-emerald-400/60 bg-emerald-500/10 text-[var(--text)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-emerald-400/40"
                      }`}
                    >
                      <Users
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          joinMode === "direct" ? "text-emerald-300" : "text-[var(--muted)]"
                        }`}
                        aria-hidden={true}
                      />
                      <span>
                        <span className="block text-xs font-semibold text-[var(--text)]">
                          Direct Join
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-[var(--muted)]">
                          Instant join — unlocks event group chat right away.
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setJoinMode("approval")}
                      aria-pressed={joinMode === "approval"}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        joinMode === "approval"
                          ? "border-amber-400/60 bg-amber-500/10 text-[var(--text)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-amber-400/40"
                      }`}
                    >
                      <UserCheck
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          joinMode === "approval" ? "text-amber-300" : "text-[var(--muted)]"
                        }`}
                        aria-hidden={true}
                      />
                      <span>
                        <span className="block text-xs font-semibold text-[var(--text)]">
                          Approval Join
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-[var(--muted)]">
                          Approve requests in My Events before chat &amp; address unlock.
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Friendly Guest Mode Notice */}
              {!isSignedIn && isEventLike && !isPrivate && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/35 bg-violet-500/10 p-3.5">
                  <p className="text-xs text-[var(--text)]">
                    <strong className="font-semibold text-[var(--accent-soft)]">
                      Sign in to publish public events
                    </strong>{" "}
                    so everyone on Web &amp; Android can discover and join.
                  </p>
                  {onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        handleResetAndClose();
                        onOpenAuth();
                      }}
                      className="spotin-btn-primary shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                    >
                      Sign In
                    </button>
                  )}
                </div>
              )}

              {/* Organizer Type Pills */}
              {isEventLike && (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-[var(--text)]">
                    Organizer Type
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ORGANIZER_TYPES.map((type) => {
                      const active = organizerType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setOrganizerType(type)}
                          className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
                          }`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="disc-title"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  {isPrivate ? "Gathering Title *" : "Event / Offer Title *"}
                </label>
                <input
                  id="disc-title"
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isPrivate
                      ? "e.g., Block B Terrace Movie Night or Sunday Picnic"
                      : "e.g., Sunday Box Cricket Cup or Indie Film Meetup"
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="disc-category"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    Category *
                  </label>
                  <select
                    id="disc-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DiscoveryCategory)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <optgroup label="Events & Gatherings">
                      {EVENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </optgroup>
                    {!isPrivate && (
                      <optgroup label="Offers & Places">
                        {OFFER_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="disc-city"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    Town / City / Area *
                  </label>
                  <input
                    id="disc-city"
                    type="text"
                    required
                    maxLength={120}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Any city, town, or village..."
                    list="spotin-city-options"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <datalist id="spotin-city-options">
                    {QUICK_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="disc-state"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    State (optional)
                  </label>
                  <select
                    id="disc-state"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="">Select state...</option>
                    {INDIA_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isEventLike && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text)] mr-1">
                      Mode
                    </span>
                    {(["offline", "online", "hybrid"] as const).map((option) => {
                      const active = mode === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setMode(option)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>

                  {category === "Anime & Manga" && (
                    <div className="space-y-1.5 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3">
                      <span className="block text-xs font-semibold text-[var(--text)]">
                        Anime &amp; Manga Sub-Tags (optional)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ANIME_SUB_TAGS.map((tag) => {
                          const active = animeTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setAnimeTags((prev) =>
                                  prev.includes(tag)
                                    ? prev.filter((t) => t !== tag)
                                    : [...prev, tag]
                                )
                              }
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                active
                                  ? "border-violet-400/60 bg-violet-500/20 text-violet-200"
                                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="disc-venue"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    {isPromoCategory
                      ? "Brand / Cafe *"
                      : isPrivate
                        ? "Venue / Apartment / Spot *"
                        : "Venue / Ground *"}
                  </label>
                  <input
                    id="disc-venue"
                    type="text"
                    required
                    maxLength={200}
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder={
                      isPromoCategory
                        ? "Roastery or store name"
                        : isPrivate
                          ? "Clubhouse terrace, Block A lawn..."
                          : "Turf, campus, or park name"
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="disc-org"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    Host / Group Name
                  </label>
                  <input
                    id="disc-org"
                    type="text"
                    maxLength={160}
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    placeholder={
                      isPrivate ? "e.g., Greenview Society or Rahul" : "Your club, team, or name"
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="disc-address"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  {isPrivate ? "Location Landmark (only shared with invitees)" : "Public Area / Landmark"}
                </label>
                <input
                  id="disc-address"
                  type="text"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Neighborhood, park gate, or clubhouse"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="disc-start"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    Start Date
                  </label>
                  <input
                    id="disc-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="disc-end"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    End / Expiry Date
                  </label>
                  <input
                    id="disc-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Lightweight Group Features */}
              {isEventLike && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="disc-max-guests"
                      className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text)]"
                    >
                      <Users className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                      <span>Max Guests</span>
                    </label>
                    <input
                      id="disc-max-guests"
                      type="number"
                      min={1}
                      max={10000}
                      step="1"
                      value={maxGuests}
                      onChange={(e) => setMaxGuests(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="disc-bring"
                      className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                    >
                      What to Bring (optional)
                    </label>
                    <input
                      id="disc-bring"
                      type="text"
                      maxLength={200}
                      value={whatToBring}
                      onChange={(e) => setWhatToBring(e.target.value)}
                      placeholder="e.g., Snacks, mat, board game, badminton racket"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {isEventLike && (
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={isFreeEvent}
                      onChange={(e) => {
                        setIsFreeEvent(e.target.checked);
                        if (e.target.checked) setEntryFee("0");
                      }}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>Free gathering (unlocks Digital Event Pass QR)</span>
                  </label>
                  {!isFreeEvent && (
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--muted)]">
                        Entry ({resolveLocalCurrency(city).symbol}):
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={entryFee}
                        onChange={(e) => setEntryFee(e.target.value)}
                        className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)]"
                      />
                    </div>
                  )}
                </div>
              )}

              {isPromoCategory && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="disc-minbill"
                      className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                    >
                      Min Spend ({resolveLocalCurrency(city).symbol}) — 0 Free
                    </label>
                    <input
                      id="disc-minbill"
                      type="number"
                      min={0}
                      step="0.01"
                      value={minBill}
                      onChange={(e) => setMinBill(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="disc-terms"
                      className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                    >
                      Offer Terms
                    </label>
                    <input
                      id="disc-terms"
                      type="text"
                      maxLength={500}
                      value={terms}
                      onChange={(e) => setTerms(e.target.value)}
                      placeholder="Show movie stub, weekdays only..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="disc-url"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  Official Link / Info Page (https:// optional)
                </label>
                <input
                  id="disc-url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://example.com/event-page"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="disc-social-url"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    X / Instagram Post Link (optional)
                  </label>
                  <input
                    id="disc-social-url"
                    type="url"
                    value={socialPostUrl}
                    onChange={(e) => setSocialPostUrl(e.target.value)}
                    placeholder="https://instagram.com/p/..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="disc-language"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                  >
                    Primary Language
                  </label>
                  <select
                    id="disc-language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label} ({lang.nativeLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!isPrivate && (
                <div
                  role="note"
                  className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/10 p-3 text-[11px] leading-relaxed text-indigo-800 dark:text-indigo-200"
                >
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                  <span>
                    Avoid posting personal phone numbers, payment info, or private flat numbers in
                    public listings.
                  </span>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="spotin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
                >
                  {isPrivate && <Lock className="h-3.5 w-3.5" aria-hidden={true} />}
                  <span>
                    {submitting
                      ? "Publishing..."
                      : isPrivate
                        ? "Create Private Invite"
                        : "Publish Event Live"}
                  </span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
