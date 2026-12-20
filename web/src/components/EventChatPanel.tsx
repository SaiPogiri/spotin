import { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { formatRelativeTime } from "../lib/url";
import {
  deleteEventMessage,
  fetchEventMessages,
  sendEventMessage,
} from "../services/eventSocialService";
import type {
  AuthUser,
  EventJoinMode,
  EventMemberStatus,
  EventMessageRow,
  LocalEventRow,
} from "../types/spotin";

const MAX_MESSAGE_CHARS = 500;

interface EventChatPanelProps {
  event: LocalEventRow;
  currentUser: AuthUser | null;
  joinMode: EventJoinMode;
  memberStatus: EventMemberStatus | null;
  isHost: boolean;
  joining: boolean;
  onJoinOrRequest: () => void;
  onOpenAuth?: () => void;
  onNotify?: (message: string) => void;
}

export function EventChatPanel({
  event,
  currentUser,
  joinMode,
  memberStatus,
  isHost,
  joining,
  onJoinOrRequest,
  onOpenAuth,
  onNotify,
}: EventChatPanelProps) {
  const [messages, setMessages] = useState<EventMessageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [storageMode, setStorageMode] = useState<"appwrite" | "local">("local");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canChat = Boolean(currentUser && (isHost || memberStatus === "approved"));

  const loadMessages = useCallback(async () => {
    if (!canChat) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchEventMessages(event.$id);
      setMessages(res.messages);
      setStorageMode(res.storage);
    } catch {
      setError("Could not load chat messages right now.");
    } finally {
      setLoading(false);
    }
  }, [canChat, event.$id]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !canChat) return;
    const text = draft.trim();
    if (!text) return;
    setSending(true);
    setError(null);
    try {
      const res = await sendEventMessage({
        event,
        user: currentUser,
        text,
      });
      setMessages((prev) => [...prev, res.message]);
      setStorageMode(res.storage);
      setDraft("");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not send message. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msg: EventMessageRow) => {
    if (!currentUser) return;
    setDeletingId(msg.$id);
    setError(null);
    try {
      await deleteEventMessage({
        event,
        userId: currentUser.$id,
        message: msg,
      });
      setMessages((prev) => prev.filter((row) => row.$id !== msg.$id));
      onNotify?.("Message deleted.");
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not delete message."
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!currentUser) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent-soft)]">
          <Lock className="h-5 w-5" aria-hidden={true} />
        </span>
        <h3 className="mt-3 text-sm font-semibold text-[var(--text)]">
          Sign in to join &amp; chat
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
          Group chat is text-only and reserved for the host and approved attendees. Sign in free to join this event.
        </p>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="spotin-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            <span>Sign In to Join</span>
          </button>
        )}
      </div>
    );
  }

  if (!canChat) {
    const isPending = memberStatus === "pending";
    const isDeclined = memberStatus === "declined";
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent-soft)]">
          {isPending ? (
            <Clock className="h-5 w-5" aria-hidden={true} />
          ) : (
            <Lock className="h-5 w-5" aria-hidden={true} />
          )}
        </span>
        <h3 className="mt-3 text-sm font-semibold text-[var(--text)]">
          {isPending
            ? "Waiting for host approval"
            : isDeclined
              ? "Request not approved"
              : joinMode === "approval"
                ? "Approval required to unlock Event Chat"
                : "Join this event to unlock Group Chat"}
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
          {isPending
            ? "Your request has been sent to the host. Once approved, this group chat (and any private venue details) unlocks automatically."
            : isDeclined
              ? "The host declined your earlier request. You can request to join again if plans change."
              : joinMode === "approval"
                ? "Send a join request to the host. Only approved attendees can enter the group chat."
                : "Tap Join Event for instant access to the text-only group chat with the host and other attendees."}
        </p>
        {!isPending && (
          <button
            type="button"
            disabled={joining}
            onClick={onJoinOrRequest}
            className="spotin-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden={true} />
            <span>
              {joining
                ? "Submitting..."
                : joinMode === "approval"
                  ? "Request to Join"
                  : "Join Event"}
            </span>
          </button>
        )}
      </div>
    );
  }

  const remainingChars = MAX_MESSAGE_CHARS - draft.length;

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-[var(--accent-soft)]" aria-hidden={true} />
          <h3 className="text-sm font-semibold text-[var(--text)]">Event Group Chat</h3>
          {isHost && (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
              <ShieldCheck className="h-3 w-3" aria-hidden={true} />
              <span>Host</span>
            </span>
          )}
        </div>
        <span className="text-[11px] text-[var(--muted)]">
          Text-only · max 500 chars{storageMode === "local" ? " · device preview" : ""}
        </span>
      </div>

      <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
        {loading ? (
          <p className="py-8 text-center text-xs text-[var(--muted)]">Loading messages...</p>
        ) : messages.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs font-medium text-[var(--text)]">No messages yet</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">
              Say hello, coordinate meet-up spots, or confirm timing with the group.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.user_id === currentUser.$id;
            const isMsgHost = Boolean(event.created_by && msg.user_id === event.created_by);
            const canDelete = isOwn || isHost;
            return (
              <div
                key={msg.$id}
                className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
              >
                <div
                  className={`group max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-xs ${
                    isOwn
                      ? "border-violet-400/35 bg-violet-500/18 text-[var(--text)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                  }`}
                >
                  <div className="mb-1 flex items-center gap-2 text-[10px] text-[var(--muted)]">
                    <span className="font-semibold text-[var(--accent-soft)]">
                      {isOwn ? "You" : msg.display_name}
                    </span>
                    {isMsgHost && (
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-semibold text-violet-200">
                        Host
                      </span>
                    )}
                    <span className="font-mono tabular-nums">
                      {formatRelativeTime(msg.created_at)}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === msg.$id}
                        onClick={() => void handleDelete(msg)}
                        aria-label="Delete message"
                        className="ml-auto inline-flex items-center text-[var(--muted)] transition-colors hover:text-rose-300 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden={true} />
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] font-medium text-rose-200"
        >
          {error}
        </p>
      )}

      <form onSubmit={(e) => void handleSend(e)} className="space-y-1.5 border-t border-[var(--border)] pt-3">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            maxLength={MAX_MESSAGE_CHARS}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend(e);
              }
            }}
            placeholder="Write a message to the group..."
            aria-label="Event chat message"
            className="min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="spotin-btn-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden={true} />
            <span className="hidden sm:inline">{sending ? "Sending" : "Send"}</span>
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] text-[var(--muted)]">
          <span>Enter to send · Shift+Enter for new line</span>
          <span className={`font-mono tabular-nums ${remainingChars < 50 ? "text-amber-300" : ""}`}>
            {draft.length}/{MAX_MESSAGE_CHARS}
          </span>
        </div>
      </form>
    </div>
  );
}
