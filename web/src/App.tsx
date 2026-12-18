import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { DetailModal, type DetailModalItem } from "./components/DetailModal";
import { InstallAppModal } from "./components/InstallAppModal";
import { SpotinLogo } from "./components/SpotinLogo";
import { TopNav } from "./components/TopNav";
import { SITE_METADATA } from "./lib/appConfig";
import { CalendarPage } from "./pages/CalendarPage";
import { CommunitiesPage } from "./pages/CommunitiesPage";
import { EntertainmentPage } from "./pages/EntertainmentPage";
import { ExploreNearbyPage } from "./pages/ExploreNearbyPage";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import { WatchlistPage } from "./pages/WatchlistPage";
import {
  type CatalogFallbackFlags,
  createWatchlistRow,
  deleteWatchlistRow,
  fetchDiscoveryCatalog,
  fetchUserWatchlist,
  getCurrentUser,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
  submitDiscoveryItem,
  updateDiscoveryVerification,
  updateWatchlistRow,
} from "./services/spotinService";
import type {
  AuthUser,
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SpotinRoute,
  SubmitDiscoveryInput,
  ThemeMode,
  UpdateWatchlistInput,
  VerificationStatus,
  WatchlistRow,
} from "./types/spotin";

const ROUTE_PATHS: Record<SpotinRoute, string> = {
  home: "/",
  entertainment: "/entertainment",
  explore: "/explore",
  calendar: "/calendar",
  communities: "/communities",
  watchlist: "/watchlist",
  profile: "/profile",
};

function parseInitialRoute(): SpotinRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith("/entertainment")) return "entertainment";
  if (path.startsWith("/explore")) return "explore";
  if (path.startsWith("/calendar")) return "calendar";
  if (path.startsWith("/communities")) return "communities";
  if (path.startsWith("/watchlist")) return "watchlist";
  if (path.startsWith("/profile")) return "profile";
  return "home";
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(SITE_METADATA.themeStorageKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: light)").matches
  ) {
    return "light";
  }
  return "dark";
}

