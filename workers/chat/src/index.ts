/**
 * Standalone free-tier Cloudflare Worker AI proxy for Ask Spotin.
 * Uses Cloudflare Workers AI binding (`env.AI`) with `@cf/meta/llama-3.1-8b-instruct`
 * (free tier daily Neuron allowance, zero external API keys required).
 *
 * Deploy independently from `workers/chat/` and set `VITE_AI_ASSISTANT_ENDPOINT`
 * in Web build variables if you want AI-phrased replies layered over Spotin's live catalog.
 */

export interface Env {
  AI: {
    run(
      model: string,
      input: {
        messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
        max_tokens?: number;
        temperature?: number;
      }
    ): Promise<{ response?: string }>;
  };
  ALLOWED_ORIGIN?: string;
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
    type: string;
    title: string;
    meta?: string;
  }>;
}

const MAX_QUERY_LEN = 260;

function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://spotin.spotinmyapps.workers.dev";
    const reqOrigin = request.headers.get("Origin") || "";
    const effectiveOrigin =
      reqOrigin === allowedOrigin || reqOrigin.startsWith("http://localhost:")
        ? reqOrigin
        : allowedOrigin;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(effectiveOrigin) });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
      });
    }

    let body: ChatRequestPayload;
    try {
      const raw = await request.text();
      if (raw.length > 8192) {
        return new Response(JSON.stringify({ error: "Request too large" }), {
          status: 413,
          headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
        });
      }
      body = JSON.parse(raw) as ChatRequestPayload;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
      });
    }

    const query = String(body.query ?? "").trim().slice(0, MAX_QUERY_LEN);
    if (!query) {
      return new Response(JSON.stringify({ error: "Empty query" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
      });
    }

    const contextLines = Array.isArray(body.contextItems)
      ? body.contextItems
          .slice(0, 12)
          .map(
            (item) =>
              `- [${String(item.type).slice(0, 20)}] ${String(item.title).slice(0, 100)}${
                item.meta ? ` (${String(item.meta).slice(0, 80)})` : ""
              }`
          )
          .join("\n")
      : "";

    const counts = body.summary ?? {};
    const systemPrompt = [
      "You are Ask Spotin, a concise, friendly assistant for Spotin (Discover. Rate. Gather.), an India-first movies, anime, series, live sports, and local events discovery platform.",
      "Answer ONLY using the provided Spotin catalog context. Never invent dates, venues, tickets, or stream links.",
      "Never mention internal systems, APIs, databases, or technical jargon. Keep replies to 2-3 short, helpful sentences.",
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
      return new Response(JSON.stringify({ answer }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
      });
    } catch {
      return new Response(JSON.stringify({ answer: "" }), {
        status: 503,
        headers: { "Content-Type": "application/json", ...corsHeaders(effectiveOrigin) },
      });
    }
  },
};
