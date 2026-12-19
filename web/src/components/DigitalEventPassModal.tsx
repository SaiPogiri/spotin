import { useEffect, useMemo } from "react";
import { Calendar, CheckCircle2, MapPin, Ticket, X } from "lucide-react";
import { formatDateTime } from "../lib/url";
import type { LocalEventRow } from "../types/spotin";

interface DigitalEventPassModalProps {
  open: boolean;
  event: LocalEventRow | null;
  passCode: string;
  guestName: string;
  onClose: () => void;
}

/**
 * Generates a lightweight deterministic 21x21 QR-style matrix SVG locally (zero external tracking APIs).
 */
function buildMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const isBorder = x === 0 || x === 6 || y === 0 || y === 6;
        const isInner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        const row = grid[oy + y];
        if (row) row[ox + x] = isBorder || isInner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTopLeft = x < 8 && y < 8;
      const inTopRight = x >= size - 8 && y < 8;
      const inBottomLeft = x < 8 && y >= size - 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (x * 31 + y * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      const row = grid[y];
      if (row) row[x] = (Math.abs(hash) % 10) < 5;
    }
  }

  return grid;
}

export function DigitalEventPassModal({
  open,
  event,
  passCode,
  guestName,
  onClose,
}: DigitalEventPassModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matrix = useMemo(
    () => buildMatrix(`${event?.$id ?? "spotin"}:${passCode}`),
    [event?.$id, passCode]
  );

  if (!open || !event) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-pass-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-0">
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close digital event pass"
          className="absolute right-3.5 top-3.5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="spotin-accent-bar h-1.5 w-full" aria-hidden="true" />

        <div className="space-y-5 p-6 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
            <span>You&apos;re Going — Digital Entry Pass</span>
          </div>

          <div>
            <h2
              id="event-pass-title"
              className="font-display text-xl font-bold text-[var(--text)]"
            >
              {event.title}
            </h2>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
              <span>
                {event.venue}, {event.city}
              </span>
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--text)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
              <span>{formatDateTime(event.start_date)}</span>
            </p>
          </div>

          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border border-[var(--border)] bg-white p-4 shadow-inner">
            <svg
              viewBox="0 0 21 21"
              className="h-40 w-40"
              role="img"
              aria-label={`Event pass code ${passCode}`}
            >
              {matrix.map((row, y) =>
                row.map((filled, x) =>
                  filled ? (
                    <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#07090F" />
                  ) : null
                )
              )}
            </svg>
            <p className="mt-2.5 font-mono text-xs font-semibold tracking-wider text-slate-900">
              {passCode}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-[var(--border)] pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
              <Ticket className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
              <span>Guest: <strong className="text-[var(--text)]">{guestName}</strong></span>
            </span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-300">
              Free Entry
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            Saved on this device. Show this pass at the venue check-in desk (confirm timing with the host).
          </p>
        </div>
      </div>
    </div>
  );
}
