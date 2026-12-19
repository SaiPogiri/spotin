import { AI_ENDPOINT, FEATURE_FLAGS, PROVIDER_CONFIG } from "../../config/appConfig";
import type { DetailModalItem } from "../../components/DetailModal";
import { formatLocalCurrency } from "../currency";
import { getAllComments } from "../data/SpotinDataAdapter";
import { expandTransliteratedTokens } from "../categories";
import {
  buildGoogleMapsDirectionsUrl,
  cleanDisplayText,
  formatDateTime,
  formatRating,
} from "../url";
import type {
  EntertainmentItemRow,
  LocalEventRow,
  NewsFeedRow,
  PromotionRow,
  SportsFixture,
} from "../../types/spotin";

export interface AssistantCard {
  id: string;
  badge: string;
  accent: string;
  title: string;
  subtitle: string;
  directionsUrl?: string | null;
  detailTarget?: DetailModalItem;
  actionType?: "open_submit_event" | "navigate_sports" | "navigate_explore" | "navigate_communities";
  actionLabel?: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards?: AssistantCard[];
  createdAt: string;
}

export interface AssistantQueryContext {
  entertainment: EntertainmentItemRow[];
  events: LocalEventRow[];
  promotions: PromotionRow[];
  newsFeed: NewsFeedRow[];
  sportsFixtures: SportsFixture[];
}

export interface ISpotinAssistantAdapter {
  ask(query: string, context: AssistantQueryContext): Promise<Omit<AssistantMessage, "id" | "role" | "createdAt">>;
}

const CITY_ALIASES: Record<string, string> = {
  vizag: "visakhapatnam",
  visakhapatnam: "visakhapatnam",
  hyderabad: "hyderabad",
  hyd: "hyderabad",
  bengaluru: "bengaluru",
  bangalore: "bengaluru",
  blr: "bengaluru",
  mumbai: "mumbai",
  delhi: "delhi",
};

function detectCity(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
    const regex = new RegExp(`\\b${alias}\\b`, "i");
    if (regex.test(lower)) return canonical;
  }
  return null;
}

function entertainmentToCard(item: EntertainmentItemRow): AssistantCard {
  const lowerType = item.type.toLowerCase();
  const accent =
    lowerType === "movie"
      ? "var(--accent-movies)"
      : lowerType === "anime"
        ? "var(--accent-anime)"
        : "var(--accent-series)";
  const badge =
    lowerType === "movie" ? "Movie" : lowerType === "anime" ? "Anime" : "Series";
  const genre = item.genres?.[0] ?? "Featured";
  return {
    id: `ent_${item.$id}`,
    badge,
    accent,
    title: item.title,
    subtitle: `${formatRating(item.rating)} · ${genre}`,
    detailTarget: { kind: "entertainment", data: item },
  };
}

function eventToCard(evt: LocalEventRow): AssistantCard {
  const isSports = evt.category.toLowerCase().includes("sport");
  const feeLabel =
    typeof evt.entry_fee === "number"
      ? evt.entry_fee === 0
        ? "Free"
        : formatLocalCurrency(evt.entry_fee, evt.city)
      : formatDateTime(evt.start_date);
  return {
    id: `evt_${evt.$id}`,
    badge: isSports ? "Sports Event" : evt.category,
    accent: isSports ? "var(--accent-live)" : "var(--accent-events)",
    title: evt.title,
    subtitle: `${evt.venue}, ${evt.city} · ${feeLabel}`,
    directionsUrl: buildGoogleMapsDirectionsUrl(
      evt.address ? `${evt.venue}, ${evt.address}, ${evt.city}` : `${evt.venue}, ${evt.city}`,
      evt.lat,
      evt.lng
    ),
    detailTarget: { kind: "event", data: evt },
  };
}

function promoToCard(promo: PromotionRow): AssistantCard {
  const minLabel =
    promo.min_bill === 0
      ? "Free Perk"
      : `Min ${formatLocalCurrency(promo.min_bill, promo.city)}`;
  return {
    id: `promo_${promo.$id}`,
    badge: "Local Offer",
    accent: "var(--accent-events)",
    title: promo.title,
    subtitle: `${promo.brand}, ${promo.city} · ${minLabel}`,
    directionsUrl: buildGoogleMapsDirectionsUrl(
      promo.address ? `${promo.brand}, ${promo.address}, ${promo.city}` : `${promo.brand}, ${promo.city}`,
      promo.lat,
      promo.lng
    ),
    detailTarget: { kind: "promotion", data: promo },
  };
}

