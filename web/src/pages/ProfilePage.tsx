import { useState } from "react";
import { LogOut, Shield, Smartphone, UserCheck } from "lucide-react";
import { APPWRITE_CONFIG, isAppwriteConfigured } from "../lib/appwrite";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import type { AuthUser } from "../types/spotin";

interface ProfilePageProps {
  user: AuthUser | null;
  watchlistCount: number;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenInstall: () => void;
}

export function ProfilePage({
  user,
  watchlistCount,
  onSignIn,
  onSignUp,
  onSignOut,
  onOpenInstall,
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
        "Unable to complete authentication. Verify your credentials and try again."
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
          Profile &amp; Session
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Browse freely in read-only Guest Mode, or sign in with your Appwrite account
          to persist watchlist items under owner-only row permissions.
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
                    <span>Authenticated Appwrite Session</span>
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold text-[var(--text)]">
                    {user.name || "Spotin Member"}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Sign Out</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--muted)]">User Identifier</dt>
                  <dd className="mt-1 break-all font-mono text-xs text-[var(--text)]">
                    {user.$id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Saved Watchlist Rows</dt>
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
                    Guest Mode active ({watchlistCount} session watchlist items).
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
                      setErrorMessage(null);
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      mode === "signup"
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {!isAppwriteConfigured ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 text-sm text-[var(--muted)]">
                  Appwrite authentication activates automatically when{" "}
                  <span className="font-mono text-xs text-[var(--text)]">
                    VITE_APPWRITE_ENDPOINT
                  </span>{" "}
                  and{" "}
                  <span className="font-mono text-xs text-[var(--text)]">
                    VITE_APPWRITE_PROJECT_ID
                  </span>{" "}
                  are configured. All Guest Mode browsing remains available.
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
                    className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-60"
                  >
                    {submitting
                      ? "Connecting..."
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
              <span>Security &amp; Privacy Boundary</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-[var(--text)]">
              Zero Secrets Client Model
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Only public Appwrite identifiers are exposed to the browser. External
              links enforce HTTPS-only validation and safe tab isolation.
            </p>

            <dl className="mt-5 space-y-3 border-t border-[var(--border)] pt-4 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Database ID</dt>
                <dd className="font-mono text-[var(--text)]">
                  {APPWRITE_CONFIG.databaseId || "spotin_db"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Watchlist Security</dt>
                <dd className="font-medium text-emerald-600 dark:text-emerald-300">
                  Owner-only RLS
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Browser Storage</dt>
                <dd className="font-medium text-[var(--text)]">Theme &amp; guest watchlist</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--muted)]">Connection Mode</dt>
                <dd className="font-medium text-[var(--text)]">
                  {isAppwriteConfigured ? "Appwrite TablesDB" : "Guest Preview"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="spotin-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <Smartphone className="h-4 w-4" aria-hidden={true} />
              <span>Spotin for Android</span>
            </div>
            <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text)]">
              {ANDROID_APP_RELEASE.isAvailable
                ? "Direct APK Available"
                : "Direct APK Coming Soon"}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              Install Spotin directly on Android with published version details and
              SHA-256 verification checksum.
            </p>
            <button
              type="button"
              onClick={onOpenInstall}
              className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60"
            >
              Open Install Details
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
