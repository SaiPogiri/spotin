import { useEffect, useId, useState } from "react";

interface SpotinLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const ICON_SIZES = {
  sm: "h-7 w-7",
  md: "h-8 w-8",
  lg: "h-12 w-12",
} as const;

const WORDMARK_SIZES = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-2xl",
} as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return reduced;
}

export function SpotinLogo({
  size = "md",
  showWordmark = true,
  className = "",
}: SpotinLogoProps) {
  const gradientId = useId();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [gifFailed, setGifFailed] = useState(false);

  // Supports optional animated /spotin-logo.gif with automatic crisp SVG fallback.
  // Users preferring reduced motion always receive the static SVG mark.
  const showAnimatedGif = !prefersReducedMotion && !gifFailed;

  return (
    <span
      className={`group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}
    >
      <span
        className={`relative inline-flex ${ICON_SIZES[size]} items-center justify-center shrink-0`}
      >
        <span
          aria-hidden="true"
          className="spotin-logo-halo pointer-events-none absolute inset-0 rounded-[26%] blur-[8px]"
          style={{ background: "var(--accent-gradient)" }}
        />

        {showAnimatedGif ? (
          <img
            src="/spotin-logo.gif"
            alt="Spotin"
            onError={() => setGifFailed(true)}
            className={`relative ${ICON_SIZES[size]} rounded-[26%] object-cover shadow-sm transition-transform duration-200 ease-out group-hover:scale-105`}
          />
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            className={`relative ${ICON_SIZES[size]} rounded-[26%] shadow-sm transition-transform duration-200 ease-out group-hover:scale-105`}
            role="img"
            aria-label="Spotin"
          >
            <defs>
              <linearGradient
                id={gradientId}
                x1="16"
                y1="12"
                x2="48"
                y2="53"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="100%" stopColor="#818CF8" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="#0F1420" />
            <rect
              x="0.75"
              y="0.75"
              width="62.5"
              height="62.5"
              rx="15.25"
              fill="none"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="1.5"
            />
            <g className="spotin-logo-pin">
              <path
                d="M32 12C23.163 12 16 19.163 16 28c0 10.625 12.14 21.89 14.956 24.336a1.59 1.59 0 0 0 2.088 0C35.86 49.89 48 38.625 48 28c0-8.837-7.163-16-16-16Z"
                fill={`url(#${gradientId})`}
              />
              <path
                d="M27.75 21.85c0-1.18 1.29-1.91 2.3-1.3l9.25 5.6c.97.59.97 2.01 0 2.6l-9.25 5.6c-1.01.61-2.3-.12-2.3-1.3V21.85Z"
                fill="#0F1420"
                className="transition-transform duration-200 ease-out origin-center group-hover:translate-x-[1px] group-hover:scale-105"
              />
            </g>
          </svg>
        )}
      </span>

      {showWordmark && (
        <span
          className={`font-display ${WORDMARK_SIZES[size]} font-bold tracking-tight leading-none`}
        >
          <span className="text-[var(--text)]">Spot</span>
          <span className="bg-gradient-to-r from-[var(--accent)] to-[var(--accent-secondary)] bg-clip-text text-transparent">
            in
          </span>
        </span>
      )}
    </span>
  );
}