function sportToCard(fixture: SportsFixture): AssistantCard {
  return {
    id: `sport_${fixture.id}`,
    badge: fixture.status === "live" ? "Live Match" : fixture.sport,
    accent: "var(--accent-live)",
    title: `${fixture.homeTeam} vs ${fixture.awayTeam}`,
    subtitle: fixture.scoreLabel || formatDateTime(fixture.startTimeIso),
    detailTarget: { kind: "sport", data: fixture },
  };
}

class LocalSpotinAssistantAdapter implements ISpotinAssistantAdapter {
  async ask(
    rawQuery: string,
    context: AssistantQueryContext
  ): Promise<Omit<AssistantMessage, "id" | "role" | "createdAt">> {
    const query = rawQuery.trim();
    const lower = query.toLowerCase();
    const cityFilter = detectCity(lower);
    const todayDate = new Date().toISOString().slice(0, 10);

    const filterByCity = <T extends { city: string }>(list: T[]): T[] => {
      if (!cityFilter) return list;
      return list.filter((row) => row.city.toLowerCase().includes(cityFilter));
    };

    // 0. Greeting trigger
    if (/^(hi|hello|hey|start|menu|help|namaste)\b[!.\s]*$/i.test(query)) {
      return {
        text: "Hi! How can I help you today? Pick an option below or type any keyword (like a movie, anime, city, 'free', or 'event').",
        cards: [
          {
            id: "greet_movies",
            badge: "🎬 Top Movies",
            accent: "var(--accent-movies)",
            title: "Explore Movies Spotlight",
            subtitle: "Top rated releases & clean reviews",
            actionType: "navigate_explore",
            actionLabel: "Browse Now",
          },
          {
            id: "greet_host",
            badge: "➕ Host an Event",
            accent: "var(--accent-community)",
            title: "Organize a Public or Private Event",
            subtitle: "Free invite codes for groups, societies & clubs",
            actionType: "open_submit_event",
            actionLabel: "Open Host Form",
          },
        ],
      };
    }

    // 1. How to host an event / private invite-only guide
    if (/\b(host|create|submit|organize|organise|list my event|private event|invite)\b/i.test(lower)) {
      return {
        text: "You can host any public or private invite-only gathering for free — from terrace movie nights and society potlucks to game nights and meetups. Choose Public to list after quick review, or Private to share an invite code link only with your group.",
        cards: [
          {
            id: "action_host_event",
            badge: "Quick Action",
            accent: "var(--accent-community)",
            title: "Host a Public or Private Event",
            subtitle: "Set category, organizer type, guest cap, and optional What to Bring note",
            actionType: "open_submit_event",
            actionLabel: "Open Event Form",
          },
          {
            id: "action_explore_nearby",
            badge: "Discover",
            accent: "var(--accent-events)",
            title: "Browse Nearby Events & Invite Codes",
            subtitle: "Explore local listings or join a private gathering via code",
            actionType: "navigate_explore",
            actionLabel: "Explore Nearby",
          },
        ],
      };
    }

    // 2. What's happening today / live / tonight
    if (/\b(today|tonight|happening|live now|what'?s on|schedule)\b/i.test(lower) && !/\bfree\b/i.test(lower)) {
      const liveMatches = context.sportsFixtures
        .filter((f) => f.status === "live" || f.status === "scheduled")
        .slice(0, 2)
        .map(sportToCard);
      const airingToday = context.entertainment
        .filter((e) => e.release_date?.slice(0, 10) === todayDate)
        .slice(0, 2)
        .map(entertainmentToCard);
      const localToday = filterByCity(context.events)
        .slice(0, 2)
        .map(eventToCard);
      const cards = [...liveMatches, ...airingToday, ...localToday].slice(0, 5);

      return {
        text:
          cards.length > 0
            ? `Here is what is live and happening right now${cityFilter ? ` around ${cityFilter[0]?.toUpperCase()}${cityFilter.slice(1)}` : ""}:`
            : "No live listings matched right now, so here are upcoming picks you can explore.",
        cards:
          cards.length > 0
            ? cards
            : context.events.slice(0, 3).map(eventToCard),
      };
    }

    // 3. Free events / perks near me
    if (/\b(free|zero|no fee|perk|offer|deal|discount)\b/i.test(lower)) {
      const freeEvents = filterByCity(
        context.events.filter((e) => e.entry_fee === 0 || typeof e.entry_fee !== "number")
      ).slice(0, 3);
      const freePromos = filterByCity(
        context.promotions.filter((p) => p.min_bill === 0 || /\bfree|off|bogo\b/i.test(p.title))
      ).slice(0, 2);
      const cards = [
        ...freeEvents.map(eventToCard),
        ...freePromos.map(promoToCard),
      ].slice(0, 5);

      return {
        text:
          cards.length > 0
            ? `I found ${cards.length} free events and local perks${cityFilter ? ` in ${cityFilter[0]?.toUpperCase()}${cityFilter.slice(1)}` : " nearby"}:`
            : "I didn't find free events for that city yet. Here are active local picks:",
        cards:
          cards.length > 0
            ? cards
            : context.events.slice(0, 3).map(eventToCard),
      };
    }

    // 4. Top rated movies
    if (/\b(movie|movies|film|films|cinema)\b/i.test(lower)) {
      const movies = context.entertainment
        .filter((e) => e.type.toLowerCase() === "movie")
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, 4);
      const source = movies.length > 0 ? movies : context.entertainment.slice(0, 4);
      return {
        text: `Here are the top movie picks currently on Spotin:`,
        cards: source.map(entertainmentToCard),
      };
    }

    // 5. Airing / top anime
    if (/\b(anime|manga|otaku|crunchyroll|anilist)\b/i.test(lower)) {
      const anime = context.entertainment
        .filter((e) => e.type.toLowerCase() === "anime")
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, 4);
      return {
        text:
          anime.length > 0
            ? `Here are the latest airing and top-rated anime picks:`
            : "I couldn't spot anime titles right now — here are trending picks instead:",
        cards: (anime.length > 0 ? anime : context.entertainment.slice(0, 4)).map(
          entertainmentToCard
        ),
      };
    }

