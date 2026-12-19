import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { VerificationBadge } from "../components/VerificationBadge";
import { formatLocalCurrency } from "../lib/currency";
import { computeAnonymousStats } from "../lib/data/SpotinDataAdapter";
import { formatDateTime, formatRelativeTime, formatShortDate } from "../lib/url";
import type {
  ListingReport,
  LocalEventRow,
  PendingSubmission,
  PromotionRow,
  ReviewQueueStatus,
  SyncHealthLog,
  VerificationStatus,
} from "../types/spotin";

type AdminTab = "pending" | "reported" | "manage" | "sync";

interface ReviewQueuePageProps {
  events: LocalEventRow[];
  promotions: PromotionRow[];
  entertainmentCount: number;
  submissions: PendingSubmission[];
  reports: ListingReport[];
  syncHealth: SyncHealthLog;
  onModerate: (
    submissionId: string,
    queueStatus: ReviewQueueStatus,
    verificationStatus: VerificationStatus
  ) => void;
  onResolveReport: (reportId: string) => void;
  onUpdateEventStatus: (
    eventId: string,
    status: VerificationStatus,
    previousStartDate?: string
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
    label: "Officially Listed",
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
  reports,
  syncHealth,
  onModerate,
  onResolveReport,
  onUpdateEventStatus,
  onOpenSubmitEvent,
  onBack,
}: ReviewQueuePageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("pending");

  const stats = useMemo(
    () =>
      computeAnonymousStats({
        events,
        promotions,
        entertainmentCount,
      }),
    [events, promotions, entertainmentCount]
  );

  const openReports = useMemo(
    () => reports.filter((r) => r.status === "open"),
    [reports]
  );

  const statCards = [
    { label: "Active Listings", value: stats.activeListings, Icon: Sparkles },
    { label: "Cities Covered", value: stats.citiesCovered, Icon: MapPin },
    { label: "Community Reviews", value: stats.totalReviews, Icon: Star },
    { label: "Comments & Replies", value: stats.totalComments, Icon: MessageSquare },
    { label: "Open Reports", value: openReports.length, Icon: Flag },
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

  const tabs: Array<{ id: AdminTab; label: string; count?: number }> = [
    {
      id: "pending",
      label: "Pending Approvals",
      count: submissions.filter((s) => s.status === "pending_review").length,
    },
    { id: "reported", label: "Reported Listings", count: openReports.length },
    { id: "manage", label: "Manage Events", count: events.length },
    { id: "sync", label: "Sync Health & Logs", count: syncHealth.failures.length },
  ];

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
            Admin &amp; Moderation Dashboard
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Trust &amp; Moderation
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Review organizer submissions, resolve reported listings, manage live event
            statuses, and monitor feed freshness in one workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSubmitEvent}
          className="spotin-btn-primary inline-flex items-center gap-1.5 self-start rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 lg:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden={true} />
          <span>Add Event Manually</span>
        </button>
      </div>

      {/* Snapshot Stats */}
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

