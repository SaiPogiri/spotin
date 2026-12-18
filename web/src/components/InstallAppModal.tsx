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
import { SpotinLogo } from "./SpotinLogo";

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

const INSTALL_STEPS: ReadonlyArray<string> = [
  "Download the signed Spotin APK directly to your Android device.",
  "Open the file from your Downloads folder or browser notification tray.",
  'When prompted, allow installation from this source ("Install unknown apps").',
  "Confirm installation and launch Spotin. Compare the SHA-256 checksum below if desired.",
];

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const [copiedChecksum, setCopiedChecksum] = useState(false);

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="flex items-start gap-4 pr-10">
          <SpotinLogo size="lg" showWordmark={false} className="shrink-0" />
          <div>
            <p className="text-xs font-medium text-[var(--accent)]">
              Direct Android Release
            </p>
            <h2
              id="install-app-title"
              className="mt-0.5 font-display text-2xl font-semibold text-[var(--text)]"
            >
              Get <span className="text-[var(--text)]">Spot</span>
              <span className="text-[var(--accent)]">In</span> for Android
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Direct <span className="font-mono text-xs text-[var(--text)]">spotin.apk</span>{" "}
              download with release details and Android install steps.
            </p>
          </div>
        </div>

        <div className="mt-6">
          {ANDROID_APP_RELEASE.isAvailable && ANDROID_APP_RELEASE.downloadUrl ? (
            <a
              href={ANDROID_APP_RELEASE.downloadUrl}
              download="spotin.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow-lg transition-all duration-150 hover:brightness-110"
              style={{ boxShadow: "0 10px 30px -10px var(--accent-glow)" }}
            >
              <Download className="h-4 w-4" aria-hidden={true} />
              <span>Download APK ({ANDROID_APP_RELEASE.version})</span>
            </a>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Smartphone
                    className="h-5 w-5 shrink-0 text-[var(--accent)]"
                    aria-hidden={true}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text)]">
                      Android App Coming Soon
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      The signed direct-download APK is being finalized for release.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--muted)] opacity-75 whitespace-nowrap shrink-0 cursor-not-allowed"
                >
                  Notify When Ready
                </button>
              </div>
            </div>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-xs">
          <div>
            <dt className="text-[var(--muted)]">Version</dt>
            <dd className="mt-1 font-mono font-medium tabular-nums text-[var(--text)]">
              {ANDROID_APP_RELEASE.version}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Release Date</dt>
            <dd className="mt-1 font-medium text-[var(--text)]">
              {ANDROID_APP_RELEASE.releaseDate}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">File Size</dt>
            <dd className="mt-1 font-mono tabular-nums text-[var(--text)]">
              {ANDROID_APP_RELEASE.fileSize}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Minimum Android</dt>
            <dd className="mt-1 font-medium text-[var(--text)]">
              {ANDROID_APP_RELEASE.minAndroidVersion}
            </dd>
          </div>
        </dl>

        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text)]">
              <ShieldCheck
                className="h-4 w-4 text-[var(--accent)]"
                aria-hidden={true}
              />
              <span>SHA-256 Checksum</span>
            </span>
            <button
              type="button"
              onClick={() => void handleCopyChecksum()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/60"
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
          <p className="mt-2 break-all font-mono text-[11px] text-[var(--muted)]">
            {ANDROID_APP_RELEASE.sha256Checksum}
          </p>
        </div>

        <div className="mt-6">
          <h3 className="text-xs font-semibold text-[var(--text)]">
            Android Sideload Instructions
          </h3>
          <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--muted)]">
            {INSTALL_STEPS.map((step, index) => (
              <li key={step} className="flex gap-2.5">
                <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                  {index + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
