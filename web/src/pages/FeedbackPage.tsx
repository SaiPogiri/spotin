import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  HelpCircle,
  Mail,
  MessageSquareHeart,
  Share2,
  Star,
  Trash2,
} from "lucide-react";
import { SUPPORT_EMAIL } from "../config/appConfig";
import {
  FEEDBACK_CATEGORIES,
  deleteFeedbackEntry,
  formatFeedbackShareText,
  getSavedFeedbackEntries,
  saveFeedbackEntry,
  type AppFeedbackEntry,
  type FeedbackCategory,
} from "../lib/faqAndFeedback";

interface FeedbackPageProps {
  defaultCity?: string;
  initialCategory?: FeedbackCategory;
  onBack: () => void;
  onOpenFaq: () => void;
  onNotify?: (message: string) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: "Needs major work",
  2: "Could be better",
  3: "Good experience",
  4: "Really enjoying it",
  5: "Love Spotin!",
};

export function FeedbackPage({
  defaultCity = "",
  initialCategory = "General Feedback",
  onBack,
  onOpenFaq,
  onNotify,
}: FeedbackPageProps) {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<FeedbackCategory>(initialCategory);
  const [city, setCity] = useState(defaultCity);
  const [sourceUrl, setSourceUrl] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedEntry, setSubmittedEntry] = useState<AppFeedbackEntry | null>(null);
  const [history, setHistory] = useState<AppFeedbackEntry[]>(() => getSavedFeedbackEntries());

  const activeStar = hoverRating || rating;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (message.trim().length < 6) {
      setError("Please share at least a short note (6+ characters) so we can act on it.");
      return;
    }
    const trimmedUrl = sourceUrl.trim();
    if (trimmedUrl && !/^https?:\/\/\S+\.\S+/i.test(trimmedUrl)) {
      setError("Please enter a valid http(s) link, or leave the link field blank.");
      return;
    }

    const entry = saveFeedbackEntry({
      rating,
      category,
      city,
      sourceUrl: trimmedUrl || undefined,
      message,
    });
    setSubmittedEntry(entry);
    setHistory(getSavedFeedbackEntries());
    setMessage("");
    setSourceUrl("");
    onNotify?.("Thank you! Your review & feedback has been saved.");
  };

  const handleDelete = (id: string) => {
    const next = deleteFeedbackEntry(id);
    setHistory(next);
    if (submittedEntry?.id === id) setSubmittedEntry(null);
    onNotify?.("Removed saved feedback note.");
  };

  const handleCopy = async (entry: AppFeedbackEntry) => {
    const text = formatFeedbackShareText(entry);
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.("Feedback copied to clipboard.");
    } catch {
      onNotify?.("Could not copy automatically. Please select the text manually.");
    }
  };

  const handleShare = async (entry: AppFeedbackEntry) => {
    const text = formatFeedbackShareText(entry);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Spotin Feedback", text });
        return;
      } catch {
        // Fall through to copy.
      }
    }
    await handleCopy(entry);
  };

  const buildMailtoHref = (entry: AppFeedbackEntry) => {
    const recipient = SUPPORT_EMAIL || "";
    const subject = encodeURIComponent(`[Spotin Feedback] ${entry.category} (${entry.rating}/5)`);
    const body = encodeURIComponent(formatFeedbackShareText(entry));
    return `mailto:${recipient}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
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
          onClick={onOpenFaq}
          className="spotin-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <HelpCircle className="h-4 w-4" aria-hidden={true} />
          <span>Read FAQs</span>
        </button>
      </div>

      {/* Main Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent-soft)]">
            <MessageSquareHeart className="h-5 w-5" aria-hidden={true} />
          </span>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-soft)]">
              Review &amp; Feedback
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
              Submit Review &amp; Feedback
            </h1>
            <p className="text-sm text-[var(--muted)]">
              Rate your experience on Spotin, report a bug, suggest a feature, or nominate a local
              events app, club, or Instagram community page.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Star Rating */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
              Rate Spotin
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeStar;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] transition-transform hover:scale-105"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        filled ? "fill-amber-400 text-amber-400" : "text-[var(--muted)]"
                      }`}
                      aria-hidden={true}
                    />
                  </button>
                );
              })}
              <span className="ml-1 text-xs font-semibold text-[var(--accent-soft)]">
                {activeStar}/5 · {RATING_LABELS[activeStar]}
              </span>
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
              Feedback Type
            </label>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_CATEGORIES.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active ? "spotin-chip-active" : "spotin-chip-inactive"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* City & Optional Source Link */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-city"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                City / Town (Optional)
              </label>
              <input
                id="feedback-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={80}
                placeholder="e.g. Visakhapatnam, Hyderabad"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="feedback-link"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Local App / Instagram Link (Optional)
              </label>
              <input
                id="feedback-link"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://example.org/events or Instagram page"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          {/* Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="feedback-message"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Your Review or Suggestion *
              </label>
              <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">
                {message.length}/1000
              </span>
            </div>
            <textarea
              id="feedback-message"
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                category === "Missing Local Event / Source"
                  ? "Tell us the local app, club, or Instagram page and city you'd like covered on Spotin..."
                  : "Share what you love, what felt slow or confusing, or what we should build next..."
              }
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[var(--muted)]">
              Saved privately on this device. Use Share or Email after submitting to send directly.
            </p>
            <button
              type="submit"
              className="spotin-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <MessageSquareHeart className="h-4 w-4" aria-hidden={true} />
              <span>Submit Feedback</span>
            </button>
          </div>
        </form>

        {/* Confirmation Banner */}
        {submittedEntry && (
          <div className="mt-6 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500"
                aria-hidden={true}
              />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    Feedback saved — thank you!
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Want to forward this note straight to the Spotin team? Share, copy, or open it
                    in your email app.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleShare(submittedEntry)}
                    className="spotin-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(submittedEntry)}
                    className="spotin-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Copy Summary</span>
                  </button>
                  <a
                    href={buildMailtoHref(submittedEntry)}
                    className="spotin-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Send via Email</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Saved Feedback History */}
      {history.length > 0 && (
        <section className="space-y-3" aria-label="Your submitted feedback">
          <h2 className="text-sm font-bold text-[var(--text)]">
            Your Saved Reviews &amp; Feedback ({history.length})
          </h2>
          {history.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-amber-400">
                      {"★".repeat(entry.rating)}
                      <span className="text-[var(--muted)]">{"☆".repeat(5 - entry.rating)}</span>
                    </span>
                    <span className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-soft)]">
                      {entry.category}
                    </span>
                    {entry.city && (
                      <span className="text-[11px] text-[var(--muted)]">{entry.city}</span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--text)]">{entry.message}</p>
                  {entry.sourceUrl && (
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-medium text-[var(--accent-soft)] underline underline-offset-2 hover:opacity-85"
                    >
                      {entry.sourceUrl}
                    </a>
                  )}
                  <p className="text-[11px] text-[var(--muted)]">
                    {new Date(entry.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleShare(entry)}
                    aria-label="Share feedback"
                    className="spotin-icon-btn inline-flex h-9 w-9 items-center justify-center rounded-lg"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    aria-label="Delete feedback"
                    className="spotin-icon-btn inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

export default FeedbackPage;
