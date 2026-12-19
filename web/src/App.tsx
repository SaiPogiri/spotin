import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, WifiOff } from "lucide-react";
import { AuthModal } from "./components/AuthModal";
import { DetailModal, type DetailModalItem } from "./components/DetailModal";
import { GlobalSearchModal } from "./components/GlobalSearchModal";
import { InstallAppModal } from "./components/InstallAppModal";
import { SpotinAssistant } from "./components/SpotinAssistant";
import { SpotinLogo } from "./components/SpotinLogo";
import {
  SubmitDiscoveryModal,
  type SubmitDiscoveryOutcome,
} from "./components/SubmitDiscoveryModal";
import { TopNav } from "./components/TopNav";
import { LOCAL_SPORTS_EVENTS } from "./data/localSportsEvents";
import { SITE_METADATA } from "./lib/appConfig";
import { useAuth } from "./lib/auth";
import {
  SpotinDataAdapter,
  generateInviteCode,
  getPendingSubmissions,
  getPrivateEventByInviteCode,
  getPublicLists,
  getSmartRemindersEnabled,
  recordPendingSubmission,
  savePrivateEvent,
  setSmartRemindersEnabled,
  updateSubmissionQueueStatus,
} from "./lib/data/SpotinDataAdapter";
import { useOnlineStatus } from "./lib/pwa";
import { useWatchlist } from "./lib/watchlist";
import { CalendarPage } from "./pages/CalendarPage";
import { CommunitiesPage } from "./pages/Communities";
import { EntertainmentPage } from "./pages/EntertainmentPage";
import { ExploreNearbyPage } from "./pages/ExploreNearbyPage";
import { HomePage } from "./pages/HomePage";
import { LegalPage } from "./pages/Legal";
import { ProfilePage } from "./pages/ProfilePage";
import { ReviewQueuePage } from "./pages/ReviewQueuePage";
import { SportsPage } from "./pages/Sports";
import { WatchlistPage } from "./pages/WatchlistPage";
import type { CatalogFallbackFlags } from "./services/spotinService";
import type {
  DiscoveryCategory,
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PendingSubmission,
  PromotionRow,
  ReviewQueueStatus,
  SpotinRoute,
  SubmitDiscoveryInput,
  ThemeMode,
  UpdateWatchlistInput,
  VerificationStatus,
} from "./types/spotin";

const ROUTE_PATHS: Record<SpotinRoute, string> = {
  home: "/",
  entertainment: "/entertainment",
  explore: "/explore",
  calendar: "/calendar",
  sports: "/sports",
  communities: "/communities",
  watchlist: "/watchlist",
  profile: "/profile",
  review: "/review",
  legal: "/legal",
};

function parseInitialRoute(): SpotinRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith("/entertainment")) return "entertainment";
  if (path.startsWith("/explore")) return "explore";
  if (path.startsWith("/calendar")) return "calendar";
  if (path.startsWith("/sports")) return "sports";
  if (path.startsWith("/communities")) return "communities";
  if (path.startsWith("/watchlist")) return "watchlist";
  if (path.startsWith("/profile")) return "profile";
  if (path.startsWith("/review")) return "review";
  if (path.startsWith("/legal") || path.startsWith("/privacy") || path.startsWith("/terms")) {
    return "legal";
  }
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

