import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Navigation,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { SpotinBotIcon } from "./SpotinBotIcon";
import type { DetailModalItem } from "./DetailModal";
import {
  createSpotinAssistantAdapter,
  type AssistantCard,
  type AssistantMessage,
} from "../lib/ai/SpotinAssistantAdapter";
import { fetchSportsFixtures } from "../lib/sportsAdapter";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SportsFixture,
  SpotinRoute,
} from "../types/spotin";

interface SpotinAssistantProps {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  newsFeed: NewsFeedRow[];
  onOpenDetail: (item: DetailModalItem) => void;
  onOpenSubmitEvent: () => void;
  onNavigate: (route: SpotinRoute) => void;
}

const STARTER_CHIPS: ReadonlyArray<string> = [
  "🎬 Top Movies",
  "🍥 Airing Anime",
  "📍 Nearby Events",
  "🏏 Sports & Live",
  "🆓 Free Tonight",
  "➕ Host an Event",
];

function createWelcomeMessage(): AssistantMessage {
  return {
    id: "welcome",
    role: "assistant",
    text: "Hi! How can I help you today? Pick an option below or type any keyword (like a movie, anime, city, 'free', or 'event').",
    createdAt: new Date().toISOString(),
  };
}

export function SpotinAssistant({
  entertainment,
  events,
  promotions,
  newsFeed,
  onOpenDetail,
  onOpenSubmitEvent,
  onNavigate,
}: SpotinAssistantProps) {
  const adapter = useMemo(() => createSpotinAssistantAdapter(), []);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [sportsFixtures, setSportsFixtures] = useState<SportsFixture[]>([]);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    if (sportsFixtures.length === 0) {
      void fetchSportsFixtures().then((res) => {
        if (active) setSportsFixtures(res.fixtures);
      });
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, sportsFixtures.length]);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;
    const startedAt = Date.now();
    const targetDelayMs = 950 + Math.floor(Math.random() * 350);

    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsThinking(true);

    try {
      const reply = await adapter.ask(trimmed, {
        entertainment,
        events,
        promotions,
        newsFeed,
        sportsFixtures,
      });
      const remainingMs = targetDelayMs - (Date.now() - startedAt);
      if (remainingMs > 0) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, remainingMs);
        });
      }
      if (!mountedRef.current || requestIdRef.current !== reqId) return;

      const assistantMsg: AssistantMessage = {
        id: `a_${Date.now() + 1}`,
        role: "assistant",
        text: reply.text,
        cards: reply.cards,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      if (mountedRef.current && requestIdRef.current === reqId) {
        setIsThinking(false);
      }
    }
  };

  const handleCardClick = (card: AssistantCard) => {
    if (card.actionType === "open_submit_event") {
      setOpen(false);
      onOpenSubmitEvent();
      return;
    }
    if (card.actionType === "navigate_explore") {
      setOpen(false);
      onNavigate("explore");
      return;
    }
    if (card.actionType === "navigate_sports") {
      setOpen(false);
      onNavigate("sports");
      return;
    }
    if (card.actionType === "navigate_communities") {
      setOpen(false);
      onNavigate("communities");
      return;
    }
    if (card.detailTarget) {
      onOpenDetail(card.detailTarget);
    }
  };

  const handleReset = () => {
    requestIdRef.current += 1;
    setIsThinking(false);
    setMessages([createWelcomeMessage()]);
  };

  return (
    <>
      {/* Compact Unique Animated SpotinBot Orb */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open SpotinBot"
          title="SpotinBot"
          className="spotin-bot-fab group fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[rgba(196,181,253,0.45)] bg-[#140E24] shadow-[0_10px_28px_-8px_rgba(139,92,246,0.65)] transition-transform duration-200 active:scale-90 sm:right-6 md:bottom-6"
        >
          <span
            aria-hidden="true"
            className="spotin-bot-aura pointer-events-none absolute -inset-1 -z-10 rounded-full blur-md"
            style={{ background: "var(--accent-gradient)" }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[54px] hidden whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 sm:inline-block sm:translate-x-1"
          >
            SpotinBot
          </span>
          <SpotinBotIcon className="h-8 w-8" />
        </button>
      )}

      {/* SpotinBot Chat Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="SpotinBot assistant"
          className="spotin-bot-drawer fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-[55] flex h-[min(540px,calc(100vh-7.5rem))] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:right-6 md:bottom-6"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(196,181,253,0.3)] bg-[#140E24] shadow-sm">
                <SpotinBotIcon className="h-7 w-7" thinking={isThinking} />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-[var(--text)]">
                  SpotinBot
                </h2>
                <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                  <span
                    aria-hidden="true"
                    className="spotin-live-dot inline-block h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isThinking
                        ? "var(--accent-movies)"
                        : "var(--accent-events)",
                    }}
                  />
                  <span>{isThinking ? "Thinking..." : "Ask Spotin · Ready"}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Clear conversation"
                className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden={true} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Ask Spotin"
                className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "font-semibold text-white"
                      : "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]"
                  }`}
                  style={
                    msg.role === "user"
                      ? { background: "var(--accent-gradient)" }
                      : undefined
                  }
                >
                  {msg.text}
                </div>

                {msg.cards && msg.cards.length > 0 && (
                  <div className="mt-2 flex w-full flex-col gap-2">
                    {msg.cards.map((card) => (
                      <div
                        key={card.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleCardClick(card)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleCardClick(card);
                          }
                        }}
                        className="spotin-card cursor-pointer rounded-xl p-3 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p
                              className="text-[10px] font-bold uppercase tracking-wide"
                              style={{ color: card.accent }}
                            >
                              {card.badge}
                            </p>
                            <p className="mt-0.5 line-clamp-1 font-display text-xs font-semibold text-[var(--text)]">
                              {card.title}
                            </p>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--muted)]">
                              {card.subtitle}
                            </p>
                          </div>
                          <ArrowRight
                            className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--muted)]"
                            aria-hidden={true}
                          />
                        </div>

                        {(card.directionsUrl || card.actionLabel) && (
                          <div className="mt-2 flex items-center gap-3 border-t border-[var(--border)] pt-2">
                            {card.directionsUrl && (
                              <a
                                href={card.directionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline"
                                style={{ color: card.accent }}
                              >
                                <Navigation className="h-3 w-3" aria-hidden={true} />
                                <span>Get Directions</span>
                              </a>
                            )}
                            {card.actionLabel && (
                              <span
                                className="text-[11px] font-semibold"
                                style={{ color: card.accent }}
                              >
                                {card.actionLabel}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isThinking && (
              <div className="flex items-start" role="status" aria-live="polite">
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3">
                  <span className="sr-only">Spotin is thinking</span>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)]"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)]"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)]"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Starter Chips */}
          <div className="no-scrollbar momentum-scroll flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            {STARTER_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isThinking}
                onClick={() => void sendPrompt(chip)}
                className="spotin-chip-inactive shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface-elevated)] p-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about movies, anime, events..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              aria-label="Send message"
              className="spotin-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden={true} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
