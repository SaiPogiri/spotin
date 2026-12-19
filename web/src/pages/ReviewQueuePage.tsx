import { useMemo } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  XCircle,
} from "lucide-react";
import { VerificationBadge } from "../components/VerificationBadge";
import { formatLocalCurrency } from "../lib/currency";
import { computeAnonymousStats } from "../lib/data/SpotinDataAdapter";
import { formatDateTime, formatRelativeTime } from "../lib/url";
import type {
  LocalEventRow,
  PendingSubmission,
  PromotionRow,
  ReviewQueueStatus,
  VerificationStatus,
} from "../types/spotin";

interface ReviewQueuePageProps {
  events: LocalEventRow[];
  promotions: PromotionRow[];
  entertainmentCount: number;
  submissions: PendingSubmission[];
  onModerate: (
    submissionId: string,
    queueStatus: ReviewQueueStatus,
    verificationStatus: VerificationStatus
  ) => void;
  onOpenSubmitEvent: () => void;
  onBack: () => void;
}

const STATUS_LABELS: Record<ReviewQueueStatus, { label: string; className: string }> = {
  pending_review: {
    label: "Pending Review",
    className: "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  approved: {
    label: "Approved",
    className: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  officially_confirmed: {
    label: "Officially Confirmed",
    className: "border-[var(--accent)]/40 bg-[var(--accent)]/12 text-[var(--accent)]",
  },
  rejected: {
    label: "Declined",
    className: "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
};

export function ReviewQueuePage({
  events,
  promotions,
  entertainmentCount,
  submissions,
  onModerate,
  onOpenSubmitEvent,
  onBack,
}: ReviewQueuePageProps) {
  const stats = useMemo(
    () =>
      computeAnonymousStats({
        events,
        promotions,
        entertainmentCount,
      }),
    [events, promotions, entertainmentCount]
  );

  const statCards = [
    { label: "Active Listings", value: stats.activeListings, Icon: Sparkles },
    { label: "Cities Covered", value: stats.citiesCovered, Icon: MapPin },
    { label: "Community Reviews", value: stats.totalReviews, Icon: Star },
    { label: "Comments & Replies", value: stats.totalComments, Icon: MessageSquare },
    { label: "Event RSVPs", value: stats.rsvpCount, Icon: Ticket },
    { label: "Pending Review", value: stats.pendingReviews, Icon: ShieldCheck },
  ];

  const sortedSubmissions = useMemo(
    () =>
      [...submissions].sort((a, b) => {
        if (a.status === "pending_review" && b.status !== "pending_review") return -1;
        if (a.status !== "pending_review" && b.status === "pending_review") return 1;
        return b.submittedAt.localeCompare(a.submittedAt);
      }),
    [submissions]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden={true} />
            <span>Back to Home</span>
          </button>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Community Trust &amp; Submissions
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Review Queue
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Review new local events and community offers submitted by organizers. Confirm
            official listings, approve trusted finds, or decline incomplete entries.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSubmitEvent}
          className="spotin-btn-primary self-start rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 lg:self-auto"
        >
          + Host or Submit an Event
        </button>
      </div>

      {/* Anonymous Snapshot Stats */}
      <section aria-labelledby="community-stats-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="community-stats-heading"
            className="font-display text-lg font-semibold text-[var(--text)]"
          >
            Platform Snapshot
          </h2>
          <span className="text-xs text-[var(--muted)]">
            Anonymous totals only — no personal tracking
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {statCards.map((card) => {
            const Icon = card.Icon;
            return (
              <div
                key={card.label}
                className="spotin-card flex flex-col justify-between rounded-2xl p-4"
              >
                <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                <div className="mt-3">
                  <p className="font-display text-2xl font-bold tabular-nums text-[var(--text)]">
                    {card.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">{card.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Moderation Queue */}
      <section aria-labelledby="submissions-queue-heading" className="space-y-4">
        <h2
          id="submissions-queue-heading"
          className="font-display text-xl font-semibold text-[var(--text)]"
        >
          Organizer Submissions ({sortedSubmissions.length})
        </h2>

        {sortedSubmissions.length === 0 ? (
          <div className="spotin-card rounded-2xl p-10 text-center space-y-3">
            <ShieldCheck
              className="mx-auto h-8 w-8 text-[var(--accent)]"
              aria-hidden={true}
            />
            <p className="font-display text-xl font-semibold text-[var(--text)]">
              No submissions waiting right now
            </p>
            <p className="mx-auto max-w-md text-sm text-[var(--muted)]">
              First-time event organizers and local hosts can submit gatherings or offers
              in under a minute. New entries appear here for quick review.
            </p>
            <button
              type="button"
              onClick={onOpenSubmitEvent}
              className="spotin-btn-primary mt-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
            >
              Submit First Event
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedSubmissions.map((entry) => {
              const badge = STATUS_LABELS[entry.status];
              const isEvent = entry.kind === "event";
              const eventRow = isEvent ? (entry.row as LocalEventRow) : null;
              const promoRow = !isEvent ? (entry.row as PromotionRow) : null;

              return (
                <article
                  key={entry.id}
                  className="spotin-card rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <VerificationBadge status={entry.row.verification_status} />
                        <span className="text-xs text-[var(--muted)]">
                          {entry.row.category} · Submitted {formatRelativeTime(entry.submittedAt)}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[var(--text)]">
                        {entry.row.title}
                      </h3>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                          <span>
                            {eventRow ? eventRow.venue : promoRow?.brand} · {entry.row.city}
                          </span>
                        </span>
                        {eventRow?.organizer_name && (
                          <span>Hosted by {eventRow.organizer_name}</span>
                        )}
                        {eventRow && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Calendar className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>{formatDateTime(eventRow.start_date)}</span>
                          </span>
                        )}
                        {eventRow && typeof eventRow.entry_fee === "number" && (
                          <span className="font-semibold text-[var(--text)]">
                            {eventRow.entry_fee === 0
                              ? "Free entry"
                              : formatLocalCurrency(eventRow.entry_fee, eventRow.city)}
                          </span>
                        )}
                        {promoRow && (
                          <span className="font-semibold text-[var(--text)]">
                            {promoRow.min_bill === 0
                              ? "Free perk"
                              : `Min ${formatLocalCurrency(promoRow.min_bill, promoRow.city)}`}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {promoRow?.benefit_details && (
                    <p className="text-xs leading-relaxed text-[var(--muted)]">
                      {promoRow.benefit_details}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        onModerate(entry.id, "approved", "community_confirmed")
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Approve</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onModerate(
                          entry.id,
                          "officially_confirmed",
                          "officially_confirmed"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3.5 py-2 text-xs font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent)]/20"
                    >
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Mark Officially Confirmed</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onModerate(entry.id, "rejected", "expired")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/20 dark:text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Decline</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default ReviewQueuePage;
