import { CheckCircle2, Flag, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { ListingIssueReason } from "../types/spotin";

const ISSUE_REASONS: ListingIssueReason[] = [
  "Incorrect info",
  "Cancelled",
  "Wrong date",
  "Broken link",
  "Duplicate",
];

interface ReportIssueModalProps {
  open: boolean;
  targetTitle: string;
  onClose: () => void;
  onSubmit: (reason: ListingIssueReason, details: string) => void;
}

export function ReportIssueModal({
  open,
  targetTitle,
  onClose,
  onSubmit,
}: ReportIssueModalProps) {
  const [reason, setReason] = useState<ListingIssueReason>("Incorrect info");
  const [details, setDetails] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setSubmitted(false);
    setDetails("");
    setReason("Incorrect info");
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(reason, details.trim());
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-issue-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Flag className="h-4 w-4" aria-hidden={true} />
            </span>
            <div>
              <h2
                id="report-issue-title"
                className="font-display text-base font-semibold text-[var(--text)]"
              >
                Report an Issue
              </h2>
              <p className="line-clamp-1 text-xs text-[var(--muted)]">
                {targetTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2
              className="mx-auto h-7 w-7 text-emerald-400"
              aria-hidden={true}
            />
            <p className="mt-2 text-sm font-medium text-[var(--text)]">
              Thanks for flagging this listing.
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Our review queue has received your note so it can be checked quickly.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[#07090F] hover:opacity-90"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium text-[var(--muted)]">
                What looks wrong?
              </p>
              <div className="flex flex-wrap gap-2">
                {ISSUE_REASONS.map((option) => {
                  const active = reason === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setReason(option)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-rose-400/50 bg-rose-500/15 text-rose-300"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="report-details"
                className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
              >
                Additional details (optional)
              </label>
              <textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Share updated date, source link, or correction..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
