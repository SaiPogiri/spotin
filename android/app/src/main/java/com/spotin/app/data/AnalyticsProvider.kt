package com.spotin.app.data

import com.spotin.app.config.AppConfig

/**
 * Privacy-first analytics contract for Android.
 * Defaults to a no-op stub (zero third-party SDKs, zero tracking).
 * Buyers can plug in PostHog, Firebase Analytics, or Plausible here
 * without modifying any Compose screens.
 */
interface AnalyticsProvider {
    val enabled: Boolean
    fun screen(route: String)
    fun track(eventName: String, properties: Map<String, String> = emptyMap())
    fun identify(userId: String)
    fun reset()
}

object NoopAnalyticsProvider : AnalyticsProvider {
    override val enabled: Boolean = false
    override fun screen(route: String) = Unit
    override fun track(eventName: String, properties: Map<String, String>) = Unit
    override fun identify(userId: String) = Unit
    override fun reset() = Unit
}

object SpotinAnalytics {
    val provider: AnalyticsProvider = if (AppConfig.ENABLE_ANALYTICS) {
        // Buyer plug-in point: return your AnalyticsProvider implementation here.
        NoopAnalyticsProvider
    } else {
        NoopAnalyticsProvider
    }
}
