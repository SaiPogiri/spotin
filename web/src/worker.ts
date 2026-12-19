/**
 * Production Cloudflare Worker entry point for Spotin.
 *
 * - Adds security headers (CSP, nosniff, DENY framing, Referrer-Policy, Permissions-Policy)
 *   to every response served by the Worker.
 * - Routes `POST /api/chat` through Cloudflare Workers AI (`env.AI`) using
 *   `@cf/meta/llama-3.1-8b-instruct` with payload caps and per-IP in-memory rate limiting.
 * - Returns `{ answer: "", fallback: true }` when AI is unavailable, rate-limited,
 *   or errors so Ask Spotin seamlessly switches to its built-in local matcher.
 * - Passes all other requests to static assets via `env.ASSETS.fetch`.
 */

interface WorkersAiBinding {
  run(
    model: string,
    input: {
      messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
      max_tokens?: number;
      temperature?: number;
    }
  ): Promise<{ response?: string }>;
}

interface StaticAssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface SpotinWorkerEnv {
  AI?: WorkersAiBinding;
  ASSETS: StaticAssetsBinding;
}

interface ChatRequestPayload {
  query?: string;
  summary?: {
    moviesCount?: number;
    animeCount?: number;
    eventsCount?: number;
    offersCount?: number;
  };
  contextItems?: Array<{
    type?: string;
    title?: string;
    meta?: string;
  }>;
}

const MAX_BODY_BYTES = 8192;
const MAX_QUERY_LEN = 260;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_LIMIT_ENTRIES = 2000;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https:",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  const response = new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
  return applySecurityHeaders(response);
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  if (rateLimitStore.size > MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) {
        rateLimitStore.delete(k);
      }
    }
  }
  const existing = rateLimitStore.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }
  existing.count += 1;
  return false;
}

async function handleChat(request: Request, env: SpotinWorkerEnv): Promise<Response> {
  if (request.method === "OPTIONS") {
    return applySecurityHeaders(new Response(null, { status: 204 }));
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed", fallback: true }, 405);
  }

  const clientIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  if (isRateLimited(clientIp)) {
    return jsonResponse({ answer: "", fallback: true, error: "Too many requests" }, 429);
  }

  let body: ChatRequestPayload;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Request too large", fallback: true }, 413);
    }
    body = JSON.parse(raw) as ChatRequestPayload;
  } catch {
    return jsonResponse({ error: "Invalid request body", fallback: true }, 400);
  }

  const query = String(body.query ?? "").trim().slice(0, MAX_QUERY_LEN);
  if (!query) {
    return jsonResponse({ answer: "", fallback: true }, 400);
  }

  if (!env.AI) {
    return jsonResponse({ answer: "", fallback: true }, 200);
  }

  const contextLines = Array.isArray(body.contextItems)
    ? body.contextItems
        .slice(0, 12)
        .map((item) => {
          const itemType = String(item?.type ?? "item").slice(0, 24);
          const itemTitle = String(item?.title ?? "").trim().slice(0, 100);
          if (!itemTitle) return "";
          const itemMeta = item?.meta ? ` (${String(item.meta).slice(0, 80)})` : "";
          return `- [${itemType}] ${itemTitle}${itemMeta}`;
        })
        .filter(Boolean)
        .join("\n")
    : "";

  const counts = body.summary ?? {};
  const systemPrompt = [
    "You are Ask Spotin, a concise, friendly guide for Spotin (Discover. Rate. Gather.), an India-first movies, anime, series, live sports, and local events discovery platform.",
    "Answer ONLY using the provided Spotin catalog context. Never invent dates, venues, prices, tickets, or stream links.",
    "Keep replies to 2-3 short, helpful sentences with plain user-friendly language.",
    `Catalog snapshot: ${counts.moviesCount ?? 0} movies, ${counts.animeCount ?? 0} anime, ${counts.eventsCount ?? 0} local events, ${counts.offersCount ?? 0} offers.`,
    contextLines ? `Relevant items:\n${contextLines}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query },
      ],
      max_tokens: 180,
      temperature: 0.3,
    });
    const answer = String(result?.response ?? "").trim();
    if (!answer) {
      return jsonResponse({ answer: "", fallback: true }, 200);
    }
    return jsonResponse({ answer, fallback: false }, 200);
  } catch {
    return jsonResponse({ answer: "", fallback: true }, 200);
  }
}

export default {
  async fetch(request: Request, env: SpotinWorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (url.pathname === "/api/chat") {
        return handleChat(request, env);
      }
      return jsonResponse({ error: "Not found" }, 404);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (
      assetResponse.status === 404 &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const indexUrl = new URL("/index.html", url.origin);
      const indexRequest = new Request(indexUrl.toString(), {
        method: request.method,
        headers: request.headers,
      });
      const indexResponse = await env.ASSETS.fetch(indexRequest);
      if (indexResponse.ok) {
        const headers = new Headers(indexResponse.headers);
        if (!headers.has("Content-Type")) {
          headers.set("Content-Type", "text/html; charset=utf-8");
        }
        return applySecurityHeaders(
          new Response(indexResponse.body, {
            status: 200,
            headers,
          })
        );
      }
    }

    return applySecurityHeaders(assetResponse);
  },
};