    // 6. TV series / binge
    if (/\b(series|tv|show|shows|binge|episode)\b/i.test(lower)) {
      const series = context.entertainment
        .filter((e) => e.type.toLowerCase() === "series")
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, 4);
      return {
        text: `Here are popular TV series airing and trending right now:`,
        cards: (series.length > 0 ? series : context.entertainment.slice(0, 4)).map(
          entertainmentToCard
        ),
      };
    }

    // 7. Sports / matches
    if (/\b(sport|sports|cricket|football|soccer|f1|formula|esports|match|tournament|run|5k)\b/i.test(lower)) {
      const fixtures = context.sportsFixtures.slice(0, 2).map(sportToCard);
      const localSports = filterByCity(
        context.events.filter((e) => e.category.toLowerCase().includes("sport"))
      )
        .slice(0, 3)
        .map(eventToCard);
      return {
        text: `Here are live matches and nearby sports gatherings:`,
        cards: [...fixtures, ...localSports].slice(0, 5),
      };
    }

    // 8. Events / city-only query
    if (cityFilter || /\b(event|events|meetup|gathering|nearby|place|places|weekend)\b/i.test(lower)) {
      const matchedEvents = filterByCity(context.events).slice(0, 3).map(eventToCard);
      const matchedPromos = filterByCity(context.promotions).slice(0, 2).map(promoToCard);
      const cards = [...matchedEvents, ...matchedPromos].slice(0, 5);
      return {
        text: cityFilter
          ? `Here is what's coming up in ${cityFilter[0]?.toUpperCase()}${cityFilter.slice(1)}:`
          : `Here are upcoming local events and partner offers near you:`,
        cards: cards.length > 0 ? cards : context.events.slice(0, 3).map(eventToCard),
      };
    }

    // 9. Community posts
    if (/\b(community|forum|discuss|post|chat|circle|group)\b/i.test(lower)) {
      const commentCount = getAllComments().length;
      return {
        text:
          commentCount > 0
            ? `Explore topic circles and ${commentCount} active spoiler-safe discussions on Spotin:`
            : "Explore topic circles to chat about movies, anime, sports, and local hangouts.",
        cards: [
          {
            id: "action_communities",
            badge: "Communities",
            accent: "var(--accent-community)",
            title: "Open Community Circles",
            subtitle: "Join spoiler-safe threads and local recommendations",
            actionType: "navigate_communities",
            actionLabel: "View Communities",
          },
        ],
      };
    }

    // 10. General keyword search (supports transliterated/alternate Indian spellings)
    const tokens = expandTransliteratedTokens(lower);
    const matches: AssistantCard[] = [];

    for (const item of context.entertainment) {
      const hay = `${cleanDisplayText(item.title, 120)} ${item.type} ${(item.genres ?? []).join(" ")} ${cleanDisplayText(item.synopsis, 160)}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matches.push(entertainmentToCard(item));
      }
      if (matches.length >= 3) break;
    }

    for (const evt of context.events) {
      const hay = `${evt.title} ${evt.category} ${evt.city} ${evt.venue}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matches.push(eventToCard(evt));
      }
      if (matches.length >= 5) break;
    }

    for (const promo of context.promotions) {
      const hay = `${promo.title} ${promo.brand} ${promo.city} ${promo.benefit_details}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matches.push(promoToCard(promo));
      }
      if (matches.length >= 6) break;
    }

    for (const news of context.newsFeed) {
      const hay = `${news.title} ${news.source_name} ${news.category}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matches.push({
          id: `news_${news.$id}`,
          badge: news.source_name,
          accent: "var(--accent-series)",
          title: news.title,
          subtitle: news.summary?.slice(0, 80) || "Latest update",
          detailTarget: { kind: "news", data: news },
        });
      }
      if (matches.length >= 6) break;
    }

    if (matches.length > 0) {
      return {
        text: `Here is what I found for "${query}":`,
        cards: matches.slice(0, 5),
      };
    }

    return {
      text: `I couldn't find an exact match for "${query}". Try asking about today's highlights, top movies, airing anime, free events in your city, or how to host a gathering.`,
      cards: [
        ...context.entertainment.slice(0, 2).map(entertainmentToCard),
        ...context.events.slice(0, 1).map(eventToCard),
      ],
    };
  }
}