export function App() {
  const [activeRoute, setActiveRoute] = useState<SpotinRoute>(parseInitialRoute);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<DetailModalItem | null>(null);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [entertainment, setEntertainment] = useState<EntertainmentItemRow[]>([]);
  const [events, setEvents] = useState<LocalEventRow[]>([]);
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [newsFeed, setNewsFeed] = useState<NewsFeedRow[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [fallbackFlags, setFallbackFlags] = useState<CatalogFallbackFlags>({
    entertainment: false,
    events: false,
    promotions: false,
    newsFeed: false,
  });
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        "content",
        theme === "dark" ? "#0b0d12" : "#f6f7f9"
      );
    }

    try {
      localStorage.setItem(SITE_METADATA.themeStorageKey, theme);
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const navigate = useCallback((route: SpotinRoute) => {
    setActiveRoute(route);
    const targetPath = ROUTE_PATHS[route];
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPopState = () => setActiveRoute(parseInitialRoute());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadCatalog = useCallback(async (searchQuery?: string) => {
    setLoadingCatalog(true);
    try {
      const bundle = await fetchDiscoveryCatalog(searchQuery);
      setEntertainment(bundle.entertainment);
      setEvents(bundle.events);
      setPromotions(bundle.promotions);
      setNewsFeed(bundle.newsFeed);
      setFallbackFlags(bundle.fallbackFlags);
      setCatalogNotice(bundle.notice ?? null);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadSessionAndWatchlist = useCallback(async () => {
    const activeUser = await getCurrentUser();
    setUser(activeUser);
    const rows = await fetchUserWatchlist(activeUser?.$id ?? null);
    setWatchlist(rows);
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadSessionAndWatchlist();
  }, [loadCatalog, loadSessionAndWatchlist]);

  const showToast = useCallback((message: string) => {
    setActionFeedback(message);
    window.setTimeout(() => {
      setActionFeedback((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  const handleAddToWatchlist = async (itemId: string) => {
    try {
      const created = await createWatchlistRow(user?.$id ?? null, {
        item_id: itemId,
        status: "planned",
        progress: 0,
        is_favorite: false,
      });
      setWatchlist((prev) =>
        prev.some((r) => r.$id === created.$id || r.item_id === created.item_id)
          ? prev
          : [created, ...prev]
      );
      showToast(
        user
          ? "Saved to your private Appwrite watchlist."
          : "Saved for this Guest Mode session."
      );
    } catch {
      showToast("Could not save to watchlist. Please try again.");
    }
  };

  const handleUpdateWatchlist = async (
    rowId: string,
    patch: UpdateWatchlistInput
  ) => {
    try {
      const updated = await updateWatchlistRow(user?.$id ?? null, rowId, patch);
      setWatchlist((prev) => prev.map((r) => (r.$id === rowId ? updated : r)));
    } catch {
      showToast("Could not update watchlist entry.");
    }
  };

  const handleDeleteWatchlist = async (rowId: string) => {
    try {
      await deleteWatchlistRow(user?.$id ?? null, rowId);
      setWatchlist((prev) => prev.filter((r) => r.$id !== rowId));
      showToast("Removed from watchlist.");
    } catch {
      showToast("Could not remove item from watchlist.");
    }
  };

  const handleSignIn = async (email: string, password: string) => {
    const signedIn = await signInWithEmail(email, password);
    setUser(signedIn);
    const rows = await fetchUserWatchlist(signedIn.$id);
    setWatchlist(rows);
    showToast(`Signed in as ${signedIn.email}`);
  };

  const handleSignUp = async (name: string, email: string, password: string) => {
    const createdUser = await signUpWithEmail(name, email, password);
    setUser(createdUser);
    const rows = await fetchUserWatchlist(createdUser.$id);
    setWatchlist(rows);
    showToast("Account created and signed in.");
  };

  const handleSignOut = async () => {
    await signOutCurrentUser();
    setUser(null);
    const guestRows = await fetchUserWatchlist(null);
    setWatchlist(guestRows);
    showToast("Signed out to Guest Mode.");
  };

  const handleSubmitDiscovery = async (input: SubmitDiscoveryInput) => {
    const result = await submitDiscoveryItem(user?.$id ?? null, input);
    if (result.kind === "event") {
      setEvents((prev) => [result.row as LocalEventRow, ...prev]);
    } else {
      setPromotions((prev) => [result.row as PromotionRow, ...prev]);
    }
    showToast(
      result.savedTo === "appwrite"
        ? "Discovery submitted to Appwrite as Community Reported."
        : "Saved locally for this session as Community Reported."
    );
  };

  const handleUpdateVerification = async (
    kind: "event" | "promotion",
    rowId: string,
    status: VerificationStatus
  ) => {
    const { savedTo, lastCheckedAt } = await updateDiscoveryVerification(
      user?.$id ?? null,
      kind,
      rowId,
      status
    );
    if (kind === "event") {
      setEvents((prev) =>
        prev.map((row) =>
          row.$id === rowId
            ? { ...row, verification_status: status, last_checked_at: lastCheckedAt }
            : row
        )
      );
      setSelectedDetail((current) =>
        current && current.kind === "event" && current.data.$id === rowId
          ? {
              kind: "event",
              data: {
                ...current.data,
                verification_status: status,
                last_checked_at: lastCheckedAt,
              },
            }
          : current
      );
    } else {
      setPromotions((prev) =>
        prev.map((row) =>
          row.$id === rowId
            ? { ...row, verification_status: status, last_checked_at: lastCheckedAt }
            : row
        )
      );
      setSelectedDetail((current) =>
        current && current.kind === "promotion" && current.data.$id === rowId
          ? {
              kind: "promotion",
              data: {
                ...current.data,
                verification_status: status,
                last_checked_at: lastCheckedAt,
              },
            }
          : current
      );
    }
    showToast(
      status === "community_confirmed"
        ? savedTo === "appwrite"
          ? "Confirmed active and saved."
          : "Marked Community Confirmed for this session."
        : savedTo === "appwrite"
          ? "Reported expired and saved."
          : "Marked Expired for this session."
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] pb-16 md:pb-0">
      <TopNav
        activeRoute={activeRoute}
        onNavigate={navigate}
        user={user}
        watchlistCount={watchlist.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenInstall={() => setInstallModalOpen(true)}
      />

      {catalogNotice && (
        <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-center text-xs text-[var(--muted)] sm:px-6">
          {catalogNotice}
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {activeRoute === "home" && (
          <HomePage
            entertainment={entertainment}
            events={events}
            promotions={promotions}
            newsFeed={newsFeed}
            watchlist={watchlist}
            loading={loadingCatalog}
            fallbackFlags={fallbackFlags}
            onNavigate={navigate}
            onAddToWatchlist={handleAddToWatchlist}
            onOpenInstall={() => setInstallModalOpen(true)}
            onOpenDetail={setSelectedDetail}
          />
        )}

        {activeRoute === "entertainment" && (
          <EntertainmentPage
            items={entertainment}
            watchlist={watchlist}
            loading={loadingCatalog}
            isFallback={fallbackFlags.entertainment}
            onSearchSubmit={(query) => void loadCatalog(query)}
            onAddToWatchlist={handleAddToWatchlist}
            onOpenDetail={setSelectedDetail}
          />
        )}

        {activeRoute === "explore" && (
          <ExploreNearbyPage
            events={events}
            promotions={promotions}
            isSignedIn={Boolean(user)}
            isEventsFallback={fallbackFlags.events}
            isPromotionsFallback={fallbackFlags.promotions}
            onOpenDetail={setSelectedDetail}
            onSubmitDiscovery={handleSubmitDiscovery}
          />
        )}

        {activeRoute === "calendar" && (
          <CalendarPage
            entertainment={entertainment}
            events={events}
            promotions={promotions}
            watchlist={watchlist}
            onAddToWatchlist={handleAddToWatchlist}
          />
        )}

        {activeRoute === "communities" && <CommunitiesPage />}

        {activeRoute === "watchlist" && (
          <WatchlistPage
            user={user}
            watchlist={watchlist}
            entertainment={entertainment}
            onUpdateRow={handleUpdateWatchlist}
            onDeleteRow={handleDeleteWatchlist}
            onNavigate={navigate}
          />
        )}

        {activeRoute === "profile" && (
          <ProfilePage
            user={user}
            watchlistCount={watchlist.length}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSignOut={handleSignOut}
            onOpenInstall={() => setInstallModalOpen(true)}
          />
        )}
      </main>

      <DetailModal
        item={selectedDetail}
        onClose={() => setSelectedDetail(null)}
        isSaved={
          selectedDetail?.kind === "entertainment"
            ? watchlist.some((row) => row.item_id === selectedDetail.data.$id)
            : false
        }
        onAddToWatchlist={handleAddToWatchlist}
        onUpdateVerification={(kind, rowId, status) =>
          void handleUpdateVerification(kind, rowId, status)
        }
      />

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />

      {actionFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-40 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--text)] shadow-xl md:bottom-5 md:right-5"
        >
          {actionFeedback}
        </div>
      )}

      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-8">
        <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5">
              <SpotinLogo size="sm" />
              <p className="text-xs text-[var(--muted)]">
                Entertainment &amp; Local Discovery · Official metadata &amp; verified venues
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[var(--muted)]">
              <button
                type="button"
                onClick={() => navigate("entertainment")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Entertainment
              </button>
              <button
                type="button"
                onClick={() => navigate("explore")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Explore Nearby
              </button>
              <button
                type="button"
                onClick={() => navigate("calendar")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => navigate("watchlist")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Watchlist
              </button>
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-[var(--accent)] transition-opacity hover:opacity-85"
              >
                <Download className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Android App</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-[11px] text-[var(--muted)]">
            <p>
              Data credited to{" "}
              <a
                href="https://www.tvmaze.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                TVmaze (CC BY-SA)
              </a>
              ,{" "}
              <a
                href="https://anilist.co/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                AniList
              </a>
              , and verified public RSS sources (Variety, The Hollywood Reporter, Deadline, IndieWire, What&apos;s on Netflix, FirstShowing, Collider, /Film, TheWrap, TVLine, TV Insider, Decider, The Playlist, ComingSoon, Dark Horizons, Roger Ebert, Screen Rant, MyAnimeList, Crunchyroll News, Anime Corner, Anime UK News, CBR, The A.V. Club, ComicBook, IGN).
            </p>
            <p>Synced every 2 hours with automatic expiry pruning. No unauthorized streams or scraped content.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
