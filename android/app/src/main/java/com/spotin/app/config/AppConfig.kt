package com.spotin.app.config

import com.spotin.app.BuildConfig

/**
 * Centralized white-label configuration manifest for Spotin Android.
 * All values come from public BuildConfig fields (configured via environment
 * variables or local.properties) with safe defaults — zero hardcoded secrets.
 */
object AppConfig {
    val APP_NAME: String = BuildConfig.APP_NAME.ifBlank { "Spotin" }
    val APP_TAGLINE: String = BuildConfig.APP_TAGLINE.ifBlank { "Discover. Rate. Gather." }
    val COMPANY_LEGAL_NAME: String = BuildConfig.COMPANY_LEGAL_NAME.ifBlank { "Spotin" }
    val COPYRIGHT: String = "© 2026 $COMPANY_LEGAL_NAME. All rights reserved."
    val SUPPORT_EMAIL: String = BuildConfig.SUPPORT_EMAIL
    val PUBLIC_APP_URL: String = BuildConfig.PUBLIC_APP_URL
        .trim()
        .trimEnd('/')
        .ifBlank { "https://spotin.spotinmyapps.workers.dev" }
    val PRIVACY_URL: String = BuildConfig.PRIVACY_URL
        .trim()
        .ifBlank { "$PUBLIC_APP_URL/?view=legal#privacy" }
    val TERMS_URL: String = BuildConfig.TERMS_URL
        .trim()
        .ifBlank { "$PUBLIC_APP_URL/?view=legal#terms" }

    // Feature flags
    val ENABLE_AI_CHAT: Boolean = BuildConfig.ENABLE_AI_CHAT
    val ENABLE_PRIVATE_EVENTS: Boolean = BuildConfig.ENABLE_PRIVATE_EVENTS
    val ENABLE_PROMOTED_BADGES: Boolean = BuildConfig.ENABLE_PROMOTED_BADGES
    val ENABLE_ANALYTICS: Boolean = BuildConfig.ENABLE_ANALYTICS

    // Provider switches
    val DATA_PROVIDER: String = BuildConfig.DATA_PROVIDER.ifBlank { "appwrite" }
    val AUTH_PROVIDER: String = BuildConfig.AUTH_PROVIDER.ifBlank { "appwrite" }
    val AI_PROVIDER: String = BuildConfig.AI_PROVIDER.ifBlank { "workers-ai" }
    val MAP_PROVIDER: String = BuildConfig.MAP_PROVIDER.ifBlank { "google-maps-intent" }
    val AI_ENDPOINT: String = BuildConfig.AI_ENDPOINT.trim()
    val RESOLVED_AI_ENDPOINT: String = AI_ENDPOINT
        .takeIf { it.startsWith("https://") }
        ?: "$PUBLIC_APP_URL/api/chat"
}
