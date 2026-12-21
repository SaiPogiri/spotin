import { useCallback, useEffect, useRef, useState } from "react";
import { Download, HelpCircle, MessageSquareHeart, WifiOff } from "lucide-react";
import { AuthModal } from "./components/AuthModal";
import { DetailModal, type DetailModalItem } from "./components/DetailModal";
import { GlobalSearchModal } from "./components/GlobalSearchModal";
import { InstallAppModal } from "./components/InstallAppModal";
import { InterestPickerModal } from "./components/InterestPickerModal";
import { LocationPickerModal } from "./components/LocationPickerModal";
import { SplashIntro } from "./components/SplashIntro";
import { SpotinAssistant } from "./components/SpotinAssistant";
import { SpotinLogo } from "./components/SpotinLogo";
import {
  SubmitDiscoveryModal,
  type SubmitDiscoveryOutcome,
} from "./components/SubmitDiscoveryModal";
import { TopNav } from "./components/TopNav";
import { INDIA_FEATURED_EVENTS } from "./data/indiaEventsSeed";
import { LOCAL_SPORTS_EVENTS } from "./data/localSportsEvents";
import { SITE_METADATA } from "./lib/appConfig";
import { useAuth } from "./lib/auth";
import {
  SpotinDataAdapter,
  generateInviteCode,
  getCachedLiveEntertainmentItems,
  getEventStatusOverrides,
  getListingReports,
  getManagedEvents,
  getPendingSubmissions,
  getPrivateEventByInviteCode,
  getPublicLists,
  getSmartRemindersEnabled,
  getSyncHealthSnapshot,
  getUserInterests,
  hasCompletedInterestOnboarding,
  isFollowingAnimeHub,
  resolveListingReport,
  savePrivateEvent,
  setEventStatusOverride,
  setFollowAnimeHub,
  setInterestOnboardingDone,
  setSmartRemindersEnabled,
  setUserInterests,
  submitListingReport,
  updateSubmissionQueueStatus,
} from "./lib/data/SpotinDataAdapter";
import {
  type ActiveLocation,
  clearActiveLocation,
  clearSessionLocation,
  loadActiveLocation,
  saveActiveLocation,
} from "./lib/geo";
import { useOnlineStatus } from "./lib/pwa";
import { applyDefaultSeo, applyItemSeo } from "./lib/seo";
import { useWatchlist } from "./lib/watchlist";
import { CalendarPage } from "./pages/CalendarPage";
import { CommunitiesPage } from "./pages/Communities";
import { EntertainmentPage } from "./pages/EntertainmentPage";
import { ExploreNearbyPage } from "./pages/ExploreNearbyPage";
import { FaqPage } from "./pages/FaqPage";
import { FeedbackPage } from "./pages/FeedbackPage";
import { HomePage } from "./pages/HomePage";
import { LegalPage, type LegalSectionId } from "./pages/Legal";
import { MyEventsPage } from "./pages/MyEventsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { ReviewQueuePage } from "./pages/ReviewQueuePage";
import { SportsPage } from "./pages/Sports";
import { WatchlistPage } from "./pages/WatchlistPage";
import type { FeedbackCategory } from "./lib/faqAndFeedback";
import { setStoredJoinMode } from "./services/eventSocialService";
import {
  fetchLiveInternetEvents,
  isActiveUpcomingEvent,
  isRealEventRow,
} from "./services/liveEventsService";
import type { CatalogFallbackFlags } from "./services/spotinService";
import type {
  DiscoveryCategory,
  EntertainmentItemRow,
  ListingIssueReason,
  ListingReport,
  LocalEventRow,
  NewsFeedRow,
  PendingSubmission,
  PromotionRow,
  ReviewQueueStatus,
  SpotinRoute,
  SubmitDiscoveryInput,
  SyncHealthLog,
  ThemeMode,
  UpdateWatchlistInput,
  VerificationStatus,
  WatchPartyPrefill,
} from "./types/spotin";

