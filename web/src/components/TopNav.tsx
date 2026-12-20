import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Bookmark,
  Calendar,
  CalendarCheck2,
  Compass,
  Download,
  Film,
  HelpCircle,
  Home,
  LogOut,
  MessageSquareHeart,
  Moon,
  PlusCircle,
  Search,
  Sparkles,
  Sun,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import type { ComponentType } from "react";
import type { AuthUser, SpotinRoute, ThemeMode } from "../types/spotin";
import { SpotinLogo } from "./SpotinLogo";

interface TopNavProps {
  activeRoute: SpotinRoute;
  onNavigate: (route: SpotinRoute) => void;
  user: AuthUser | null;
  watchlistCount: number;
  theme: ThemeMode;
  smartRemindersEnabled: boolean;
  onToggleTheme: () => void;
  onToggleSmartReminders: () => void;
  onOpenInstall: () => void;
  onOpenAuth: () => void;
  onOpenSearch: () => void;
  onOpenSubmitEvent: () => void;
  onOpenInterestPicker?: () => void;
  userInterestsCount?: number;
  onOpenLegalSection?: (section: "terms" | "privacy" | "sources") => void;
  onOpenFaq?: () => void;
  onOpenFeedback?: () => void;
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
  { id: "calendar", label: "Calendar", shortLabel: "Calendar", Icon: Calendar },
  { id: "sports", label: "Sports", shortLabel: "Sports", Icon: Trophy },
  { id: "communities", label: "Communities", shortLabel: "Clubs", Icon: Users },
  { id: "watchlist", label: "Watchlist", shortLabel: "Saved", Icon: Bookmark },
];

const MOBILE_BOTTOM_TABS: ReadonlyArray<NavItem> = [
  { id: "home", label: "Home", shortLabel: "Home", Icon: Home },
  { id: "entertainment", label: "Entertainment", shortLabel: "Watch", Icon: Film },
  { id: "sports", label: "Sports", shortLabel: "Sports", Icon: Trophy },
  { id: "explore", label: "Explore Nearby", shortLabel: "Nearby", Icon: Compass },
];

