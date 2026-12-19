const SHELL_CACHE = "spotin-shell-v3";
const RUNTIME_CACHE = "spotin-runtime-v3";

const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/spotin-logo.svg",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/pwa-maskable-512x512.png",
  "/apple-touch-icon.png",
];

const PUBLIC_API_HOSTS = new Set([
  "site.api.espn.com",
  "site.web.api.espn.com",
]);

const FONT_HOSTS = new Set([
  "fonts.googleapis.com",
  "fonts.gstatic.com",
]);

function isDevOrViteRequest(url) {
  const path = url.pathname;
  return (
    path.startsWith("/node_modules/") ||
    path.startsWith("/@vite/") ||
    path.startsWith("/@react-refresh") ||
    path.startsWith("/@fs/") ||
    path.startsWith("/@id/") ||
    path.startsWith("/src/") ||
    url.searchParams.has("v") ||
    url.searchParams.has("t") ||
    url.searchParams.has("import")
  );
}

function isPrivateOrAuthRequest(url) {
  const path = url.pathname.toLowerCase();
  return (
    path.includes("/account") ||
    path.includes("/sessions") ||
    path.includes("/watchlists") ||
    path.includes("/favorites") ||
    path.includes("/favourites")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((assetUrl) => cache.add(assetUrl))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function networkFirstWithCache(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type !== "opaque") {
      void cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const shellCache = await caches.open(SHELL_CACHE);
      const fallback = await shellCache.match(fallbackUrl);
      if (fallback) return fallback;
    }
    throw new Error("Offline and no cached response available.");
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type !== "opaque") {
        void cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => cached);
  return cached || fetchPromise;
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    void cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  if (
    isDevOrViteRequest(url) ||
    isPrivateOrAuthRequest(url) ||
    url.pathname.endsWith(".pmtiles") ||
    request.headers.has("range")
  ) {
    return;
  }

  // SPA navigation requests: network-first with cached app shell fallback
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(
      networkFirstWithCache(request, SHELL_CACHE, "/index.html")
    );
    return;
  }

  // Google Fonts: cache-first
  if (FONT_HOSTS.has(url.hostname)) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
    return;
  }

  // Public sports scoreboards: network-first with offline fallback
  if (PUBLIC_API_HOSTS.has(url.hostname)) {
    event.respondWith(networkFirstWithCache(request, RUNTIME_CACHE, null));
    return;
  }

  // Same-origin static assets (JS, CSS, icons, local images): stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
  }
});