const ROUTE_PATHS: Record<SpotinRoute, string> = {
  home: "/",
  entertainment: "/entertainment",
  explore: "/explore",
  calendar: "/calendar",
  sports: "/sports",
  communities: "/communities",
  watchlist: "/watchlist",
  "my-events": "/my-events",
  profile: "/profile",
  review: "/review",
  faq: "/faq",
  feedback: "/feedback",
  legal: "/legal",
};

function parseInitialRoute(): SpotinRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith("/entertainment")) return "entertainment";
  if (path.startsWith("/explore") || path.startsWith("/nearby")) return "explore";
  if (path.startsWith("/calendar")) return "calendar";
  if (path.startsWith("/sports")) return "sports";
  if (path.startsWith("/communities")) return "communities";
  if (path.startsWith("/watchlist")) return "watchlist";
  if (path.startsWith("/my-events")) return "my-events";
  if (path.startsWith("/profile")) return "profile";
  if (path.startsWith("/review")) return "review";
  if (path.startsWith("/faq") || path.startsWith("/help")) return "faq";
  if (path.startsWith("/feedback") || path.startsWith("/submit-review")) return "feedback";
  if (path.startsWith("/legal") || path.startsWith("/privacy") || path.startsWith("/terms")) {
    return "legal";
  }
  if (typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search);
    if (q.get("view") === "legal") return "legal";
    if (q.get("view") === "faq") return "faq";
    if (q.get("view") === "feedback") return "feedback";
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

function mergeEventsWithLocalSports(
  incoming: LocalEventRow[],
  liveInternet: LocalEventRow[] = []
): LocalEventRow[] {
  const overrides = getEventStatusOverrides();
  const managed = getManagedEvents();
  const realIncoming = incoming.filter(isRealEventRow);
  const hasRealEvents = managed.length > 0 || realIncoming.length > 0 || liveInternet.length > 0;
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const merged: LocalEventRow[] = [];
  const sources = hasRealEvents
    ? [...managed, ...realIncoming, ...liveInternet]
    : [...managed, ...incoming, ...INDIA_FEATURED_EVENTS, ...LOCAL_SPORTS_EVENTS];

  for (const row of sources) {
    const key = normalizeEventKey(row.title, row.city);
    if (seenIds.has(row.$id) || (key !== "::" && seenKeys.has(key))) continue;
    seenIds.add(row.$id);
    if (key !== "::") seenKeys.add(key);
    const override = overrides[row.$id];
    const resolved = override
      ? {
          ...row,
          verification_status: override.status,
          previous_start_date:
            override.previousStartDate ?? row.previous_start_date,
          last_checked_at: override.updatedAt,
        }
      : row;
    if (!isActiveUpcomingEvent(resolved)) continue;
    merged.push(resolved);
  }
  return merged;
}

