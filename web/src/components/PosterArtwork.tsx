import { useState } from "react";
import { Film } from "lucide-react";
import { isSafeHttpUrl } from "../lib/url";

interface PosterArtworkProps {
  title: string;
  type: string;
  posterUrl?: string | null;
  releaseDate?: string | null;
  aspect?: "portrait" | "wide";
}

export function PosterArtwork({
  title,
  type,
  posterUrl,
  releaseDate,
  aspect = "portrait",
}: PosterArtworkProps) {
  const [imageError, setImageError] = useState(false);
  const canRenderImage = Boolean(posterUrl && isSafeHttpUrl(posterUrl) && !imageError);

  const aspectClass = aspect === "wide" ? "aspect-[16/9]" : "aspect-[3/4]";

  if (canRenderImage && posterUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#EBE6DF] ${aspectClass}`}>
        <img
          src={posterUrl}
          alt={`${title} poster`}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden border-b border-[#E7E2D8] bg-[#F3EFE7] p-5 ${aspectClass}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 240 320"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        preserveAspectRatio="none"
      >
        <circle
          cx="188"
          cy="68"
          r="52"
          fill="none"
          stroke="#C8BEB0"
          strokeWidth="1"
        />
        <line
          x1="20"
          y1="256"
          x2="220"
          y2="256"
          stroke="#C8BEB0"
          strokeWidth="1"
        />
        <rect
          x="20"
          y="20"
          width="200"
          height="280"
          fill="none"
          stroke="#D6CEBE"
          strokeWidth="1"
        />
      </svg>

      <div className="relative flex items-center justify-between text-xs uppercase tracking-widest text-[#6B645C]">
        <span>{type}</span>
        <Film className="h-4 w-4 text-[#9A3412]" aria-hidden="true" />
      </div>

      <div className="relative mt-auto pt-6">
        <p className="font-display text-xl font-semibold leading-snug text-[#181615]">
          {title}
        </p>
        {releaseDate && (
          <p className="mt-2 font-mono text-xs tabular-nums text-[#6B645C]">
            {releaseDate}
          </p>
        )}
      </div>
    </div>
  );
}
