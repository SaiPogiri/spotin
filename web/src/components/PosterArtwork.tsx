import { useEffect, useState } from "react";
import { Film } from "lucide-react";
import { isSafeImageSrc } from "../lib/url";

interface PosterArtworkProps {
  title: string;
  type: string;
  posterUrl?: string | null;
  releaseDate?: string | null;
  aspect?: "portrait" | "wide" | "square";
  className?: string;
}

export function PosterArtwork({
  title,
  type,
  posterUrl,
  releaseDate,
  aspect = "portrait",
  className = "",
}: PosterArtworkProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [posterUrl]);

  const canRenderImage = Boolean(posterUrl && isSafeImageSrc(posterUrl) && !imageError);

  const aspectClass =
    aspect === "wide"
      ? "aspect-[16/9]"
      : aspect === "square"
        ? "aspect-square"
        : "aspect-[3/4]";

  if (canRenderImage && posterUrl) {
    return (
      <div
        className={`relative overflow-hidden bg-[var(--surface-elevated)] ${aspectClass} ${className}`}
      >
        <img
          src={posterUrl}
          alt={`${title} artwork`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImageError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[var(--surface-elevated)] via-[var(--surface)] to-[#1c1433] p-5 text-[var(--text)] ${aspectClass} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-30 blur-2xl"
        style={{ background: "var(--accent-glow)" }}
      />

      <div className="relative flex items-center justify-between text-xs font-medium text-[var(--muted)]">
        <span className="capitalize">{type}</span>
        <Film className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
      </div>

      <div className="relative mt-auto pt-6">
        <p className="font-display text-xl font-semibold leading-snug text-[var(--text)]">
          {title}
        </p>
        {releaseDate && (
          <p className="mt-1.5 font-mono text-xs tabular-nums text-[var(--muted)]">
            {releaseDate}
          </p>
        )}
      </div>
    </div>
  );
}