export function App() {
  const { user, continueAsGuest, signIn, signUp, signOut } = useAuth();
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
  const [watchPartyPrefill, setWatchPartyPrefill] =
    useState<WatchPartyPrefill | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<DetailModalItem | null>(null);
  const [smartRemindersEnabled, setSmartRemindersState] = useState<boolean>(() =>
    getSmartRemindersEnabled()
  );
  const [submissions, setSubmissions] = useState<PendingSubmission[]>(() =>
    getPendingSubmissions()
  );
  const [listingReports, setListingReports] = useState<ListingReport[]>(() =>
    getListingReports()
  );
  const [syncHealth] = useState<SyncHealthLog>(() => getSyncHealthSnapshot());
  const [userInterests, setUserInterestsState] = useState<string[]>(() =>
    getUserInterests()
  );
  const [followAnimeHub, setFollowAnimeHubState] = useState<boolean>(() =>
    isFollowingAnimeHub()
  );
  const [interestModalOpen, setInterestModalOpen] = useState<boolean>(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState<boolean>(false);
  const [activeLocation, setActiveLocation] = useState<ActiveLocation | null>(() =>
    loadActiveLocation()
  );
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);

  const [entertainment, setEntertainment] = useState<EntertainmentItemRow[]>([]);
  const [events, setEvents] = useState<LocalEventRow[]>(() =>
    mergeEventsWithLocalSports([])
  );
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [newsFeed, setNewsFeed] = useState<NewsFeedRow[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [refreshingCatalog, setRefreshingCatalog] = useState(false);
  const lastCatalogFetchRef = useRef<number>(0);
  const rawAppwriteEventsRef = useRef<LocalEventRow[]>([]);
  const liveInternetEventsRef = useRef<LocalEventRow[]>([]);
  const [fallbackFlags, setFallbackFlags] = useState<CatalogFallbackFlags>({
    entertainment: false,
    events: false,
    promotions: false,
    newsFeed: false,
  });
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (selectedDetail) {
      applyItemSeo(selectedDetail);
    } else {
      applyDefaultSeo();
    }
  }, [selectedDetail]);

  useEffect(() => {
    if (!hasCompletedInterestOnboarding() && userInterests.length === 0) {
      const timer = window.setTimeout(() => {
        setInterestModalOpen(true);
      }, 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [userInterests.length]);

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
        theme === "dark" ? "#000000" : "#F6F4FB"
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

  const handleSelectActiveLocation = useCallback((loc: ActiveLocation) => {
    setActiveLocation(loc);
    saveActiveLocation(loc);
  }, []);

  const handleClearActiveLocation = useCallback(() => {
    setActiveLocation(null);
    clearActiveLocation();
    clearSessionLocation();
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
    setWatchPartyPrefill(null);
    setSubmitDefaultCategory(category);
    setSubmitModalOpen(true);
  }, []);

  const handlePlanWatchParty = useCallback(
    (prefill: WatchPartyPrefill) => {
      setWatchPartyPrefill({
        ...prefill,
        city: prefill.city || activeLocation?.city || "Visakhapatnam",
      });
      setSubmitDefaultCategory(prefill.category);
      setSubmitModalOpen(true);
    },
    [activeLocation?.city]
  );

  const navigate = useCallback((route: SpotinRoute) => {
    setActiveRoute(route);
    const targetPath = ROUTE_PATHS[route];
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState(null, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const [feedbackInitialCategory, setFeedbackInitialCategory] =
    useState<FeedbackCategory>("General Feedback");

  const openFeedback = useCallback((category: FeedbackCategory = "General Feedback") => {
    setFeedbackInitialCategory(category);
    navigate("feedback");
  }, [navigate]);

  const openLegalSection = useCallback((section: LegalSectionId) => {
    setActiveRoute("legal");
    try {
      window.history.pushState(null, "", `/legal#${section}`);
    } catch {
      // Ignore history restriction in embedded frames
    }
    window.setTimeout(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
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

  const loadCatalog = useCallback(
    async (searchQuery?: string, options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (silent) {
        setRefreshingCatalog(true);
      } else {
        setLoadingCatalog(true);
      }
      try {
        const bundle = await SpotinDataAdapter.fetchCatalog(searchQuery);
        rawAppwriteEventsRef.current = bundle.events;
        setEntertainment(bundle.entertainment);
        setEvents(mergeEventsWithLocalSports(bundle.events, liveInternetEventsRef.current));
        setPromotions(bundle.promotions);
        setNewsFeed(bundle.newsFeed);
        setFallbackFlags({
          ...bundle.fallbackFlags,
          events:
            bundle.fallbackFlags.events && liveInternetEventsRef.current.length === 0,
        });
        setCatalogNotice(bundle.notice ?? null);
        lastCatalogFetchRef.current = Date.now();

        // Fetch real upcoming internet events in background so Nearby stays genuinely live.
        void fetchLiveInternetEvents({
          city: activeLocation?.city ?? null,
          lat: activeLocation?.lat ?? null,
          lng: activeLocation?.lng ?? null,
          force: silent,
        }).then((realLive) => {
          if (realLive.length === 0) return;
          liveInternetEventsRef.current = realLive;
          setEvents(mergeEventsWithLocalSports(rawAppwriteEventsRef.current, realLive));
          setFallbackFlags((prev) => ({ ...prev, events: false }));
        });
      } finally {
        if (silent) {
          setRefreshingCatalog(false);
        } else {
          setLoadingCatalog(false);
        }
      }
    },
    [activeLocation?.city, activeLocation?.lat, activeLocation?.lng]
  );

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Also fetch fresh location-specific real events whenever the user picks a new city.
  useEffect(() => {
    if (!activeLocation?.city) return;
    let cancelled = false;
    void fetchLiveInternetEvents({
      city: activeLocation.city,
      lat: activeLocation.lat ?? null,
      lng: activeLocation.lng ?? null,
    }).then((realLive) => {
      if (cancelled || realLive.length === 0) return;
      const mergedLive = [...realLive, ...liveInternetEventsRef.current];
      liveInternetEventsRef.current = mergedLive;
      setEvents(mergeEventsWithLocalSports(rawAppwriteEventsRef.current, mergedLive));
      setFallbackFlags((prev) => ({ ...prev, events: false }));
    });
    return () => {
      cancelled = true;
    };
  }, [activeLocation?.city, activeLocation?.lat, activeLocation?.lng]);

  // Quietly refresh latest synced snapshot on tab/window focus if stale (> 5 min cooldown).
  useEffect(() => {
    const COOLDOWN_MS = 5 * 60 * 1000;
    const maybeRefresh = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastCatalogFetchRef.current < COOLDOWN_MS) return;
      void loadCatalog(undefined, { silent: true });
    };
    document.addEventListener("visibilitychange", maybeRefresh);
    window.addEventListener("focus", maybeRefresh);
    return () => {
      document.removeEventListener("visibilitychange", maybeRefresh);
      window.removeEventListener("focus", maybeRefresh);
    };
  }, [loadCatalog]);

  // Deep-link support for /?invite=<code> private gatherings and /?item=<id> public share links
  useEffect(() => {
    if (deepLinkHandled) return;
    const params = new URLSearchParams(window.location.search);
    const authParam = (params.get("auth") || "").toLowerCase();
    const currentPath = window.location.pathname.toLowerCase();
    if (
      authParam === "signin" ||
      authParam === "login" ||
      authParam === "signup" ||
      currentPath === "/login" ||
      currentPath === "/signin" ||
      currentPath === "/auth" ||
      currentPath === "/signup"
    ) {
      setAuthModalOpen(true);
      try {
        window.history.replaceState(null, "", "/");
      } catch {
        // Ignore history restrictions
      }
      setDeepLinkHandled(true);
      return;
    }

    const inviteCode = params.get("invite");
    if (inviteCode) {
      const privateEvent = getPrivateEventByInviteCode(inviteCode);
      if (privateEvent) {
        setSelectedDetail({ kind: "event", data: privateEvent });
        showToast(`Opened private invite: ${privateEvent.title}`);
      } else {
        showToast("Invite not found or revoked. Check the code with your host.");
      }
      setDeepLinkHandled(true);
      return;
    }

    if (loadingCatalog) return;
    const pathMatch = /^\/event\/([^/?#]+)/i.exec(window.location.pathname);
    const pathEventId = pathMatch?.[1] ? decodeURIComponent(pathMatch[1]) : null;
    const sharedId = params.get("item") || pathEventId;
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
        join_mode: input.joinMode === "approval" ? "approval" : "direct",
        invite_code: generateInviteCode(),
        max_guests: input.maxGuests ?? null,
        what_to_bring: input.whatToBring?.trim() || null,
        base_going_count: 1,
      };

      const savedPrivate = savePrivateEvent(privateRow);
      setStoredJoinMode(savedPrivate.$id, input.joinMode === "approval" ? "approval" : "direct");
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
            join_mode: input.joinMode === "approval" ? "approval" : "direct",
            state: input.state?.trim() || null,
            max_guests: input.maxGuests ?? null,
            what_to_bring: input.whatToBring?.trim() || null,
            mode: input.mode ?? "offline",
            anime_tags: input.anime_tags,
            review_status: "approved",
            created_by: user?.$id ?? null,
            base_going_count: 1,
          } as LocalEventRow)
        : (result.row as PromotionRow);

    if (result.kind === "event") {
      setEvents((prev) => [enrichedRow as LocalEventRow, ...prev]);
    } else {
      setPromotions((prev) => [enrichedRow as PromotionRow, ...prev]);
    }

    showToast(
      result.savedTo === "appwrite"
        ? "Event published live! Visible to everyone on Web & Android."
        : "Saved locally (sign in to publish live to everyone)."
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
      status === "community_confirmed" || status === "source_verified"
        ? savedTo === "appwrite"
          ? "Confirmed active and saved."
          : "Marked verified for this session."
        : savedTo === "appwrite"
          ? "Updated status and saved."
          : "Status updated for this session."
    );
  };

  const handleSaveInterests = (ids: string[]) => {
    const saved = setUserInterests(ids);
    setUserInterestsState(saved);
    setInterestOnboardingDone(true);
    setInterestModalOpen(false);
    showToast(
      saved.length > 0
        ? `Feed personalized with ${saved.length} topic${saved.length === 1 ? "" : "s"}.`
        : "Preferences saved."
    );
  };

  const handleSkipInterests = () => {
    setInterestOnboardingDone(true);
    setInterestModalOpen(false);
  };

  const handleToggleFollowAnimeHub = () => {
    const next = setFollowAnimeHub(!followAnimeHub);
    setFollowAnimeHubState(next);
    showToast(
      next
        ? "Following Anime & Manga Hub — matching events boosted on Home."
        : "Unfollowed Anime & Manga Hub."
    );
  };

  const handleSubmitReport = (input: {
    targetId: string;
    targetTitle: string;
    targetKind: "event" | "promotion" | "entertainment";
    reason: ListingIssueReason;
    details?: string;
  }) => {
    submitListingReport(input);
    setListingReports(getListingReports());
  };

  const handleResolveReport = (reportId: string) => {
    const next = resolveListingReport(reportId, "resolved");
    setListingReports(next);
    showToast("Report marked as resolved.");
  };

  const handleUpdateEventStatus = (
    eventId: string,
    status: VerificationStatus,
    previousStartDate?: string
  ) => {
    setEventStatusOverride(eventId, status, previousStartDate);
    const nowIso = new Date().toISOString();
    setEvents((prev) =>
      prev.map((row) =>
        row.$id === eventId
          ? {
              ...row,
              verification_status: status,
              previous_start_date: previousStartDate ?? row.previous_start_date,
              last_checked_at: nowIso,
            }
          : row
      )
    );
    showToast(`Event status updated to ${status.replace(/_/g, " ")}.`);
  };

  const tabAccentKey =
    activeRoute === "home"
      ? "home"
      : activeRoute === "entertainment"
        ? "watch"
        : activeRoute === "sports"
          ? "sports"
          : activeRoute === "explore"
            ? "nearby"
            : "profile";

  return (
    <div
      data-spotin-tab={tabAccentKey}
      className="relative min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0"
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden dark:block">
        <div className="spotin-tab-orb-a absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full transition-opacity duration-500 sm:h-[620px] sm:w-[620px]" />
        <div className="spotin-tab-orb-b absolute top-[26%] -right-28 h-[420px] w-[420px] rounded-full transition-opacity duration-500 sm:h-[560px] sm:w-[560px]" />
      </div>
      <div className="relative z-10 flex min-h-[100dvh] flex-col">
      <SplashIntro />
      <TopNav
        activeRoute={activeRoute}
        onNavigate={navigate}
        user={user}
        watchlistCount={watchlistState.items.length}
        theme={theme}
        smartRemindersEnabled={smartRemindersEnabled}
        onToggleTheme={toggleTheme}
        onToggleSmartReminders={handleToggleSmartReminders}
        onOpenInstall={() => setInstallModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSearch={() => setSearchModalOpen(true)}
        onOpenSubmitEvent={() => openSubmitModal("Events")}
        onOpenInterestPicker={() => setInterestModalOpen(true)}
        userInterestsCount={userInterests.length}
        onOpenLegalSection={openLegalSection}
        onOpenFaq={() => navigate("faq")}
        onOpenFeedback={() => openFeedback("General Feedback")}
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
            refreshing={refreshingCatalog}
            onRefresh={() => void loadCatalog(undefined, { silent: true })}
            fallbackFlags={fallbackFlags}
            userInterests={userInterests}
            followAnimeHub={followAnimeHub}
            activeLocation={activeLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            onOpenInterestPicker={() => setInterestModalOpen(true)}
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
            events={events}
            watchlist={watchlistState.items}
            loading={loadingCatalog}
            isFallback={fallbackFlags.entertainment}
            followAnimeHub={followAnimeHub}
            onToggleFollowAnimeHub={handleToggleFollowAnimeHub}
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
            activeLocation={activeLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            onClearActiveLocation={handleClearActiveLocation}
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
            entertainment={[
              ...entertainment,
              ...getCachedLiveEntertainmentItems().filter(
                (live) => !entertainment.some((e) => e.$id === live.$id)
              ),
            ]}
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

        {activeRoute === "my-events" && (
          <MyEventsPage
            user={user}
            events={events}
            onEventsChange={setEvents}
            onOpenDetail={(row) => setSelectedDetail({ kind: "event", data: row })}
            onOpenSubmitEvent={() => openSubmitModal("Events")}
            onOpenAuth={() => setAuthModalOpen(true)}
            onNotify={showToast}
          />
        )}

        {activeRoute === "profile" && (
          <ProfilePage
            user={user}
            watchlistCount={watchlistState.items.length}
            userInterests={userInterests}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSignOut={handleSignOut}
            onOpenInstall={() => setInstallModalOpen(true)}
            onOpenInterestPicker={() => setInterestModalOpen(true)}
            onOpenLegal={() => navigate("legal")}
            onContinueAsGuest={() => {
              continueAsGuest();
              showToast("Continuing as Guest — saved locally on this device.");
            }}
          />
        )}

        {activeRoute === "review" && (
          <ReviewQueuePage
            events={events}
            promotions={promotions}
            entertainmentCount={entertainment.length}
            submissions={submissions}
            reports={listingReports}
            syncHealth={syncHealth}
            onModerate={handleModerateSubmission}
            onResolveReport={handleResolveReport}
            onUpdateEventStatus={handleUpdateEventStatus}
            onOpenSubmitEvent={() => openSubmitModal("Events")}
            onBack={() => navigate("home")}
          />
        )}

        {activeRoute === "faq" && (
          <FaqPage
            onBack={() => navigate("home")}
            onOpenFeedback={(category) => openFeedback(category ?? "General Feedback")}
            onOpenSubmitEvent={() => openSubmitModal("Events")}
          />
        )}

        {activeRoute === "feedback" && (
          <FeedbackPage
            defaultCity={activeLocation?.city ?? ""}
            initialCategory={feedbackInitialCategory}
            onBack={() => navigate("home")}
            onOpenFaq={() => navigate("faq")}
            onNotify={showToast}
          />
        )}

        {activeRoute === "legal" && (
          <LegalPage
            onBack={() => navigate("home")}
            onOpenCommunities={() => navigate("communities")}
          />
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
        currentUser={user}
        currentUserId={user?.$id ?? "guest"}
        currentUserName={user?.name || user?.email?.split("@")[0] || "Guest"}
        onClose={() => setSelectedDetail(null)}
        onOpenAuth={() => setAuthModalOpen(true)}
        isSaved={
          selectedDetail?.kind === "entertainment"
            ? watchlistState.isSaved(selectedDetail.data.$id)
            : false
        }
        onAddToWatchlist={handleAddToWatchlist}
        onPlanWatchParty={handlePlanWatchParty}
        onUpdateVerification={(kind, rowId, status) =>
          void handleUpdateVerification(kind, rowId, status)
        }
        onSubmitReport={handleSubmitReport}
        onNotify={showToast}
      />

      <InterestPickerModal
        open={interestModalOpen}
        initialInterests={userInterests}
        onSave={handleSaveInterests}
        onSkip={handleSkipInterests}
      />

      <LocationPickerModal
        open={locationPickerOpen}
        activeLocation={activeLocation}
        onClose={() => setLocationPickerOpen(false)}
        onSelectLocation={(loc) => {
          handleSelectActiveLocation(loc);
          showToast(
            loc.isDetected
              ? `Location detected: ${loc.label}`
              : `Location set to ${loc.label}`
          );
        }}
        onClearLocation={() => {
          handleClearActiveLocation();
          showToast("Location reset to India.");
        }}
      />

      <SubmitDiscoveryModal
        open={submitModalOpen}
        defaultCity={activeLocation?.city ?? "Visakhapatnam"}
        defaultCategory={submitDefaultCategory}
        prefill={watchPartyPrefill}
        isSignedIn={Boolean(user)}
        onClose={() => {
          setSubmitModalOpen(false);
          setWatchPartyPrefill(null);
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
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
          {/* Bottom FAQs & Review / Feedback Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[var(--text)]">
                Questions, reviews, or local event apps to add?
              </p>
              <p className="text-xs text-[var(--muted)]">
                Browse FAQs or share feedback and suggest local event apps, clubs, or Instagram
                community pages.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("faq")}
                className="spotin-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden={true} />
                <span>FAQs</span>
              </button>
              <button
                type="button"
                onClick={() => openFeedback("General Feedback")}
                className="spotin-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                <MessageSquareHeart className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Submit Review &amp; Feedback</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5">
              <SpotinLogo size="sm" />
              <p className="text-xs font-medium text-[var(--muted)]">
                Discover. Rate. Gather. · © 2026 Spotin. All rights reserved.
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
                onClick={() => navigate("my-events")}
                className="transition-colors hover:text-[var(--text)]"
              >
                My Events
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
                onClick={() => navigate("faq")}
                className="transition-colors hover:text-[var(--text)]"
              >
                FAQs
              </button>
              <button
                type="button"
                onClick={() => openFeedback("General Feedback")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Review &amp; Feedback
              </button>
              <button
                type="button"
                onClick={() => openLegalSection("terms")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => openLegalSection("privacy")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalSection("sources")}
                className="transition-colors hover:text-[var(--text)]"
              >
                Sources &amp; Acknowledgements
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
              Data Sources:{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                OpenStreetMap contributors
              </a>
              ,{" "}
              <a
                href="https://openfreemap.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                OpenFreeMap
              </a>
              ,{" "}
              <a
                href="https://www.tvmaze.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                TVmaze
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
                href="https://jikan.moe/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                Jikan
              </a>
              , and{" "}
              <a
                href="https://kitsu.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
              >
                Kitsu
              </a>
              .
            </p>
            <p>
              © 2026 Spotin. All rights reserved. ·{" "}
              <button
                type="button"
                onClick={() => openLegalSection("sources")}
                className="font-medium text-[var(--text)] underline underline-offset-2 hover:text-[var(--accent)]"
              >
                Sources &amp; Acknowledgements
              </button>
            </p>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}

export default App;
