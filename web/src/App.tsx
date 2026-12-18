import { useCallback, useEffect, useState } from "react";
import { TopNav } from "./components/TopNav";
import { CalendarPage } from "./pages/CalendarPage";
import { CommunitiesPage } from "./pages/CommunitiesPage";
import { EntertainmentPage } from "./pages/EntertainmentPage";
import { ExploreNearbyPage } from "./pages/ExploreNearbyPage";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import { WatchlistPage } from "./pages/WatchlistPage";
import {
  createWatchlistRow,
  deleteWatchlistRow,
  fetchDiscoveryCatalog,
  fetchUserWatchlist,
  getCurrentUser,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
  updateWatchlistRow,
} from "./services/spotinService";
import type {
  AuthUser,
  EntertainmentItemRow,
  LocalEventRow,
  PromotionRow,
  SpotinRoute,
  UpdateWatchlistInput,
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

export function App() {
  const [activeRoute, setActiveRoute] = useState<SpotinRoute>(parseInitialRoute);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [entertainment, setEntertainment] = useState<EntertainmentItemRow[]>([]);
  const [events, setEvents] = useState<LocalEventRow[]>([]);
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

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
          : "Saved to Guest Mode watchlist."
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not save to watchlist."
      );
    }
  };

  const handleUpdateWatchlist = async (
    rowId: string,
    patch: UpdateWatchlistInput
  ) => {
    try {
      const updated = await updateWatchlistRow(user?.$id ?? null, rowId, patch);
      setWatchlist((prev) => prev.map((r) => (r.$id === rowId ? updated : r)));
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not update watchlist."
      );
    }
  };

  const handleDeleteWatchlist = async (rowId: string) => {
    try {
      await deleteWatchlistRow(user?.$id ?? null, rowId);
      setWatchlist((prev) => prev.filter((r) => r.$id !== rowId));
      showToast("Removed from watchlist.");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not remove item."
      );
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

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#181615]">
      <TopNav
        activeRoute={activeRoute}
        onNavigate={navigate}
        user={user}
        watchlistCount={watchlist.length}
      />

      {catalogNotice && (
        <div className="border-b border-[#E7E2D8] bg-[#F3EFE7] px-4 py-2 text-center text-xs text-[#57524C] sm:px-6">
          {catalogNotice}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {activeRoute === "home" && (
          <HomePage
            entertainment={entertainment}
            events={events}
            promotions={promotions}
            watchlist={watchlist}
            onNavigate={navigate}
            onAddToWatchlist={handleAddToWatchlist}
          />
        )}

        {activeRoute === "entertainment" && (
          <EntertainmentPage
            items={entertainment}
            watchlist={watchlist}
            loading={loadingCatalog}
            onSearchSubmit={(query) => void loadCatalog(query)}
            onAddToWatchlist={handleAddToWatchlist}
          />
        )}

        {activeRoute === "explore" && (
          <ExploreNearbyPage events={events} promotions={promotions} />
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
          />
        )}
      </main>

      {actionFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-[#D6CEBE] bg-[#181615] px-4 py-2.5 text-xs font-medium text-white shadow-md"
        >
          {actionFeedback}
        </div>
      )}

      <footer className="border-t border-[#E7E2D8] bg-[#FBF9F5] py-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 text-xs text-[#6B645C] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Spotin · Entertainment &amp; Local Discovery</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigate("entertainment")}
              className="hover:text-[#181615]"
            >
              Entertainment
            </button>
            <button
              type="button"
              onClick={() => navigate("explore")}
              className="hover:text-[#181615]"
            >
              Explore Nearby
            </button>
            <button
              type="button"
              onClick={() => navigate("calendar")}
              className="hover:text-[#181615]"
            >
              Calendar
            </button>
            <button
              type="button"
              onClick={() => navigate("watchlist")}
              className="hover:text-[#181615]"
            >
              Watchlist
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