class RemoteEndpointAssistantAdapter implements ISpotinAssistantAdapter {
  private readonly endpointUrl: string;
  private readonly localEngine = new LocalSpotinAssistantAdapter();

  constructor(endpointUrl: string) {
    this.endpointUrl = endpointUrl;
  }

  async ask(
    query: string,
    context: AssistantQueryContext
  ): Promise<Omit<AssistantMessage, "id" | "role" | "createdAt">> {
    try {
      const contextItems = [
        ...context.entertainment.slice(0, 5).map((e) => ({
          type: e.type,
          title: cleanDisplayText(e.title, 100),
          meta: e.rating ? `Rating ${e.rating.toFixed(1)}` : undefined,
        })),
        ...context.events.slice(0, 5).map((ev) => ({
          type: ev.category,
          title: cleanDisplayText(ev.title, 100),
          meta: `${ev.city} · ${ev.entry_fee === 0 ? "Free" : ev.venue}`,
        })),
      ];
      const response = await fetch(this.endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          query,
          summary: {
            moviesCount: context.entertainment.filter((e) => e.type.toLowerCase() === "movie").length,
            animeCount: context.entertainment.filter((e) => e.type.toLowerCase() === "anime").length,
            eventsCount: context.events.length,
            offersCount: context.promotions.length,
          },
          contextItems,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        return this.localEngine.ask(query, context);
      }
      const data = (await response.json()) as {
        answer?: string;
        text?: string;
        fallback?: boolean;
      };
      if (data.fallback) {
        return this.localEngine.ask(query, context);
      }
      const reply = (data.answer ?? data.text ?? "").trim();
      if (!reply) {
        return this.localEngine.ask(query, context);
      }
      const localCards = (await this.localEngine.ask(query, context)).cards;
      return { text: reply, cards: localCards };
    } catch {
      return this.localEngine.ask(query, context);
    }
  }
}

export function createSpotinAssistantAdapter(): ISpotinAssistantAdapter {
  if (!FEATURE_FLAGS.ENABLE_AI_CHAT || PROVIDER_CONFIG.AI_PROVIDER === "local-only") {
    return new LocalSpotinAssistantAdapter();
  }
  if (PROVIDER_CONFIG.AI_PROVIDER === "openai-compatible") {
    return AI_ENDPOINT
      ? new RemoteEndpointAssistantAdapter(AI_ENDPOINT)
      : new LocalSpotinAssistantAdapter();
  }
  // Default: workers-ai (uses explicit VITE_AI_ENDPOINT if set, else /api/chat in production).
  if (AI_ENDPOINT) {
    return new RemoteEndpointAssistantAdapter(AI_ENDPOINT);
  }
  if (import.meta.env.PROD) {
    return new RemoteEndpointAssistantAdapter("/api/chat");
  }
  return new LocalSpotinAssistantAdapter();
}
