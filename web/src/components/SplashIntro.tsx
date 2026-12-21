import { useEffect, useRef, useState } from "react";

const SPLASH_SESSION_KEY = "spotin_splash_shown";
const IMPACT_DELAY_MS = 330;
const FADE_START_MS = 760;
const UNMOUNT_DELAY_MS = 1050;

function shouldPlaySplash(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
      return false;
    }
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/**
 * Synthesizes a soft ~90ms water-drop chime using the Web Audio API.
 * Autoplay restrictions are handled silently with zero console errors.
 */
function playWaterDropSound(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      try {
        void ctx.resume?.().catch(() => undefined);
      } catch {
        // Autoplay policy blocked resume
      }
      window.setTimeout(() => {
        try {
          void ctx.close?.();
        } catch {
          // Ignore close errors
        }
      }, 60);
      return;
    }

    const now = ctx.currentTime;
    const duration = 0.095;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.042);
    osc.frequency.exponentialRampToValueAtTime(760, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);

    window.setTimeout(() => {
      try {
        void ctx.close?.();
      } catch {
        // Ignore close errors
      }
    }, 180);
  } catch {
    // Autoplay or audio subsystem blocked — fail silently
  }
}

export function SplashIntro() {
  const [show, setShow] = useState<boolean>(() => shouldPlaySplash());
  const [impacted, setImpacted] = useState(false);
  const [fading, setFading] = useState(false);
  const soundPlayedRef = useRef(false);

  useEffect(() => {
    if (!show) return;

    const impactTimer = window.setTimeout(() => {
      setImpacted(true);
      if (!soundPlayedRef.current) {
        soundPlayedRef.current = true;
        playWaterDropSound();
      }
    }, IMPACT_DELAY_MS);

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, FADE_START_MS);

    const unmountTimer = window.setTimeout(() => {
      setShow(false);
    }, UNMOUNT_DELAY_MS);

    return () => {
      window.clearTimeout(impactTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-black transition-opacity duration-300 ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Ambient radial violet glow behind logo */}
      <div
        className={`pointer-events-none absolute h-64 w-64 rounded-full blur-3xl transition-all duration-300 ease-out ${
          impacted ? "scale-125 opacity-60" : "scale-90 opacity-30"
        }`}
        style={{
          background:
            "radial-gradient(circle, rgba(139,92,246,0.52) 0%, rgba(109,40,217,0.18) 46%, transparent 74%)",
        }}
      />

      {/* Center mark + bouncing "Spot" + "in" wordmark */}
      <div className="relative flex items-center gap-3.5 px-6">
        <div
          className={`spotin-splash-pin relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-[#0E0D14]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_-10px_rgba(139,92,246,0.55)] ${
            impacted ? "spotin-splash-pin-pop" : ""
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            className="h-9 w-9"
          >
            <defs>
              <linearGradient
                id="spotinSplashPinGrad"
                x1="16"
                y1="12"
                x2="48"
                y2="53"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#C4B5FD" />
                <stop offset="52%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#6D28D9" />
              </linearGradient>
            </defs>
            <path
              d="M32 12C23.163 12 16 19.163 16 28c0 10.625 12.14 21.89 14.956 24.336a1.59 1.59 0 0 0 2.088 0C35.86 49.89 48 38.625 48 28c0-8.837-7.163-16-16-16Z"
              fill="url(#spotinSplashPinGrad)"
            />
            <path
              d="M27.75 21.85c0-1.18 1.29-1.91 2.3-1.3l9.25 5.6c.97.59.97 2.01 0 2.6l-9.25 5.6c-1.01.61-2.3-.12-2.3-1.3V21.85Z"
              fill="#0E0D14"
            />
          </svg>
        </div>

        <div className="relative flex items-baseline font-display text-4xl font-bold tracking-tight leading-none select-none">
          <span className="spotin-splash-spot text-[#F8F7FF]">Spot</span>
          <span className="relative inline-block">
            <span
              className={`pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-full blur-xl transition-opacity duration-300 ${
                impacted ? "opacity-85" : "opacity-0"
              }`}
              style={{
                background:
                  "radial-gradient(circle, rgba(167,139,250,0.72) 0%, transparent 72%)",
              }}
            />
            <span className="spotin-splash-in relative inline-block bg-gradient-to-r from-[#A78BFA] via-[#8B5CF6] to-[#C4B5FD] bg-clip-text text-transparent">
              in
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
