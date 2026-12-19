import { Check, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { USER_INTEREST_OPTIONS } from "../lib/categories";

interface InterestPickerModalProps {
  open: boolean;
  initialInterests: string[];
  onSave: (interests: string[]) => void;
  onSkip: () => void;
}

export function InterestPickerModal({
  open,
  initialInterests,
  onSave,
  onSkip,
}: InterestPickerModalProps) {
  const [selected, setSelected] = useState<string[]>(initialInterests);

  useEffect(() => {
    if (open) {
      setSelected(initialInterests);
    }
  }, [open, initialInterests]);

  if (!open) return null;

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interest-picker-title"
      onClick={onSkip}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 to-violet-500/25 text-cyan-300">
              <Sparkles className="h-5 w-5" aria-hidden={true} />
            </span>
            <div>
              <h2
                id="interest-picker-title"
                className="font-display text-lg font-semibold text-[var(--text)]"
              >
                Pick what you love
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Spotin highlights matching events, screenings, and releases on Home. Skip anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close interest picker"
            className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {USER_INTEREST_OPTIONS.map((option) => {
            const active = selected.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => toggle(option.id)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? "border-cyan-400/60 bg-cyan-500/15 text-[var(--text)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                }`}
              >
                <span className="truncate">{option.label}</span>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-cyan-400" aria-hidden={true} />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onSkip}
            className="rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() => onSave(selected)}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-5 py-2 text-xs font-semibold text-[#07090F] shadow-md transition hover:opacity-95"
          >
            {selected.length > 0
              ? `Personalize (${selected.length})`
              : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