function normalizeEventKey(title: string, city: string): string {
  const normTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normCity = city.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${normTitle}::${normCity}`;
}

function mergeEventsWithLocalSports(incoming: LocalEventRow[]): LocalEventRow[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const merged: LocalEventRow[] = [];
  for (const row of [...incoming, ...LOCAL_SPORTS_EVENTS]) {
    const key = normalizeEventKey(row.title, row.city);
    if (seenIds.has(row.$id) || (key !== "::" && seenKeys.has(key))) continue;
    seenIds.add(row.$id);
    if (key !== "::") seenKeys.add(key);
    merged.push(row);
  }
  return merged;
}

export function App() {
  const { user, signIn, signUp, signOut } = useAuth();
  const isOnline = useOnlineStatus();
  const watchlistState = useWatchlist(user?.$id ?? null);

  const [activeRoute, setActiveRoute] = useState<SpotinRoute>(parseInitialRoute);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitDefaultCategory, setSubmitDefaultCategory] =
    useState<DiscoveryCategory>("Events");
  const [selectedDetail, setSelectedDetail] = useState<DetailModalItem | null>(null);
  const [smartRemindersEnabled, setSmartRemindersState] = useState<boolean>(() =>
    getSmartRemindersEnabled()
  );
  const [submissions, setSubmissions] = useState<PendingSubmission[]>(() =>
    getPendingSubmissions()
  );
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);

  const [entertainment, setEntertainment] = useState<EntertainmentItemRow[]>([]);
  const [events, setEvents] = useState<LocalEventRow[]>(() =>
    mergeEventsWithLocalSports([])
  );
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [newsFeed, setNewsFeed] = useState<NewsFeedRow[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [fallbackFlags, setFallbackFlags] = useState<CatalogFallbackFlags>({
    entertainment: false,
    events: false,
    promotions: false,
    newsFeed: false,
  });
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const pendingReviewCount = useMemo(
    () => submissions.filter((s) => s.status === "pending_review").length,
    [submissions]
  );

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
        theme === "dark" ? "#07090f" : "#f4f7fb"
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

  const showToast = useCallback((message: string) => {
    setActionFeedback(message);
    window.setTimeout(() => {
      setActionFeedback((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  const handleToggleSmartReminders = useCallback(() => {
    const next = !smartRemindersEnabled;
    setSmartRemindersState(next);
    setSmartRemindersEnabled(next);

    if (next && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        void Notification.requestPermission().then((perm) => {
          showToast(
            perm === "granted"
              ? "Smart Reminders enabled with browser alerts."
              : "Smart Reminders saved in Spotin."
          );
        });
        return;
      }
    }

    showToast(
      next
        ? "Smart Reminders enabled for saved titles and events."
        : "Smart Reminders paused."
    );
  }, [smartRemindersEnabled, showToast]);

  const openSubmitModal = useCallback((category: DiscoveryCategory = "Events") => {
    setSubmitDefaultCategory(category);
    setSubmitModalOpen(true);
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchModalOpen((prev) => !prev);
        return;
      }
      if (
        event.key === "/" &&
        !searchModalOpen &&
        !authModalOpen &&
        !installModalOpen &&
        !submitModalOpen &&
        !selectedDetail
      ) {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          target?.isContentEditable
        ) {
          return;
        }
        event.preventDefault();
        setSearchModalOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchModalOpen, authModalOpen, installModalOpen, submitModalOpen, selectedDetail]);

  const loadCatalog = useCallback(async (searchQuery?: string) => {
    setLoadingCatalog(true);
    try {
      const bundle = await SpotinDataAdapter.fetchCatalog(searchQuery);
      setEntertainment(bundle.entertainment);
      setEvents(mergeEventsWithLocalSports(bundle.events));
      setPromotions(bundle.promotions);
      setNewsFeed(bundle.newsFeed);
      setFallbackFlags(bundle.fallbackFlags);
      setCatalogNotice(bundle.notice ?? null);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Deep-link support for /?invite=<code> private gatherings and /?item=<id> public share links
  useEffect(() => {
    if (deepLinkHandled) return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("invite");
    if (inviteCode) {
      const privateEvent = getPrivateEventByInviteCode(inviteCode);
      if (privateEvent) {
        setSelectedDetail({ kind: "event", data: privateEvent });
        showToast(`Opened private invite: ${privateEvent.title}`);
      } else {
        showToast("Invite not found on this device. Check the code with your host.");
      }
      setDeepLinkHandled(true);
      return;
    }

    if (loadingCatalog) return;
    const sharedId = params.get("item");
    if (!sharedId) {
      setDeepLinkHandled(true);
      return;
    }

    const foundEnt = entertainment.find((i) => i.$id === sharedId);
    if (foundEnt) {
      setSelectedDetail({ kind: "entertainment", data: foundEnt });
      setDeepLinkHandled(true);
      return;
    }
    const foundEvt = events.find((e) => e.$id === sharedId);
    if (foundEvt) {
      setSelectedDetail({ kind: "event", data: foundEvt });
      setDeepLinkHandled(true);
      return;
    }
    const foundPromo = promotions.find((p) => p.$id === sharedId);
    if (foundPromo) {
      setSelectedDetail({ kind: "promotion", data: foundPromo });
      setDeepLinkHandled(true);
      return;
    }
    const foundNews = newsFeed.find((n) => n.$id === sharedId);
    if (foundNews) {
      setSelectedDetail({ kind: "news", data: foundNews });
      setDeepLinkHandled(true);
      return;
    }
    const foundList = getPublicLists().find((l) => l.id === sharedId);
    if (foundList) {
      navigate("watchlist");
      showToast(`Opened shared list: ${foundList.title}`);
    }
    setDeepLinkHandled(true);
  }, [
    deepLinkHandled,
    loadingCatalog,
    entertainment,
    events,
    promotions,
    newsFeed,
    navigate,
    showToast,
  ]);

  const handleAddToWatchlist = async (itemId: string) => {
    try {
      const mode = await watchlistState.addItem(itemId);
      showToast(
        mode === "appwrite"
          ? "Saved to your watchlist."
          : "Saved on this device (Guest Mode)."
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
      await watchlistState.updateItem(rowId, patch);
    } catch {
      showToast("Could not update watchlist entry.");
    }
  };

  const handleDeleteWatchlist = async (rowId: string) => {
    try {
      await watchlistState.removeItem(rowId);
      showToast("Removed from watchlist.");
    } catch {
      showToast("Could not remove item from watchlist.");
    }
  };

  const handleSyncLocalWatchlist = async () => {
    const count = await watchlistState.syncLocalToAccount();
    showToast(
      count > 0
        ? `Moved ${count} saved item${count === 1 ? "" : "s"} to your account.`
        : "Your watchlist is already up to date."
    );
  };

  const handleSignIn = async (email: string, password: string) => {
    const signedIn = await signIn(email, password);
    showToast(`Signed in as ${signedIn.email}`);
  };

  const handleSignUp = async (name: string, email: string, password: string) => {
    await signUp(name, email, password);
    showToast("Account created and signed in.");
  };

  const handleSignOut = async () => {
    await signOut();
    showToast("Signed out to Guest Mode.");
  };

  const handleSubmitDiscovery = async (
    input: SubmitDiscoveryInput
  ): Promise<SubmitDiscoveryOutcome> => {
    const isPromoCategory =
      input.category === "Restaurant Offers" || input.category === "Goodies";

    // Private invite-only events stay strictly separated from public feeds, maps & search.
    if (!isPromoCategory && input.visibility === "private") {
      const nowIso = new Date().toISOString();
      const startIso = input.startDate
        ? new Date(input.startDate).toISOString()
        : nowIso;
      const endIso = input.endDate ? new Date(input.endDate).toISOString() : null;
      const privateRow: LocalEventRow = {
        $id: `priv_evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        $sequence: "0",
        $tableId: "private_events",
        $databaseId: "local",
        $createdAt: nowIso,
        $updatedAt: nowIso,
        $permissions: [],
        title: input.title.trim().slice(0, 200),
        category: input.category,
        city: input.city.trim().slice(0, 120),
        venue: input.venue.trim().slice(0, 200),
        address: input.address?.trim() || null,
        start_date: Number.isNaN(new Date(startIso).getTime()) ? nowIso : startIso,
        end_date: endIso && !Number.isNaN(new Date(endIso).getTime()) ? endIso : null,
        source_url: input.sourceUrl?.trim() || null,
        verification_status: "community_confirmed",
        last_checked_at: nowIso,
        entry_fee: input.isFreeEvent ? 0 : input.entryFee ?? 0,
        organizer_name: input.organizerName?.trim() || input.venue.trim(),
        organizer_type: input.organizerType || "Friend Group",
        visibility: "private",
        invite_code: generateInviteCode(),
        max_guests: input.maxGuests ?? null,
        what_to_bring: input.whatToBring?.trim() || null,
        base_going_count: 1,
      };

      const savedPrivate = savePrivateEvent(privateRow);
      showToast("Private invite-only event created.");
      return {
        kind: "event",
        visibility: "private",
        eventRow: savedPrivate,
        inviteCode: savedPrivate.invite_code ?? undefined,
      };
    }

    const result = await SpotinDataAdapter.submitDiscovery(user?.$id ?? null, input);
    const enrichedRow =
      result.kind === "event"
        ? ({
            ...(result.row as LocalEventRow),
            entry_fee: input.isFreeEvent ? 0 : input.entryFee ?? 0,
            organizer_name: input.organizerName || undefined,
            organizer_type: input.organizerType || undefined,
            visibility: "public",
            max_guests: input.maxGuests ?? null,
            what_to_bring: input.whatToBring?.trim() || null,
            review_status: "pending_review",
            base_going_count: 1,
          } as LocalEventRow)
        : (result.row as PromotionRow);

    if (result.kind === "event") {
      setEvents((prev) => [enrichedRow as LocalEventRow, ...prev]);
    } else {
      setPromotions((prev) => [enrichedRow as PromotionRow, ...prev]);
    }

    recordPendingSubmission(result.kind, enrichedRow);
    setSubmissions(getPendingSubmissions());

    showToast(
      result.savedTo === "appwrite"
        ? "Submitted for Review! Thank you for sharing."
        : "Submitted for Review on this device."
    );
    return {
      kind: result.kind,
      visibility: "public",
      eventRow: result.kind === "event" ? (enrichedRow as LocalEventRow) : undefined,
    };
  };

  const handleModerateSubmission = (
    submissionId: string,
    queueStatus: ReviewQueueStatus,
    verificationStatus: VerificationStatus
  ) => {
    const updatedQueue = updateSubmissionQueueStatus(
      submissionId,
      queueStatus,
      verificationStatus
    );
    setSubmissions(updatedQueue);

    const target = updatedQueue.find((s) => s.id === submissionId);
    if (target?.kind === "event") {
      setEvents((prev) =>
        prev.map((row) =>
          row.$id === submissionId
            ? {
                ...row,
                verification_status: verificationStatus,
                review_status: queueStatus,
                is_verified_host:
                  queueStatus === "officially_confirmed" ? true : row.is_verified_host,
                last_checked_at: new Date().toISOString(),
              }
            : row
        )
      );
    } else if (target?.kind === "promotion") {
      setPromotions((prev) =>
        prev.map((row) =>
          row.$id === submissionId
            ? {
                ...row,
                verification_status: verificationStatus,
                last_checked_at: new Date().toISOString(),
              }
            : row
        )
      );
    }

    showToast(
      queueStatus === "officially_confirmed"
        ? "Marked as Officially Confirmed."
        : queueStatus === "approved"
          ? "Submission approved."
          : "Submission declined."
    );
  };

  const handleUpdateVerification = async (
    kind: "event" | "promotion",
    rowId: string,
    status: VerificationStatus
  ) => {
    const { savedTo, lastCheckedAt } = await SpotinDataAdapter.updateVerification(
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
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <TopNav
        activeRoute={activeRoute}
        onNavigate={navigate}
        user={user}
        watchlistCount={watchlistState.items.length}
        theme={theme}
        smartRemindersEnabled={smartRemindersEnabled}
        pendingReviewCount={pendingReviewCount}
        onToggleTheme={toggleTheme}
        onToggleSmartReminders={handleToggleSmartReminders}
        onOpenInstall={() => setInstallModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSearch={() => setSearchModalOpen(true)}
        onOpenSubmitEvent={() => openSubmitModal("Events")}
        onSignOut={handleSignOut}
      />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/12 px-4 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 sm:px-6"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
          <span>You are offline — showing saved content until you reconnect.</span>
        </div>
      )}

      {catalogNotice && (
        <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-center text-xs text-[var(--muted)] sm:px-6">
          {catalogNotice}
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 py-5 sm:px-6 sm:py-10">
        {activeRoute === "home" && (
          <HomePage
            entertainment={entertainment}
            events={events}
            promotions={promotions}
            newsFeed={newsFeed}
            watchlist={watchlistState.items}
            loading={loadingCatalog}
            fallbackFlags={fallbackFlags}
            onNavigate={navigate}
            onAddToWatchlist={handleAddToWatchlist}
            onOpenInstall={() => setInstallModalOpen(true)}
            onOpenSubmitEvent={() => openSubmitModal("Events")}
            onOpenDetail={setSelectedDetail}
            onNotify={showToast}
          />
        )}

        {activeRoute === "entertainment" && (
          <EntertainmentPage
            items={entertainment}
            newsFeed={newsFeed}
            watchlist={watchlistState.items}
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
            watchlist={watchlistState.items}
            onAddToWatchlist={handleAddToWatchlist}
            onOpenDetail={setSelectedDetail}
          />
        )}

        {activeRoute === "sports" && (
          <SportsPage
            user={user}
            events={events}
            onOpenDetail={setSelectedDetail}
            onHostSportsEvent={() => openSubmitModal("Sports Events")}
            onNotify={showToast}
          />
        )}

        {activeRoute === "communities" && (
          <CommunitiesPage
            user={user}
            onOpenAuth={() => setAuthModalOpen(true)}
            onNotify={showToast}
          />
        )}

        {activeRoute === "watchlist" && (
          <WatchlistPage
            user={user}
            watchlist={watchlistState.items}
            entertainment={entertainment}
            storageMode={watchlistState.storageMode}
            pendingLocalCount={watchlistState.pendingLocalCount}
            onUpdateRow={handleUpdateWatchlist}
            onDeleteRow={handleDeleteWatchlist}
            onSyncLocalToAccount={handleSyncLocalWatchlist}
            onOpenAuth={() => setAuthModalOpen(true)}
            onNavigate={navigate}
            onNotify={showToast}
          />
        )}

        {activeRoute === "profile" && (
          <ProfilePage
            user={user}
            watchlistCount={watchlistState.items.length}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSignOut={handleSignOut}
            onOpenInstall={() => setInstallModalOpen(true)}
            onOpenLegal={() => navigate("legal")}
          />
        )}

        {activeRoute === "review" && (
          <ReviewQueuePage
            events={events}
            promotions={promotions}
            entertainmentCount={entertainment.length}
            submissions={submissions}
            onModerate={handleModerateSubmission}
            onOpenSubmitEvent={() => openSubmitModal("Events")}
            onBack={() => navigate("home")}
          />
        )}

        {activeRoute === "legal" && (
          <LegalPage onBack={() => navigate("home")} />
        )}
      </main>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
        onOpenLegal={() => navigate("legal")}
      />

      <DetailModal
        item={selectedDetail}
        currentUserId={user?.$id ?? "guest"}
        currentUserName={user?.name || user?.email?.split("@")[0] || "Guest"}
        onClose={() => setSelectedDetail(null)}
        isSaved={
          selectedDetail?.kind === "entertainment"
            ? watchlistState.isSaved(selectedDetail.data.$id)
            : false
        }
        onAddToWatchlist={handleAddToWatchlist}
        onUpdateVerification={(kind, rowId, status) =>
          void handleUpdateVerification(kind, rowId, status)
        }
        onNotify={showToast}
      />

      <SubmitDiscoveryModal
        open={submitModalOpen}
        defaultCity="Visakhapatnam"
        defaultCategory={submitDefaultCategory}
        isSignedIn={Boolean(user)}
        onClose={() => setSubmitModalOpen(false)}
        onSubmit={handleSubmitDiscovery}
        onOpenEventDetail={(row) => setSelectedDetail({ kind: "event", data: row })}
      />

      <GlobalSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        entertainment={entertainment}
        events={events}
        promotions={promotions}
        newsFeed={newsFeed}
        onSelectDetail={setSelectedDetail}
        onNavigate={navigate}
      />

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />

      <SpotinAssistant
        entertainment={entertainment}
        events={events}
        promotions={promotions}
        newsFeed={newsFeed}
        onOpenDetail={setSelectedDetail}
        onOpenSubmitEvent={() => openSubmitModal("Events")}
        onNavigate={navigate}
      />

      {actionFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-center text-xs font-medium text-[var(--text)] shadow-xl sm:left-auto sm:right-5 sm:w-auto sm:text-left md:bottom-5"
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
                onClick={() => navigate("sports")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Sports
              </button>
              <button
                type="button"
                onClick={() => navigate("communities")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Communities
              </button>
              <button
                type="button"
                onClick={() => navigate("review")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Review Queue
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
                onClick={() => navigate("legal")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Terms &amp; Privacy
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
              Credits:{" "}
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
              ,{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                OpenStreetMap
              </a>
              , and official entertainment publishers.
            </p>
            <p>
              Updated regularly. Discovery only — no unauthorized streams.{" "}
              <button
                type="button"
                onClick={() => navigate("legal")}
                className="font-medium text-[var(--text)] underline underline-offset-2 hover:text-[var(--accent)]"
              >
                Terms &amp; Privacy
              </button>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
