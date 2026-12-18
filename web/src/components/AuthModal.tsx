import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { useAuth } from "../lib/auth";

interface AuthModalProps {
  open: boolean;
  initialMode?: "signin" | "signup";
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function AuthModal({
  open,
  initialMode = "signin",
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { isConfigured, signIn, signUp } = useAuth();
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
        onSuccess?.(`Signed in as ${accountUser.name || accountUser.email}.`);
      } else {
        const accountUser = await signUp(name, email, password);
        onSuccess?.(`Welcome to SpotIn, ${accountUser.name || accountUser.email}!`);
      }
      setPassword("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete sign-in. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
        >
          <X className="h-4 w-4" aria-hidden={true} />
        </button>

        <div className="pr-10">
          <p className="text-xs font-semibold text-[var(--accent)]">
            SpotIn Account
          </p>
          <h2
            id="auth-modal-title"
            className="mt-1 font-display text-2xl font-bold text-[var(--text)]"
          >
            {mode === "signin" ? "Sign in to sync" : "Create your account"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Sync your watchlist across devices with owner-only Appwrite permissions,
            or keep browsing freely in Guest Mode.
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
                ? "bg-[var(--accent)] text-white"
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
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Sign Up
          </button>
        </div>

        {!isConfigured ? (
          <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-xs leading-relaxed text-[var(--muted)]">
            Appwrite authentication activates automatically when{" "}
            <span className="font-mono text-[var(--text)]">VITE_APPWRITE_ENDPOINT</span>{" "}
            and{" "}
            <span className="font-mono text-[var(--text)]">VITE_APPWRITE_PROJECT_ID</span>{" "}
            are configured. Guest Mode keeps your watchlist saved locally on this device.
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text)]"
                >
                  Display Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={128}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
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
                Password (min 8 characters)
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
              className="w-full rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60"
            >
              {submitting
                ? "Connecting..."
                : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden={true} />
            <span>No passwords stored in browser</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-[var(--text)] hover:text-[var(--accent)]"
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}
