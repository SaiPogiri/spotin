import { useState } from "react";
import { LogOut, Shield, UserCheck } from "lucide-react";
import { APPWRITE_CONFIG, isAppwriteConfigured } from "../lib/appwrite";
import type { AuthUser } from "../types/spotin";

interface ProfilePageProps {
  user: AuthUser | null;
  watchlistCount: number;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfilePage({
  user,
  watchlistCount,
  onSignIn,
  onSignUp,
  onSignOut,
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Authentication failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E7E2D8] pb-6">
        <p className="text-xs font-medium uppercase tracking-widest text-[#9A3412]">
          Account &amp; Privacy
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#181615]">
          Profile &amp; Session
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#57524C]">
          Browse freely in Guest Mode, or sign in with your Appwrite account to store
          watchlist rows under strict owner-only row permissions.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-7">
          {user ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Authenticated Appwrite Session</span>
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-[#181615]">
                    {user.name || "Spotin Member"}
                  </h2>
                  <p className="mt-1 text-sm text-[#57524C]">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-medium text-[#181615] hover:border-[#9A3412] hover:text-[#9A3412] whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-4 border-t border-[#F0ECE3] pt-5">
                <div>
                  <dt className="text-xs text-[#6B645C]">User Identifier</dt>
                  <dd className="mt-1 font-mono text-xs text-[#181615] break-all">
                    {user.$id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B645C]">Saved Watchlist Rows</dt>
                  <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-[#181615]">
                    {watchlistCount}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#F0ECE3] pb-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#181615]">
                    {mode === "signin" ? "Sign In" : "Create Account"}
                  </h2>
                  <p className="mt-1 text-xs text-[#57524C]">
                    Currently browsing in Guest Mode ({watchlistCount} local watchlist
                    items).
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-[#EFEAE0] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      mode === "signin"
                        ? "bg-white text-[#181615] shadow-xs"
                        : "text-[#57524C]"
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
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      mode === "signup"
                        ? "bg-white text-[#181615] shadow-xs"
                        : "text-[#57524C]"
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {!isAppwriteConfigured ? (
                <div className="rounded-lg border border-[#E7E2D8] bg-[#FBF9F5] p-4 text-sm text-[#57524C]">
                  Appwrite authentication activates automatically once{" "}
                  <span className="font-mono text-xs text-[#181615]">
                    VITE_APPWRITE_ENDPOINT
                  </span>{" "}
                  and{" "}
                  <span className="font-mono text-xs text-[#181615]">
                    VITE_APPWRITE_PROJECT_ID
                  </span>{" "}
                  are configured. You can continue using all Guest Mode features right
                  now.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <div>
                      <label
                        htmlFor="profile-name"
                        className="block text-xs font-medium text-[#57524C]"
                      >
                        Display Name
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#181615] focus:border-[#9A3412] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-medium text-[#57524C]"
                    >
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#181615] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-password"
                      className="block text-xs font-medium text-[#57524C]"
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
                      className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#181615] focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>

                  {errorMessage && (
                    <p role="alert" className="text-xs font-medium text-[#991B1B]">
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#9A3412] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C2D12] disabled:opacity-60"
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

        <aside className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-[#9A3412]">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>Data &amp; Security Model</span>
          </div>
          <h2 className="mt-2 font-display text-xl font-semibold text-[#181615]">
            Client Environment Boundary
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#57524C]">
            This frontend connects exclusively through public Appwrite project
            identifiers and never embeds API keys or third-party credentials.
          </p>

          <dl className="mt-5 space-y-3 border-t border-[#F0ECE3] pt-4 text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#6B645C]">Database ID</dt>
              <dd className="font-mono text-[#181615]">
                {APPWRITE_CONFIG.databaseId || "spotin_db"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#6B645C]">Watchlist Row Security</dt>
              <dd className="font-medium text-[#14532D]">Owner-only RLS</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#6B645C]">Connection Mode</dt>
              <dd className="font-medium text-[#181615]">
                {isAppwriteConfigured ? "Appwrite TablesDB" : "Guest Preview"}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
