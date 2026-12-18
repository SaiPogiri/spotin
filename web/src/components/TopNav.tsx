import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Calendar,
  ChevronDown,
  Compass,
  Download,
  Film,
  Home,
  LogOut,
  Menu,
  User,
  Users,
  X,
} from "lucide-react";
import type { ComponentType } from "react";
import type { AuthUser, SpotinRoute, ThemeMode } from "../types/spotin";
import { SpotinLogo } from "./SpotinLogo";
import { ThemeToggle } from "./ThemeToggle";

interface TopNavProps {
  activeRoute: SpotinRoute;
  onNavigate: (route: SpotinRoute) => void;
  user: AuthUser | null;
  watchlistCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenInstall: () => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

interface NavItem {
  id: SpotinRoute;
  label: string;
  shortLabel: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const PRIMARY_TABS: ReadonlyArray<NavItem> = [
  { id: "home", label: "Home", shortLabel: "Home", Icon: Home },
  { id: "entertainment", label: "Entertainment", shortLabel: "Watch", Icon: Film },
  { id: "explore", label: "Explore Nearby", shortLabel: "Nearby", Icon: Compass },
  { id: "calendar", label: "Calendar", shortLabel: "Dates", Icon: Calendar },
  { id: "communities", label: "Communities", shortLabel: "Clubs", Icon: Users },
  { id: "watchlist", label: "Watchlist", shortLabel: "Saved", Icon: Bookmark },
];

const MOBILE_BOTTOM_TABS: ReadonlyArray<NavItem> = [
  PRIMARY_TABS[0]!,
  PRIMARY_TABS[1]!,
  PRIMARY_TABS[2]!,
  PRIMARY_TABS[5]!,
];

export function TopNav({
  activeRoute,
  onNavigate,
  user,
  watchlistCount,
  theme,
  onToggleTheme,
  onOpenInstall,
  onOpenAuth,
  onSignOut,
}: TopNavProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [accountMenuOpen]);

  const handleSelectRoute = (route: SpotinRoute) => {
    onNavigate(route);
    setDrawerOpen(false);
    setAccountMenuOpen(false);
  };

  const displayName = user?.name?.trim() || user?.email?.split("@")[0] || "Member";
  const userInitial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <header className="spotin-glass sticky top-0 z-50 border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8">
          <button
            type="button"
            onClick={() => handleSelectRoute("home")}
            className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            <SpotinLogo size="md" />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-6"
          >
            {PRIMARY_TABS.map((tab) => {
              const isActive = activeRoute === tab.id;
              const label =
                tab.id === "watchlist" && watchlistCount > 0
                  ? `${tab.label} (${watchlistCount})`
                  : tab.label;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectRoute(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                    isActive
                      ? "text-[var(--text)]"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[2px] rounded-full bg-[var(--accent)]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenInstall}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition-all duration-150 hover:brightness-110 whitespace-nowrap shrink-0"
              style={{ boxShadow: "0 6px 20px -8px var(--accent-glow)" }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Install App</span>
            </button>

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            {user ? (
              <div ref={menuRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/50 whitespace-nowrap shrink-0"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-white">
                    {userInitial}
                  </span>
                  <span className="max-w-[110px] truncate">{displayName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden={true} />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-2xl"
                  >
                    <div className="border-b border-[var(--border)] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[var(--text)]">
                        {displayName}
                      </p>
                      <p className="truncate text-[11px] text-[var(--muted)]">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectRoute("profile")}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <User className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectRoute("watchlist")}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Bookmark className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                        <span>Watchlist</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">
                        {watchlistCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void onSignOut();
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl border-t border-[var(--border)] px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden={true} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden md:inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text)] transition-colors duration-150 hover:border-[var(--accent)]/50 whitespace-nowrap shrink-0"
              >
                <User className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
                <span>Guest</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] xl:hidden shrink-0"
            >
              {drawerOpen ? (
                <X className="h-[18px] w-[18px]" aria-hidden={true} />
              ) : (
                <Menu className="h-[18px] w-[18px]" aria-hidden={true} />
              )}
            </button>
          </div>
        </div>

        {drawerOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 xl:hidden">
            <nav aria-label="Mobile drawer navigation" className="grid gap-1">
              {PRIMARY_TABS.map((tab) => {
                const isActive = activeRoute === tab.id;
                const { Icon } = tab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectRoute(tab.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent)]/12 text-[var(--accent)]"
                        : "text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="h-4 w-4" aria-hidden={true} />
                      <span>{tab.label}</span>
                    </span>
                    {tab.id === "watchlist" && watchlistCount > 0 && (
                      <span className="font-mono text-xs tabular-nums">
                        {watchlistCount}
                      </span>
                    )}
                  </button>
                );
              })}

              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectRoute("profile")}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                  >
                    <User className="h-4 w-4" aria-hidden={true} />
                    <span>{displayName} (Profile)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      void onSignOut();
                    }}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                  >
                    <LogOut className="h-4 w-4" aria-hidden={true} />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenAuth();
                  }}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                >
                  <User className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                  <span>Guest (Sign in to sync)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenInstall();
                }}
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Download className="h-4 w-4" aria-hidden={true} />
                <span>Install Android App</span>
              </button>
            </nav>
          </div>
        )}
      </header>

      <nav
        aria-label="Mobile quick navigation"
        className="spotin-glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--border)] px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const isActive = activeRoute === tab.id;
          const { Icon } = tab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectRoute(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? "text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden={true} />
              <span>{tab.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => (user ? handleSelectRoute("profile") : onOpenAuth())}
          aria-current={activeRoute === "profile" ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
            activeRoute === "profile"
              ? "text-[var(--accent)]"
              : "text-[var(--muted)]"
          }`}
        >
          <User className="h-4 w-4" aria-hidden={true} />
          <span>{user ? "Me" : "Guest"}</span>
        </button>
      </nav>
    </>
  );
}
