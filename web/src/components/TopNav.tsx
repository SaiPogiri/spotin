import type { AuthUser, SpotinRoute } from "../types/spotin";

interface TopNavProps {
  activeRoute: SpotinRoute;
  onNavigate: (route: SpotinRoute) => void;
  user: AuthUser | null;
  watchlistCount: number;
}

const PRIMARY_TABS: ReadonlyArray<{ id: SpotinRoute; label: string }> = [
  { id: "home", label: "Home" },
  { id: "entertainment", label: "Entertainment" },
  { id: "explore", label: "Explore Nearby" },
  { id: "calendar", label: "Calendar" },
  { id: "communities", label: "Communities" },
  { id: "watchlist", label: "Watchlist" },
];

export function TopNav({
  activeRoute,
  onNavigate,
  user,
  watchlistCount,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E2D8] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="font-display text-2xl font-semibold tracking-tight text-[#181615] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9A3412]"
        >
          Spotin
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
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
                onClick={() => onNavigate(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9A3412] ${
                  isActive
                    ? "text-[#9A3412]"
                    : "text-[#57524C] hover:text-[#181615]"
                }`}
              >
                {label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#9A3412]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            aria-current={activeRoute === "profile" ? "page" : undefined}
            className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] ${
              activeRoute === "profile"
                ? "border-[#9A3412] bg-[#9A3412] text-white"
                : "border-[#D6CEBE] bg-white text-[#181615] hover:border-[#9A3412] hover:text-[#9A3412]"
            }`}
          >
            {user ? user.name || "Profile" : "Profile · Guest"}
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex lg:hidden items-center gap-5 overflow-x-auto border-t border-[#E7E2D8] px-4 py-2.5 sm:px-6"
      >
        {PRIMARY_TABS.map((tab) => {
          const isActive = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                isActive ? "text-[#9A3412]" : "text-[#57524C] hover:text-[#181615]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
