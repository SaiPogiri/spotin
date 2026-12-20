import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  Check,
  Copy,
  Edit3,
  Globe,
  Lock,
  MapPin,
  Plus,
  Share2,
  Ticket,
  Trash2,
  User,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import {
  deletePrivateEvent,
  getAllRsvps,
  getPrivateEvents,
  savePrivateEvent,
  setEventRsvp,
} from "../lib/data/SpotinDataAdapter";
import {
  buildSpotinInviteUrl,
  formatDateTime,
  shareSpotinInvite,
  shareSpotinItem,
} from "../lib/url";
import {
  fetchPendingRequestsForHost,
  resolveEventJoinMode,
  setStoredJoinMode,
  updateMemberRequestStatus,
} from "../services/eventSocialService";
import {
  deletePublicEventRow,
  updatePublicEventRow,
} from "../services/spotinService";
import type {
  AuthUser,
  EventJoinMode,
  EventMemberRow,
  LocalEventRow,
  RsvpStatus,
} from "../types/spotin";

type MyEventsTab = "hosted" | "rsvped";

interface MyEventsPageProps {
  user: AuthUser | null;
  events: LocalEventRow[];
  onEventsChange: (updater: (prev: LocalEventRow[]) => LocalEventRow[]) => void;
  onOpenDetail: (row: LocalEventRow) => void;
  onOpenSubmitEvent: () => void;
  onOpenAuth: () => void;
  onNotify: (message: string) => void;
}

interface EditDraft {
  id: string;
  isPrivate: boolean;
  title: string;
  city: string;
  venue: string;
  category: string;
  startDate: string;
  joinMode: EventJoinMode;
}

