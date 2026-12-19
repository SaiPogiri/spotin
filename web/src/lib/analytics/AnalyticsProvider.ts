import { FEATURE_FLAGS } from "../../config/appConfig";

export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

/**
 * Privacy-first analytics contract.
 * Defaults to a no-op stub (zero third-party scripts, zero cookies).
 * Buyers can plug in PostHog, Plausible, or GA4 by implementing this
 * interface here without modifying any UI components.
 */
export interface IAnalyticsProvider {
  readonly enabled: boolean;
  page(route: string): void;
  track(eventName: string, props?: AnalyticsProperties): void;
  identify(userId: string, traits?: AnalyticsProperties): void;
  reset(): void;
}

const NoopAnalyticsProvider: IAnalyticsProvider = {
  enabled: false,
  page: () => undefined,
  track: () => undefined,
  identify: () => undefined,
  reset: () => undefined,
};

export function createAnalyticsProvider(): IAnalyticsProvider {
  if (!FEATURE_FLAGS.ENABLE_ANALYTICS) {
    return NoopAnalyticsProvider;
  }
  // Buyer plug-in point: return PostHog / Plausible / GA4 adapter when enabled.
  return NoopAnalyticsProvider;
}

export const analytics: IAnalyticsProvider = createAnalyticsProvider();
