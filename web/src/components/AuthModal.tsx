import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { useAuth } from "../lib/auth";

interface AuthModalProps {
  open: boolean;
  initialMode?: "signin" | "signup";
  onClose: () => void;
  onSuccess?: (message: string) => void;
  onOpenLegal?: () => void;
}

export function AuthModal({
  open,
  initialMode = "signin",
  onClose,
  onSuccess,
  onOpenLegal,
}: AuthModalProps) {
  const { isConfigured, continueAsGuest, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, initialMode, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "signin") {
        const accountUser = await signIn(email, password);
        onSuccess?.(`Welcome back, ${accountUser.name || accountUser.email}.`);
      } else {
        const accountUser = await signUp(name, email, password);
        onSuccess?.(`Welcome to Spotin, ${accountUser.name || accountUser.email}!`);
      }
      setPassword("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete sign-in. Please check your details and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinueAsGuest = () => {
    continueAsGuest();
    onSuccess?.("Continuing as Guest — your bookmarks and ratings stay on this device.");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-7">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          className="absolute right-3.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)] active:scale-[0.96] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="pr-10">
          <p className="text-xs font-semibold text-[var(--accent)]">
            Spotin Account
          </p>
          <h2
            id="auth-modal-title"
            className="mt-1 font-display text-2xl font-bold text-[var(--text)]"
          >
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Keep your watchlist, followed teams, and discussions saved privately across
            all your devices—or keep browsing as Guest anytime.
          </p>
        </div>

        <div className="mt-5 flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "signin"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "signup"
                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Sign Up
          </button>
        </div>

        {!isConfigured ? (
          <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-xs leading-relaxed text-[var(--muted)]">
            Sign-in is temporarily unavailable right now. You can keep browsing as Guest
            and your saved titles will stay right on this device.
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  Your Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={128}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your display name"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
              >
                Password (8+ characters)
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="spotin-btn-primary w-full rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              {submitting
                ? "Just a moment..."
                : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>
        )}

        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--muted)]">
            <span className="h-px flex-1 bg-[var(--border)]" aria-hidden="true" />
            <span>or</span>
            <span className="h-px flex-1 bg-[var(--border)]" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={handleContinueAsGuest}
            className="spotin-btn-secondary w-full rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-[0.98]"
          >
            Continue as Guest
          </button>
          <p className="text-center text-[11px] leading-relaxed text-[var(--muted)]">
            No account needed — browse, search regional titles, bookmark, and save ratings locally.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[var(--border)] pt-4 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden={true} />
            <span>
              Your data stays private.{" "}
              {onOpenLegal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal();
                  }}
                  className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
                >
                  Terms &amp; Privacy Policy
                </button>
              )}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