function toLocalDateInput(iso?: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export function MyEventsPage({
  user,
  events,
  onEventsChange,
  onOpenDetail,
  onOpenSubmitEvent,
  onOpenAuth,
  onNotify,
}: MyEventsPageProps) {
  const [activeTab, setActiveTab] = useState<MyEventsTab>("hosted");
  const [privateVersion, setPrivateVersion] = useState(0);
  const [rsvpVersion, setRsvpVersion] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<
    Array<{ member: EventMemberRow; event: LocalEventRow }>
  >([]);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const privateEvents = useMemo(() => {
    void privateVersion;
    return getPrivateEvents();
  }, [privateVersion]);

  const rsvpMap = useMemo(() => {
    void rsvpVersion;
    return getAllRsvps();
  }, [rsvpVersion]);

  const hostedPublicEvents = useMemo(() => {
    if (!user) return [];
    return events.filter((ev) => ev.created_by === user.$id);
  }, [events, user]);

  const hostedEvents = useMemo(() => {
    const combined = [...hostedPublicEvents, ...privateEvents];
    const seen = new Set<string>();
    return combined
      .filter((ev) => {
        if (seen.has(ev.$id)) return false;
        seen.add(ev.$id);
        return true;
      })
      .sort((a, b) => (b.$createdAt || "").localeCompare(a.$createdAt || ""));
  }, [hostedPublicEvents, privateEvents]);

  const loadPendingRequests = useCallback(async () => {
    if (!user || hostedEvents.length === 0) {
      setPendingRequests([]);
      return;
    }
    try {
      const rows = await fetchPendingRequestsForHost(hostedEvents);
      setPendingRequests(rows);
    } catch {
      // Keep current list on transient error
    }
  }, [user, hostedEvents]);

  useEffect(() => {
    void loadPendingRequests();
  }, [loadPendingRequests]);

  const handleRequestAction = async (
    event: LocalEventRow,
    memberId: string,
    status: "approved" | "declined"
  ) => {
    if (!user) return;
    setBusyRequestId(memberId);
    setActionError(null);
    try {
      await updateMemberRequestStatus({
        event,
        hostUserId: user.$id,
        memberId,
        status,
      });
      setPendingRequests((prev) => prev.filter((item) => item.member.$id !== memberId));
      onNotify(
        status === "approved"
          ? "Member approved — Event Chat unlocked for them."
          : "Join request declined."
      );
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Could not update request. Please try again."
      );
    } finally {
      setBusyRequestId(null);
    }
  };

  const rsvpedEvents = useMemo(() => {
    const pool = [...events, ...privateEvents];
    const seen = new Set<string>();
    return pool
      .flatMap((ev) => {
        if (seen.has(ev.$id)) return [];
        seen.add(ev.$id);
        const rsvp = rsvpMap[ev.$id];
        if (!rsvp || (rsvp.status !== "going" && rsvp.status !== "interested")) {
          return [];
        }
        return [{ event: ev, rsvp }];
      })
      .sort((a, b) => (b.rsvp.updatedAt || "").localeCompare(a.rsvp.updatedAt || ""));
  }, [events, privateEvents, rsvpMap]);

  const handleShareEvent = async (ev: LocalEventRow) => {
    setActionError(null);
    if (ev.visibility === "private" && ev.invite_code) {
      const outcome = await shareSpotinInvite({
        code: ev.invite_code,
        title: ev.title,
        subtitle: `${ev.venue}, ${ev.city}`,
      });
      if (outcome === "copied") {
        setCopiedId(ev.$id);
        window.setTimeout(() => setCopiedId(null), 1800);
        onNotify(`Invite link copied (code ${ev.invite_code}).`);
      } else if (outcome === "shared") {
        onNotify("Invite shared.");
      }
      return;
    }

    const outcome = await shareSpotinItem({
      id: ev.$id,
      title: ev.title,
      text: `${ev.venue}, ${ev.city}`,
    });
    if (outcome === "copied") {
      setCopiedId(ev.$id);
      window.setTimeout(() => setCopiedId(null), 1800);
      onNotify("Event link copied.");
    } else if (outcome === "shared") {
      onNotify("Event shared.");
    }
  };

  const handleCopyInviteCode = async (ev: LocalEventRow) => {
    if (!ev.invite_code) return;
    try {
      await navigator.clipboard.writeText(buildSpotinInviteUrl(ev.invite_code));
      setCopiedId(`code_${ev.$id}`);
      window.setTimeout(() => setCopiedId(null), 1800);
      onNotify(`Invite code ${ev.invite_code} link copied.`);
    } catch {
      onNotify(`Invite code: ${ev.invite_code}`);
    }
  };

  const handleStartEdit = (ev: LocalEventRow) => {
    setActionError(null);
    setConfirmDeleteId(null);
    setEditDraft({
      id: ev.$id,
      isPrivate: ev.visibility === "private",
      title: ev.title,
      city: ev.city,
      venue: ev.venue,
      category: ev.category,
      startDate: toLocalDateInput(ev.start_date),
      joinMode: resolveEventJoinMode(ev),
    });
  };

  const handleSaveEdit = async (ev: LocalEventRow) => {
    if (!editDraft) return;
    const cleanTitle = editDraft.title.trim();
    const cleanCity = editDraft.city.trim();
    const cleanVenue = editDraft.venue.trim();
    if (cleanTitle.length < 3 || !cleanCity || !cleanVenue) {
      setActionError("Please enter a valid title (3+ chars), city, and venue.");
      return;
    }

    setSavingEdit(true);
    setActionError(null);
    try {
      const nextStartIso = editDraft.startDate
        ? new Date(editDraft.startDate).toISOString()
        : ev.start_date;

      if (editDraft.isPrivate) {
        setStoredJoinMode(ev.$id, editDraft.joinMode);
        savePrivateEvent({
          ...ev,
          title: cleanTitle,
          city: cleanCity,
          venue: cleanVenue,
          category: editDraft.category.trim() || ev.category,
          start_date: nextStartIso,
          join_mode: editDraft.joinMode,
        });
        setPrivateVersion((v) => v + 1);
        onNotify("Private event updated.");
      } else {
        const updated = await updatePublicEventRow(user?.$id ?? null, ev.$id, {
          title: cleanTitle,
          city: cleanCity,
          venue: cleanVenue,
          category: editDraft.category.trim() || ev.category,
          start_date: nextStartIso,
          join_mode: editDraft.joinMode,
        });
        onEventsChange((prev) =>
          prev.map((row) =>
            row.$id === ev.$id
              ? {
                  ...row,
                  ...updated,
                  join_mode: editDraft.joinMode,
                  created_by: row.created_by ?? user?.$id ?? null,
                }
              : row
          )
        );
        onNotify("Public event updated live.");
      }
      setEditDraft(null);
    } catch (err) {
      console.error("[SpotinUpdateEvent]", err);
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Could not update event. Please try again."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEvent = async (ev: LocalEventRow) => {
    setDeletingId(ev.$id);
    setActionError(null);
    try {
      if (ev.visibility === "private") {
        deletePrivateEvent(ev.$id);
        setPrivateVersion((v) => v + 1);
        onNotify("Private event deleted.");
      } else {
        await deletePublicEventRow(user?.$id ?? null, ev.$id);
        onEventsChange((prev) => prev.filter((row) => row.$id !== ev.$id));
        onNotify("Public event deleted.");
      }
      setConfirmDeleteId(null);
    } catch (err) {
      console.error("[SpotinDeleteEvent]", err);
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Could not delete event. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpdateRsvp = (eventId: string, status: RsvpStatus) => {
    setEventRsvp(eventId, status);
    setRsvpVersion((v) => v + 1);
    onNotify(
      status === "none"
        ? "RSVP removed."
        : status === "going"
          ? "Marked as Going."
          : "Marked as Interested."
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-soft)]">
            Your Schedule &amp; Hosting
          </p>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            <CalendarCheck2 className="h-7 w-7 text-[var(--accent)]" aria-hidden={true} />
            <span>My Events</span>
          </h1>
          <p className="max-w-2xl text-sm text-[var(--muted)]">
            Manage public and private events you host, share invite links, and keep track of gatherings you&apos;ve RSVP&apos;d to.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSubmitEvent}
          className="spotin-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden={true} />
          <span>Host Event</span>
        </button>
      </div>

      {/* Guest Sign-In Prompt */}
      {!user && (
        <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent-soft)]">
              <User className="h-5 w-5" aria-hidden={true} />
            </span>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                Sign in to manage &amp; sync your hosted public events
              </h2>
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                As a Guest, your private invites and RSVPs stay on this device only. Sign in to publish live events, edit or delete them anytime, and access them across devices.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="spotin-btn-primary shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap"
          >
            Sign In / Join
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="shrink-0 text-rose-200/80 hover:text-rose-100"
          >
            <X className="h-4 w-4" aria-hidden={true} />
          </button>
        </div>
      )}

      {/* Two Clean Tabs */}
      <div
        role="tablist"
        aria-label="My Events sections"
        className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "hosted"}
          onClick={() => setActiveTab("hosted")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "hosted" ? "spotin-chip-active" : "spotin-chip-inactive"
          }`}
        >
          <CalendarDays className="h-4 w-4" aria-hidden={true} />
          <span>Hosted by Me</span>
          <span className="font-mono text-xs tabular-nums opacity-80">
            {hostedEvents.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "rsvped"}
          onClick={() => setActiveTab("rsvped")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === "rsvped" ? "spotin-chip-active" : "spotin-chip-inactive"
          }`}
        >
          <Ticket className="h-4 w-4" aria-hidden={true} />
          <span>RSVP&apos;d</span>
          <span className="font-mono text-xs tabular-nums opacity-80">
            {rsvpedEvents.length}
          </span>
        </button>
      </div>

      {/* Hosted by Me */}
      {activeTab === "hosted" && (
        hostedEvents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <CalendarDays className="mx-auto h-9 w-9 text-[var(--accent-soft)] opacity-80" aria-hidden={true} />
            <h2 className="mt-3 text-base font-semibold text-[var(--text)]">
              No hosted events yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[var(--muted)]">
              Publish a public event live for everyone in your city or create a private invite-only gathering for friends.
            </p>
            <button
              type="button"
              onClick={onOpenSubmitEvent}
              className="spotin-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden={true} />
              <span>Host Your First Event</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {pendingRequests.length > 0 && (
              <section className="space-y-3 rounded-2xl border border-amber-400/35 bg-amber-500/8 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <UserCheck className="h-4 w-4" aria-hidden={true} />
                    <span>Pending Join Requests</span>
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-xs tabular-nums">
                      {pendingRequests.length}
                    </span>
                  </h2>
                  <span className="text-[11px] text-[var(--muted)]">
                    Approve to unlock Event Chat &amp; venue details
                  </span>
                </div>
                <div className="space-y-2">
                  {pendingRequests.map(({ member, event }) => {
                    const busy = busyRequestId === member.$id;
                    return (
                      <div
                        key={member.$id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text)]">
                            {member.display_name}
                          </p>
                          <p className="truncate text-[11px] text-[var(--muted)]">
                            Wants to join <span className="text-[var(--accent-soft)]">{event.title}</span>
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRequestAction(event, member.$id, "approved")}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRequestAction(event, member.$id, "declined")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                          >
                            <UserX className="h-3.5 w-3.5" aria-hidden={true} />
                            <span>Decline</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="grid gap-4 md:grid-cols-2">
            {hostedEvents.map((ev) => {
              const isPrivate = ev.visibility === "private";
              const isEditing = editDraft?.id === ev.$id;
              const isConfirmingDelete = confirmDeleteId === ev.$id;
              const isDeleting = deletingId === ev.$id;
              const evJoinMode = resolveEventJoinMode(ev);

              return (
                <article
                  key={ev.$id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                          isPrivate
                            ? "border-amber-400/35 bg-amber-500/12 text-amber-200"
                            : "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                        }`}
                      >
                        {isPrivate ? (
                          <Lock className="h-3 w-3" aria-hidden={true} />
                        ) : (
                          <Globe className="h-3 w-3" aria-hidden={true} />
                        )}
                        <span>{isPrivate ? "Private" : "Public · Live"}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                          evJoinMode === "approval"
                            ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
                            : "border-violet-400/30 bg-violet-500/10 text-violet-200"
                        }`}
                      >
                        {evJoinMode === "approval" ? (
                          <UserCheck className="h-3 w-3" aria-hidden={true} />
                        ) : (
                          <Users className="h-3 w-3" aria-hidden={true} />
                        )}
                        <span>{evJoinMode === "approval" ? "Approval" : "Direct Join"}</span>
                      </span>
                    </div>

                    <span className="text-[11px] font-medium text-[var(--muted)]">
                      {ev.category}
                    </span>
                  </div>

                  {isEditing && editDraft ? (
                    <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3">
                      <input
                        type="text"
                        value={editDraft.title}
                        onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                        placeholder="Event title"
                        className="spotin-input w-full rounded-lg px-3 py-2 text-sm"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editDraft.city}
                          onChange={(e) => setEditDraft({ ...editDraft, city: e.target.value })}
                          placeholder="City"
                          className="spotin-input w-full rounded-lg px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={editDraft.venue}
                          onChange={(e) => setEditDraft({ ...editDraft, venue: e.target.value })}
                          placeholder="Venue"
                          className="spotin-input w-full rounded-lg px-3 py-2 text-xs"
                        />
                      </div>
                      <input
                        type="datetime-local"
                        value={editDraft.startDate}
                        onChange={(e) => setEditDraft({ ...editDraft, startDate: e.target.value })}
                        className="spotin-input w-full rounded-lg px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditDraft({ ...editDraft, joinMode: "direct" })}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                            editDraft.joinMode === "direct"
                              ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                          }`}
                        >
                          Direct Join
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDraft({ ...editDraft, joinMode: "approval" })}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                            editDraft.joinMode === "approval"
                              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                          }`}
                        >
                          Approval Join
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => void handleSaveEdit(ev)}
                          className="spotin-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          {savingEdit ? "Saving..." : "Save Changes"}
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => setEditDraft(null)}
                          className="spotin-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(ev)}
                        className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                      >
                        <h3 className="text-base font-semibold text-[var(--text)] hover:text-[var(--accent-soft)]">
                          {ev.title}
                        </h3>
                      </button>

                      <div className="space-y-1 text-xs text-[var(--muted)]">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
                          <span className="truncate">
                            {ev.venue}, {ev.city}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
                          <span>{formatDateTime(ev.start_date)}</span>
                        </p>
                      </div>
                    </>
                  )}

                  {isPrivate && ev.invite_code && !isEditing && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                          Invite Code
                        </p>
                        <p className="font-mono text-xs font-bold tracking-wider text-[var(--accent-soft)]">
                          {ev.invite_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyInviteCode(ev)}
                        className="spotin-btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        {copiedId === `code_${ev.$id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden={true} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                        )}
                        <span>{copiedId === `code_${ev.$id}` ? "Copied" : "Copy Link"}</span>
                      </button>
                    </div>
                  )}

                  {!isEditing && (
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(ev)}
                        className="spotin-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareEvent(ev)}
                        className="spotin-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        {copiedId === ev.$id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden={true} />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                        )}
                        <span>{isPrivate ? "Share Invite" : "Share"}</span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="ml-auto flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteEvent(ev)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                          >
                            {isDeleting ? "Deleting..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="spotin-btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ev.$id)}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            </div>
          </div>
        )
      )}

      {/* RSVP'd (Going / Interested) */}
      {activeTab === "rsvped" && (
        rsvpedEvents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <Ticket className="mx-auto h-9 w-9 text-[var(--accent-soft)] opacity-80" aria-hidden={true} />
            <h2 className="mt-3 text-base font-semibold text-[var(--text)]">
              No RSVP&apos;d events yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[var(--muted)]">
              Tap Going or Interested on any event in Explore Nearby or Sports to save it here.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rsvpedEvents.map(({ event: ev, rsvp }) => {
              const isGoing = rsvp.status === "going";
              return (
                <article
                  key={ev.$id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                        isGoing
                          ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                          : "border-[var(--border)] bg-[var(--accent)]/15 text-[var(--accent-soft)]"
                      }`}
                    >
                      <Check className="h-3 w-3" aria-hidden={true} />
                      <span>{isGoing ? "Going" : "Interested"}</span>
                    </span>
                    <span className="text-[11px] font-medium text-[var(--muted)]">
                      {ev.category}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDetail(ev)}
                    className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <h3 className="text-base font-semibold text-[var(--text)] hover:text-[var(--accent-soft)]">
                      {ev.title}
                    </h3>
                  </button>

                  <div className="space-y-1 text-xs text-[var(--muted)]">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
                      <span className="truncate">
                        {ev.venue}, {ev.city}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" aria-hidden={true} />
                      <span>{formatDateTime(ev.start_date)}</span>
                    </p>
                    {isGoing && rsvp.passCode && (
                      <p className="pt-1 font-mono text-[11px] font-semibold text-[var(--accent-soft)]">
                        Pass Code: {rsvp.passCode}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                    <button
                      type="button"
                      onClick={() => handleUpdateRsvp(ev.$id, isGoing ? "interested" : "going")}
                      className="spotin-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      {isGoing ? "Switch to Interested" : "Mark Going"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareEvent(ev)}
                      className="spotin-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateRsvp(ev.$id, "none")}
                      className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] hover:text-rose-200"
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
