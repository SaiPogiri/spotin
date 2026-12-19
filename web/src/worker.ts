/**
 * Minimal Cloudflare Worker entry point for Spotin.
 *
 * - Routes `POST /api/chat` through Cloudflare Workers AI (`env.AI`) using
 *   `@cf/meta/llama-3.1-8b-instruct` grounded in the request context.
 * - If `env.AI` is unavailable or returns an error/limit, returns a clean
 *   `{ answer: "", fallback: true }` JSON response so Ask Spotin seamlessly
 *   switches to its built-in local keyword matcher.
 * - Passes all other requests directly to static assets via `env.ASSETS.fetch`.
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

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function handleChat(request: Request, env: SpotinWorkerEnv): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed", fallback: true }, 405);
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
    if (url.pathname === "/api/chat") {
      return handleChat(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
