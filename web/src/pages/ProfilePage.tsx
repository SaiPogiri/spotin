import { useState } from "react";
import { FileText, LogOut, Shield, Smartphone, UserCheck } from "lucide-react";
import { isAppwriteConfigured } from "../lib/appwrite";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import type { AuthUser } from "../types/spotin";

interface ProfilePageProps {
  user: AuthUser | null;
  watchlistCount: number;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenInstall: () => void;
  onOpenLegal?: () => void;
}

export function ProfilePage({
  user,
  watchlistCount,
  onSignIn,
  onSignUp,
  onSignOut,
  onOpenInstall,
  onOpenLegal,
}: ProfilePageProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      if (mode === "signin") {
        await onSignIn(email, password);
      } else {
        await onSignUp(name, email, password);
      }
      setPassword("");
    } catch {
      setErrorMessage(
        "Unable to sign in right now. Please check your details and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold text-[var(--accent)]">
          Account &amp; Privacy
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
          Profile
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Browsing as Guest — sign in to save your watchlist and favourites across devices.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="spotin-card rounded-2xl p-6 lg:col-span-7">
          {user ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                    <UserCheck className="h-4 w-4" aria-hidden={true} />
                    <span>Signed In</span>
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold text-[var(--text)]">
                    {user.name || "Spotin Member"}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Sign Out</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--muted)]">Account Status</dt>
                  <dd className="mt-1 text-sm font-semibold text-[var(--text)]">
                    Private &amp; saved across devices
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Saved Watchlist Items</dt>
                  <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--text)]">
                    {watchlistCount}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--text)]">
                    {mode === "signin" ? "Sign In" : "Create Account"}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Guest Mode active ({watchlistCount} saved on this device).
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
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
                      setErrorMessage(null);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      mode === "signup"
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {!isAppwriteConfigured ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-sm text-[var(--muted)]">
                  Account sign-in is temporarily unavailable right now. You can continue
                  browsing all movies, shows, anime, sports, and local picks freely as a guest.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <div>
                      <label
                        htmlFor="profile-name"
                        className="block text-xs font-medium text-[var(--muted)]"
                      >
                        Display Name
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        required
                        maxLength={128}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-medium text-[var(--muted)]"
                    >
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-password"
                      className="block text-xs font-medium text-[var(--muted)]"
                    >
                      Password
                    </label>
                    <input
                      id="profile-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  {errorMessage && (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-300"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="spotin-btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-60"
                  >
                    {submitting
                      ? "Please wait..."
                      : mode === "signin"
                        ? "Sign In"
                        : "Create Account"}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-5 lg:col-span-5">
          <div className="spotin-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <Shield className="h-4 w-4" aria-hidden={true} />
              <span>Privacy &amp; Safety</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-[var(--text)]">
              Built for Your Privacy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Your watchlist stays private to you, your location is never requested
              automatically, and external links open safely in a new tab.
            </p>

            <dl className="mt-5 space-y-3 border-t border-[var(--border)] pt-4 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Watchlist Privacy</dt>
                <dd className="font-medium text-emerald-600 dark:text-emerald-300">
                  Only visible to you
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Location Sharing</dt>
                <dd className="font-medium text-[var(--text)]">Optional, session only</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Device Storage</dt>
                <dd className="font-medium text-[var(--text)]">Theme &amp; guest list</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Account Mode</dt>
                <dd className="font-medium text-[var(--text)]">
                  {user ? "Signed in" : "Guest"}
                </dd>
              </div>
            </dl>

            {onOpenLegal && (
              <button
                type="button"
                onClick={onOpenLegal}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline underline-offset-2"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Read Terms &amp; Privacy Policy</span>
              </button>
            )}
          </div>

          <div className="spotin-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <Smartphone className="h-4 w-4" aria-hidden={true} />
              <span>Spotin for Android</span>
            </div>
            <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text)]">
              {ANDROID_APP_RELEASE.isAvailable
                ? "Android App Available"
                : "Android App Coming Soon"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              Install Spotin on your Android phone in a few simple steps with a quick
              security check.
            </p>
            <button
              type="button"
              onClick={onOpenInstall}
              className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 active:scale-[0.98]"
            >
              Get Android App
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
