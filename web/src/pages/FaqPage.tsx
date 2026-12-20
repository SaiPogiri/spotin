import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  HelpCircle,
  MessageSquarePlus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { FAQ_CATEGORIES, SPOTIN_FAQS, type FaqItem } from "../lib/faqAndFeedback";

interface FaqPageProps {
  onBack: () => void;
  onOpenFeedback: (defaultCategory?: "Missing Local Event / Source") => void;
  onOpenSubmitEvent: () => void;
}

export function FaqPage({
  onBack,
  onOpenFeedback,
  onOpenSubmitEvent,
}: FaqPageProps) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<FaqItem["category"] | "All">("All");
  const [openId, setOpenId] = useState<string | null>(SPOTIN_FAQS[0]?.id ?? null);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPOTIN_FAQS.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, query]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="spotin-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden={true} />
          <span>Back to Home</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenFeedback()}
          className="spotin-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden={true} />
          <span>Submit Review &amp; Feedback</span>
        </button>
      </div>

      {/* Header */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent-soft)]">
            <HelpCircle className="h-5 w-5" aria-hidden={true} />
          </span>
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-soft)]">
              Help Center &amp; FAQs
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
              Frequently Asked Questions
            </h1>
            <p className="max-w-2xl text-sm text-[var(--muted)]">
              Everything you need to know about real nearby India events, our 10-day rolling feed,
              hosting &amp; group chat, local community apps, reviews, and privacy.
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden={true}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search FAQs (e.g. events, clubs, chat, privacy, APK)..."
            aria-label="Search FAQs"
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] pl-10 pr-10 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear FAQ search"
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" aria-hidden={true} />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(["All", ...FAQ_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[36px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active ? "spotin-chip-active" : "spotin-chip-inactive"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Accordion List */}
      <section className="space-y-3" aria-label="FAQ items">
        {filteredFaqs.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <p className="text-sm font-semibold text-[var(--text)]">
              No FAQs matched &ldquo;{query}&rdquo;
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Ask us directly or suggest a new feature or local source through feedback.
            </p>
            <button
              type="button"
              onClick={() => onOpenFeedback()}
              className="spotin-btn-primary mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden={true} />
              <span>Send Feedback</span>
            </button>
          </div>
        ) : (
          filteredFaqs.map((item) => {
            const isOpen = openId === item.id;
            return (
              <article
                key={item.id}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isOpen
                    ? "border-[var(--accent)]/50 bg-[var(--surface-elevated)]"
                    : "border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-soft)]">
                      {item.category}
                    </span>
                    <h2 className="text-sm font-semibold text-[var(--text)] sm:text-[15px]">
                      {item.question}
                    </h2>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[var(--accent-soft)]" : ""
                    }`}
                    aria-hidden={true}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[var(--border)] px-5 pb-5 pt-3.5 text-sm leading-relaxed text-[var(--muted)]">
                    {item.answer}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Local Community Callout */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-soft)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Know a local club, app, or Instagram page?</span>
            </p>
            <h3 className="text-base font-bold text-[var(--text)]">
              Help Spotin cover your city even better
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Share local event apps, college clubs, or Instagram community pages—or post an
              upcoming meetup yourself with its official link.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenFeedback("Missing Local Event / Source")}
              className="spotin-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden={true} />
              <span>Suggest a Source</span>
            </button>
            <button
              type="button"
              onClick={onOpenSubmitEvent}
              className="spotin-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <span>Host an Event</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default FaqPage;
