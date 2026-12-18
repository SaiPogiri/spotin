import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import { usePWAInstall } from "../lib/pwa";
import { SpotinLogo } from "./SpotinLogo";

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

const INSTALL_STEPS: ReadonlyArray<{ title: string; detail: string }> = [
  {
    title: "Download",
    detail: "Tap the button above to save the Spotin app file to your phone.",
  },
  {
    title: "Open file",
    detail: "Tap the downloaded file in your notifications or Downloads folder.",
  },
  {
    title: "Allow install if asked",
    detail: "If your phone prompts you, enable installing apps from your browser.",
  },
  {
    title: "Enjoy Spotin",
    detail: "Open Spotin to browse movies, shows, live sports, and nearby picks.",
  },
];

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const [copiedChecksum, setCopiedChecksum] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyChecksum = async () => {
    try {
      await navigator.clipboard.writeText(ANDROID_APP_RELEASE.sha256Checksum);
      setCopiedChecksum(true);
      window.setTimeout(() => setCopiedChecksum(false), 2200);
    } catch {
      setCopiedChecksum(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90vh] sm:rounded-3xl sm:p-7">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install dialog"
          className="absolute right-3.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)] active:scale-[0.96] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="flex items-start gap-3.5 pr-11 sm:gap-4 sm:pr-10">
          <SpotinLogo size="lg" showWordmark={false} className="shrink-0" />
          <div>
            <p className="text-xs font-semibold text-[var(--accent)]">
              Mobile App
            </p>
            <h2
              id="install-app-title"
              className="mt-0.5 font-display text-xl font-semibold text-[var(--text)] sm:text-2xl"
            >
              Get Spotin on Your Phone
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
              Full mobile layout with bottom navigation, smooth scrolling, and instant
              access to movies, shows, live sports, and nearby picks.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3 sm:mt-6">
          {ANDROID_APP_RELEASE.isAvailable && ANDROID_APP_RELEASE.downloadUrl ? (
            <a
              href={ANDROID_APP_RELEASE.downloadUrl}
              download="spotin.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="spotin-btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold active:scale-[0.98]"
            >
              <Download className="h-4 w-4" aria-hidden={true} />
              <span>Download Spotin for Android (APK)</span>
            </a>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
              <div className="flex items-center gap-3">
                <Smartphone
                  className="h-5 w-5 shrink-0 text-[var(--accent)]"
                  aria-hidden={true}
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    Android APK Coming Soon
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Use the quick browser install below to launch Spotin full-screen today.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isInstalled ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
              <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <Check className="h-4 w-4" aria-hidden={true} />
                <span>Already installed on this device</span>
              </p>
              <p className="mt-1 leading-relaxed text-[var(--muted)]">
                Spotin is running in full-screen mode. You can still download the Android APK above anytime.
              </p>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/12 px-5 py-3 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent)]/20 active:scale-[0.98]"
            >
              <Smartphone className="h-4 w-4" aria-hidden={true} />
              <span>Install Instant Web App (Works Offline)</span>
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text)]">
                {isIOS
                  ? "Add Spotin to your iPhone Home Screen"
                  : "Instant Full-Screen App (Android & iPhone)"}
              </p>
              <p className="mt-1 leading-relaxed text-[var(--muted)]">
                {isIOS ? (
                  <>
                    Tap the <strong className="text-[var(--text)]">Share</strong> button in
                    Safari, then choose{" "}
                    <strong className="text-[var(--text)]">Add to Home Screen</strong>.
                    Spotin opens full-screen and saves pages for offline viewing.
                  </>
                ) : (
                  <>
                    Open your browser menu (<strong className="text-[var(--text)]">⋮</strong>{" "}
                    on Chrome or <strong className="text-[var(--text)]">Share</strong> on
                    Safari) and tap{" "}
                    <strong className="text-[var(--text)]">Add to Home screen</strong> or{" "}
                    <strong className="text-[var(--text)]">Install app</strong>. Spotin opens
                    like a native app and works offline.
                  </>
                )}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6">
          <h3 className="text-xs font-semibold text-[var(--text)]">
            How to Install in 4 Quick Steps
          </h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {INSTALL_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs"
              >
                <p className="font-semibold text-[var(--text)]">
                  <span className="mr-1.5 font-mono text-[var(--accent)]">
                    {index + 1}.
                  </span>
                  {step.title}
                </p>
                <p className="mt-1 leading-relaxed text-[var(--muted)]">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[var(--muted)]">Release</dt>
            <dd className="mt-1 font-medium text-[var(--text)]">
              {ANDROID_APP_RELEASE.version}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Compatibility</dt>
            <dd className="mt-1 font-medium text-[var(--text)]">
              {ANDROID_APP_RELEASE.minAndroidVersion}
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-[var(--muted)]">Estimated Size</dt>
            <dd className="mt-1 font-mono tabular-nums text-[var(--text)]">
              {ANDROID_APP_RELEASE.fileSize}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-3 text-xs">
          <span className="inline-flex min-w-0 items-center gap-2 text-[var(--muted)]">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[var(--accent)]"
              aria-hidden={true}
            />
            <span className="truncate">
              Safety code: {ANDROID_APP_RELEASE.sha256Checksum}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyChecksum()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 active:scale-[0.98]"
          >
            {copiedChecksum ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" aria-hidden={true} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden={true} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
