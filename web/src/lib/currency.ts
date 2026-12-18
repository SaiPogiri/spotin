export interface CurrencyDescriptor {
  code: string;
  locale: string;
  symbol: string;
}

const CITY_CURRENCY_MAP: ReadonlyArray<{ match: string[]; currency: CurrencyDescriptor }> = [
  {
    match: [
      "visakhapatnam",
      "vizag",
      "hyderabad",
      "bengaluru",
      "bangalore",
      "mumbai",
      "delhi",
      "new delhi",
      "chennai",
      "kolkata",
      "pune",
      "ahmedabad",
      "jaipur",
      "kochi",
      "goa",
      "india",
    ],
    currency: { code: "INR", locale: "en-IN", symbol: "₹" },
  },
  {
    match: ["london", "manchester", "edinburgh", "birmingham", "uk", "united kingdom"],
    currency: { code: "GBP", locale: "en-GB", symbol: "£" },
  },
  {
    match: [
      "berlin",
      "paris",
      "madrid",
      "barcelona",
      "rome",
      "milan",
      "amsterdam",
      "dublin",
      "vienna",
      "lisbon",
      "europe",
    ],
    currency: { code: "EUR", locale: "en-IE", symbol: "€" },
  },
  {
    match: ["tokyo", "osaka", "kyoto", "japan"],
    currency: { code: "JPY", locale: "ja-JP", symbol: "¥" },
  },
  {
    match: ["sydney", "melbourne", "brisbane", "australia"],
    currency: { code: "AUD", locale: "en-AU", symbol: "A$" },
  },
  {
    match: ["toronto", "vancouver", "montreal", "canada"],
    currency: { code: "CAD", locale: "en-CA", symbol: "C$" },
  },
  {
    match: ["singapore"],
    currency: { code: "SGD", locale: "en-SG", symbol: "S$" },
  },
  {
    match: [
      "new york",
      "los angeles",
      "san francisco",
      "chicago",
      "seattle",
      "austin",
      "miami",
      "usa",
      "united states",
    ],
    currency: { code: "USD", locale: "en-US", symbol: "$" },
  },
];

const DEFAULT_CURRENCY: CurrencyDescriptor = {
  code: "USD",
  locale: "en-US",
  symbol: "$",
};

function inferCurrencyFromBrowserLocale(): CurrencyDescriptor {
  try {
    const lang = (navigator.language || "").toLowerCase();
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").toLowerCase();
    if (lang.includes("-in") || tz.includes("kolkata") || tz.includes("calcutta")) {
      return { code: "INR", locale: "en-IN", symbol: "₹" };
    }
    if (lang.includes("-gb") || tz.includes("london")) {
      return { code: "GBP", locale: "en-GB", symbol: "£" };
    }
    if (
      lang.includes("-de") ||
      lang.includes("-fr") ||
      lang.includes("-es") ||
      lang.includes("-it") ||
      lang.includes("-nl") ||
      tz.startsWith("europe/")
    ) {
      return { code: "EUR", locale: "en-IE", symbol: "€" };
    }
  } catch {
    // Fallback to USD if Intl APIs are restricted
  }
  return DEFAULT_CURRENCY;
}

/**
 * Resolves the appropriate currency descriptor for an event/offer city,
 * falling back to the user's browser locale/time zone.
 */
export function resolveLocalCurrency(cityOrRegion?: string | null): CurrencyDescriptor {
  if (cityOrRegion) {
    const normalized = cityOrRegion.trim().toLowerCase();
    for (const entry of CITY_CURRENCY_MAP) {
      if (entry.match.some((token) => normalized.includes(token))) {
        return entry.currency;
      }
    }
  }
  return inferCurrencyFromBrowserLocale();
}

/**
 * Formats ticket prices, offer amounts, or minimum bills in local currency.
 * Returns "Free" when amount === 0 and "No minimum" when unset.
 */
export function formatLocalCurrency(
  amount?: number | null,
  cityOrRegion?: string | null
): string {
  if (typeof amount !== "number" || Number.isNaN(amount)) return "No minimum";
  if (amount <= 0) return "Free";

  const { code, locale } = resolveLocalCurrency(cityOrRegion);
  const hasDecimals = Math.abs(amount % 1) > 0.001;

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(amount);
  } catch {
    return `${code} ${amount}`;
  }
}
