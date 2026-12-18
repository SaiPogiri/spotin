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

export function SpotinLogo({
  size = "md",
  showWordmark = true,
  className = "",
}: SpotinLogoProps) {
  return (
    <span className={`group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <span className={`relative inline-flex ${ICON_SIZES[size]} items-center justify-center shrink-0`}>
        <span
          aria-hidden="true"
          className="spotin-logo-halo pointer-events-none absolute inset-0 rounded-[26%] blur-[7px]"
          style={{ background: "var(--accent)" }}
        />
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 64 64"
          className={`relative ${ICON_SIZES[size]} rounded-[26%] shadow-sm transition-transform duration-200 ease-out group-hover:scale-105`}
          role="img"
          aria-label="SpotIn"
        >
          <rect width="64" height="64" rx="16" fill="#E05A2B" />
          <g className="spotin-logo-pin">
            <path
              d="M32 12C23.163 12 16 19.163 16 28c0 10.625 12.14 21.89 14.956 24.336a1.59 1.59 0 0 0 2.088 0C35.86 49.89 48 38.625 48 28c0-8.837-7.163-16-16-16Z"
              fill="#FFFFFF"
            />
            <path
              d="M27.75 21.85c0-1.18 1.29-1.91 2.3-1.3l9.25 5.6c.97.59.97 2.01 0 2.6l-9.25 5.6c-1.01.61-2.3-.12-2.3-1.3V21.85Z"
              fill="#E05A2B"
              className="transition-transform duration-200 ease-out origin-center group-hover:translate-x-[1px] group-hover:scale-105"
            />
          </g>
        </svg>
      </span>

      {showWordmark && (
        <span
          className={`font-display ${WORDMARK_SIZES[size]} font-bold tracking-tight leading-none`}
        >
          <span className="text-[var(--text)]">Spot</span>
          <span className="text-[var(--accent)]">In</span>
        </span>
      )}
    </span>
  );
}