      {/* 4-Tab Bar */}
      <div
        role="tablist"
        aria-label="Moderation dashboard sections"
        className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    active ? "bg-black/20 text-[var(--accent-fg)]" : "bg-[var(--surface-elevated)] text-[var(--text)]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Pending Approvals */}
      {activeTab === "pending" && (
        <section className="space-y-4">
          {sortedSubmissions.length === 0 ? (
            <div className="spotin-card space-y-3 rounded-2xl p-10 text-center">
              <ShieldCheck
                className="mx-auto h-8 w-8 text-[var(--accent)]"
                aria-hidden={true}
              />
              <p className="font-display text-xl font-semibold text-[var(--text)]">
                No submissions waiting right now
              </p>
              <p className="mx-auto max-w-md text-sm text-[var(--muted)]">
                New organizer submissions appear here for quick approval and verification.
              </p>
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
                    className="spotin-card space-y-4 rounded-2xl p-5"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <VerificationBadge status={entry.row.verification_status} />
                        <span className="text-xs text-[var(--muted)]">
                          {entry.row.category} · Submitted{" "}
                          {formatRelativeTime(entry.submittedAt)}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[var(--text)]">
                        {entry.row.title}
                      </h3>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin
                            className="h-3.5 w-3.5 text-[var(--accent)]"
                            aria-hidden={true}
                          />
                          <span>
                            {eventRow ? eventRow.venue : promoRow?.brand} · {entry.row.city}
                          </span>
                        </span>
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
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
                      <button
                        type="button"
                        onClick={() =>
                          onModerate(entry.id, "approved", "source_verified")
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Approve (Source Verified)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onModerate(
                            entry.id,
                            "officially_confirmed",
                            "officially_listed"
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-3.5 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20"
                      >
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Mark Officially Listed</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onModerate(entry.id, "rejected", "cancelled")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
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
      )}

      {/* Tab 2: Reported Listings */}
      {activeTab === "reported" && (
        <section className="space-y-4">
          {reports.length === 0 ? (
            <div className="spotin-card space-y-2 rounded-2xl p-10 text-center">
              <Flag className="mx-auto h-8 w-8 text-[var(--muted)]" aria-hidden={true} />
              <p className="font-display text-lg font-semibold text-[var(--text)]">
                No reported listings
              </p>
              <p className="text-xs text-[var(--muted)]">
                Flags sent via &ldquo;Report Issue&rdquo; on any event or listing appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="spotin-card space-y-3 rounded-2xl p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold text-rose-400">
                          {report.reason}
                        </span>
                        <span className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] capitalize text-[var(--muted)]">
                          {report.status}
                        </span>
                        <span className="text-xs text-[var(--muted)]">
                          {formatRelativeTime(report.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[var(--text)]">
                        {report.targetTitle}
                      </h3>
                      {report.details && (
                        <p className="text-xs text-[var(--muted)]">{report.details}</p>
                      )}
                    </div>
                  </div>

                  {report.status === "open" && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        onClick={() => onResolveReport(report.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Mark Resolved</span>
                      </button>
                      {report.targetKind === "event" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateEventStatus(report.targetId, "date_changed");
                              onResolveReport(report.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-400 hover:bg-amber-500/20"
                          >
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Flag Date Changed</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateEventStatus(report.targetId, "cancelled");
                              onResolveReport(report.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Mark Cancelled</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Manage Events */}
      {activeTab === "manage" && (
        <section className="space-y-3">
          {events.slice(0, 30).map((evt) => (
            <article
              key={evt.$id}
              className="spotin-card flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge status={evt.verification_status} />
                  <span className="text-[11px] font-medium text-[var(--accent)]">
                    {evt.category}
                  </span>
                  <span className="text-[11px] text-[var(--muted)]">
                    {evt.city} · {formatShortDate(evt.start_date)}
                  </span>
                </div>
                <h3 className="truncate font-display text-base font-semibold text-[var(--text)]">
                  {evt.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateEventStatus(evt.$id, "source_verified")}
                  className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-400 hover:bg-cyan-500/20"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEventStatus(evt.$id, "date_changed", evt.start_date)
                  }
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-400 hover:bg-amber-500/20"
                >
                  Date Changed
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateEventStatus(evt.$id, "cancelled")}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20"
                >
                  Cancel
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Tab 4: Sync Health & Logs */}
      {activeTab === "sync" && (
        <section className="space-y-4">
          <div className="spotin-card space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-emerald-400" aria-hidden={true} />
                <div>
                  <h3 className="font-display text-lg font-semibold text-[var(--text)]">
                    Feed Freshness Status
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    Last refreshed {formatDateTime(syncHealth.lastSyncAt)} (
                    {formatRelativeTime(syncHealth.lastSyncAt)})
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                  syncHealth.status === "healthy"
                    ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-400"
                    : syncHealth.status === "partial"
                      ? "border-amber-500/30 bg-amber-500/12 text-amber-400"
                      : "border-rose-500/30 bg-rose-500/12 text-rose-400"
                }`}
              >
                {syncHealth.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Entertainment Items", value: entertainmentCount },
                { label: "Active Events", value: events.length },
                { label: "Duplicates Filtered", value: syncHealth.counts.duplicatesRemoved },
                { label: "Dates Updated", value: syncHealth.counts.datesChanged },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3"
                >
                  <p className="font-display text-xl font-bold tabular-nums text-[var(--text)]">
                    {item.value}
                  </p>
                  <p className="text-[11px] text-[var(--muted)]">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="spotin-card space-y-3 rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
              <h3 className="font-display text-base font-semibold text-[var(--text)]">
                Recent Source Warnings ({syncHealth.failures.length})
              </h3>
            </div>
            {syncHealth.failures.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No source warnings recorded in the latest refresh cycle.
              </p>
            ) : (
              <div className="space-y-2">
                {syncHealth.failures.map((entry, index) => (
                  <div
                    key={`${entry.source}-${index}`}
                    className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 text-xs"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                      aria-hidden={true}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--text)]">
                        {entry.source}
                      </p>
                      <p className="text-[var(--muted)]">{entry.reason}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--muted)]">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default ReviewQueuePage;