export function TopNav({
  activeRoute,
  onNavigate,
  user,
  watchlistCount,
  theme,
  smartRemindersEnabled,
  onToggleTheme,
  onToggleSmartReminders,
  onOpenInstall,
  onOpenAuth,
  onOpenSearch,
  onOpenSubmitEvent,
  onOpenInterestPicker,
  userInterestsCount = 0,
  onOpenLegalSection,
  onOpenFaq,
  onOpenFeedback,
  onSignOut,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [menuOpen]);

  const handleSelectRoute = (route: SpotinRoute) => {
    onNavigate(route);
    setMenuOpen(false);
  };

  const displayName = user?.name?.trim() || user?.email?.split("@")[0] || "Guest";
  const userInitial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <header className="spotin-glass sticky top-0 z-50 border-b border-[var(--border)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-3.5 py-2.5 sm:px-6 sm:py-3 lg:gap-8">
          {/* Left: Brand Logo */}
          <button
            type="button"
            onClick={() => handleSelectRoute("home")}
            className="inline-flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            <SpotinLogo size="md" />
          </button>

          {/* Center: Primary Navigation Tabs */}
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
                      className="spotin-accent-bar absolute inset-x-0 -bottom-[13px] h-[2px] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Crisp Search Icon + Sleek Two-Line Menu (=) */}
          <div ref={menuContainerRef} className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search Spotin"
              title="Search (Ctrl+K)"
              className="spotin-icon-btn inline-flex h-11 w-11 items-center justify-center rounded-xl sm:h-10 sm:w-10"
            >
              <Search className="h-[18px] w-[18px]" aria-hidden={true} />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="spotin-icon-btn inline-flex h-11 w-11 items-center justify-center rounded-xl sm:h-10 sm:w-10"
            >
              {menuOpen ? (
                <X className="h-[18px] w-[18px]" aria-hidden={true} />
              ) : (
                <span aria-hidden="true" className="flex w-[18px] flex-col gap-[5px]">
                  <span className="h-[2px] w-full rounded-full bg-[var(--text)]" />
                  <span className="h-[2px] w-full rounded-full bg-[var(--accent-soft)]" />
                </span>
              )}
            </button>

            {/* Glassmorphic Two-Line Menu Drawer / Dropdown */}
            {menuOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] sm:hidden"
                />
                <div
                  role="menu"
                  aria-label="Spotin menu"
                  className="spotin-glass fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 max-h-[82dvh] overflow-y-auto rounded-3xl border border-[var(--border)] p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-12 sm:w-80 sm:rounded-2xl"
                >
                  {/* Profile / Guest Header */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-fg)]">
                        {user ? userInitial : <User className="h-4 w-4" aria-hidden={true} />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[var(--text)]">
                            {user ? displayName : "Guest Mode"}
                          </p>
                          {!user && (
                            <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-soft)]">
                              Guest
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {user ? user.email : "Saved locally — sign in anytime to sync"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Mobile / Tablet Quick Tabs */}
                  <div className="mt-3 grid grid-cols-2 gap-1.5 xl:hidden">
                    {PRIMARY_TABS.map((tab) => {
                      const isActive = activeRoute === tab.id;
                      const { Icon } = tab;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSelectRoute(tab.id)}
                          className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                            isActive
                              ? "spotin-chip-active"
                              : "spotin-chip-inactive"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3">
                    {user ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectRoute("profile")}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                      >
                        <User className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        <span>Profile &amp; Account</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAuth();
                        }}
                        className="spotin-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
                      >
                        <User className="h-4 w-4" aria-hidden={true} />
                        <span>Sign In / Create Account</span>
                      </button>
                    )}

                    {/* Dark / Light Mode Toggle */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onToggleTheme}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="inline-flex items-center gap-3">
                        {theme === "dark" ? (
                          <Moon className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        ) : (
                          <Sun className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        )}
                        <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
                      </span>
                      <span
                        className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                          theme === "dark" ? "bg-[var(--accent)] justify-end" : "bg-[var(--border)] justify-start"
                        }`}
                      >
                        <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>

                    {/* Smart Reminders Toggle */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onToggleSmartReminders}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Bell className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        <span>Smart Reminders</span>
                      </span>
                      <span
                        className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                          smartRemindersEnabled
                            ? "bg-[var(--accent)] justify-end"
                            : "bg-[var(--border)] justify-start"
                        }`}
                      >
                        <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectRoute("watchlist")}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Bookmark className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        <span>Watchlist &amp; Saved Lists</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[var(--muted)]">
                        {watchlistCount}
                      </span>
                    </button>

                    {onOpenInterestPicker && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenInterestPicker();
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                      >
                        <span className="inline-flex items-center gap-3">
                          <Sparkles className="h-4 w-4 text-[var(--accent-community)]" aria-hidden={true} />
                          <span>Personalise Feed</span>
                        </span>
                        {userInterestsCount > 0 && (
                          <span className="font-mono text-xs tabular-nums text-[var(--muted)]">
                            {userInterestsCount}
                          </span>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenSubmitEvent();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <PlusCircle className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                      <span>Submit an Event</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectRoute("my-events")}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="inline-flex items-center gap-3">
                        <CalendarCheck2 className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                        <span>My Events</span>
                      </span>
                      {!user && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                          Sign in
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenInstall();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <Download className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                      <span>Install App (Android APK)</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        if (onOpenFaq) onOpenFaq();
                        else handleSelectRoute("faq");
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <HelpCircle className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                      <span>FAQs &amp; Help</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        if (onOpenFeedback) onOpenFeedback();
                        else handleSelectRoute("feedback");
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)]"
                    >
                      <MessageSquareHeart className="h-4 w-4 text-[var(--accent)]" aria-hidden={true} />
                      <span>Submit Review &amp; Feedback</span>
                    </button>

                    <div className="mt-1 border-t border-[var(--border)] pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenLegalSection) {
                            onOpenLegalSection("terms");
                          } else {
                            handleSelectRoute("legal");
                          }
                        }}
                        className="flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                      >
                        <span>Terms &amp; Conditions</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenLegalSection) {
                            onOpenLegalSection("privacy");
                          } else {
                            handleSelectRoute("legal");
                          }
                        }}
                        className="flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                      >
                        <span>Privacy Policy</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenLegalSection) {
                            onOpenLegalSection("sources");
                          } else {
                            handleSelectRoute("legal");
                          }
                        }}
                        className="flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                      >
                        <span>Sources &amp; Acknowledgements</span>
                      </button>
                      <p className="px-3 pb-1 pt-1.5 text-[10px] font-medium text-[var(--muted)]">
                        Discover. Rate. Gather. · © 2026 Spotin. All rights reserved.
                      </p>
                    </div>

                    {user && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void onSignOut();
                        }}
                        className="mt-1 flex min-h-[44px] w-full items-center gap-3 rounded-xl border-t border-[var(--border)] px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                      >
                        <LogOut className="h-4 w-4" aria-hidden={true} />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="spotin-glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--border)] px-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:hidden"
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
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold transition-all active:scale-[0.96] ${
                isActive ? "text-[var(--accent-soft)]" : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="spotin-accent-bar absolute top-0 h-[2px] w-7 rounded-full"
                />
              )}
              <Icon className="h-[19px] w-[19px]" aria-hidden={true} />
              <span className="truncate">{tab.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => handleSelectRoute("calendar")}
          aria-current={activeRoute === "calendar" ? "page" : undefined}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold transition-all active:scale-[0.96] ${
            activeRoute === "calendar"
              ? "text-[var(--accent-soft)]"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          {activeRoute === "calendar" && (
            <span
              aria-hidden="true"
              className="spotin-accent-bar absolute top-0 h-[2px] w-7 rounded-full"
            />
          )}
          <Calendar className="h-[19px] w-[19px]" aria-hidden={true} />
          <span className="truncate">Calendar</span>
        </button>
      </nav>
    </>
  );
}
