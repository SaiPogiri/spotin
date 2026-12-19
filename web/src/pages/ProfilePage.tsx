import { useState } from "react";
import { Bell, Eye, FileText, Globe, LogOut, RotateCcw, Shield, Smartphone, Sparkles, UserCheck } from "lucide-react";
import { isAppwriteConfigured } from "../lib/appwrite";
import { ANDROID_APP_RELEASE } from "../lib/appConfig";
import { SUPPORTED_LANGUAGES, USER_INTEREST_OPTIONS } from "../lib/categories";
import {
  getAttendanceVisibility,
  getEventDigestFrequency,
  getPreferredLanguage,
  resetPersonalization,
  setAttendanceVisibility,
  setEventDigestFrequency,
  setPreferredLanguage,
} from "../lib/data/SpotinDataAdapter";
import type {
  AttendanceVisibility,
  AuthUser,
  EventDigestFrequency,
  LanguagePreference,
} from "../types/spotin";

interface ProfilePageProps {
  user: AuthUser | null;
  watchlistCount: number;
  userInterests?: string[];
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenInstall: () => void;
  onOpenInterestPicker?: () => void;
  onOpenLegal?: () => void;
  onContinueAsGuest?: () => void;
}

export function ProfilePage({
  user,
  watchlistCount,
  userInterests = [],
  onSignIn,
  onSignUp,
  onSignOut,
  onOpenInstall,
  onOpenInterestPicker,
  onOpenLegal,
  onContinueAsGuest,
}: ProfilePageProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [preferredLanguage, setLangState] = useState<LanguagePreference>(() =>
    getPreferredLanguage()
  );
  const [digestFrequency, setDigestState] = useState<EventDigestFrequency>(() =>
    getEventDigestFrequency()
  );
  const [attendanceVisibility, setVisibilityState] = useState<AttendanceVisibility>(() =>
    getAttendanceVisibility()
  );
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handleLanguageChange = (lang: LanguagePreference) => {
    setLangState(lang);
    setPreferredLanguage(lang);
    setResetNotice(null);
  };

  const handleDigestChange = (freq: EventDigestFrequency) => {
    setDigestState(freq);
    setEventDigestFrequency(freq);
    setResetNotice(null);
  };

  const handleVisibilityChange = (vis: AttendanceVisibility) => {
    setVisibilityState(vis);
    setAttendanceVisibility(vis);
    setResetNotice(null);
  };

  const handleResetPersonalization = () => {
    resetPersonalization();
    setLangState("en");
    setDigestState("off");
    setVisibilityState("public");
    setResetNotice("Personalisation reset to defaults.");
  };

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
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl font-semibold text-[var(--text)]">
                      {mode === "signin" ? "Sign In / Create Account" : "Create Account"}
                    </h2>
                    <span className="rounded-md border border-[var(--border)] bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-soft)]">
                      Guest
                    </span>
                  </div>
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

              <div className="border-t border-[var(--border)] pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onContinueAsGuest?.();
                    setResetNotice("Continuing as Guest — bookmarks & ratings stay saved on this device.");
                  }}
                  className="spotin-btn-secondary w-full rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-[0.98]"
                >
                  Continue as Guest
                </button>
                <p className="text-[11px] text-[var(--muted)]">
                  Browse regional content, use the location picker, bookmark items, and save ratings locally without an account.
                </p>
              </div>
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
                <span>Terms, Privacy &amp; Sources</span>
              </button>
            )}
          </div>

          {onOpenInterestPicker && (
            <div className="spotin-card rounded-2xl p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-400">
                <Sparkles className="h-4 w-4" aria-hidden={true} />
                <span>Personalization</span>
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text)]">
                Your Interests
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Boost matching events, anime meetups, and entertainment picks on Home.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {userInterests.length > 0 ? (
                  userInterests.map((id) => {
                    const label =
                      USER_INTEREST_OPTIONS.find((opt) => opt.id === id)?.label ?? id;
                    return (
                      <span
                        key={id}
                        className="rounded-md border border-[var(--btn-secondary-border)] bg-[var(--btn-secondary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--btn-secondary-text)]"
                      >
                        {label}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-xs text-[var(--muted)]">
                    No interests selected yet.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenInterestPicker}
                className="spotin-btn-secondary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Edit Interests
              </button>
            </div>
          )}

          <div className="spotin-card rounded-2xl p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
                <Globe className="h-4 w-4" aria-hidden={true} />
                <span>Region &amp; Preferences</span>
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text)]">
                Personalisation Settings
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Tailor language discovery, optional event digests, and how your attendance appears.
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[var(--text)]">
                Preferred Language
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const active = preferredLanguage === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleLanguageChange(lang.code)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {lang.nativeLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                <Bell className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>Event Digest Summary</span>
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "off", label: "Off" },
                    { id: "daily", label: "Daily" },
                    { id: "weekly", label: "Weekly" },
                  ] as const
                ).map((opt) => {
                  const active = digestFrequency === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleDigestChange(opt.id)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                <Eye className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>Attendance Visibility</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "public", label: "Public" },
                    { id: "invite_group", label: "Invite Group Only" },
                    { id: "hidden", label: "Hidden" },
                  ] as const
                ).map((opt) => {
                  const active = attendanceVisibility === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleVisibilityChange(opt.id)}
                      aria-pressed={active}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={handleResetPersonalization}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-rose-500/50 hover:text-rose-500 dark:hover:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Reset Personalisation</span>
              </button>
              {resetNotice && (
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                  {resetNotice}
                </span>
              )}
            </div>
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
