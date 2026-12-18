package com.spotin.app.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

object Formatting {
    private val indianCities = setOf(
        "visakhapatnam", "vizag", "hyderabad", "bengaluru", "bangalore",
        "mumbai", "delhi", "new delhi", "chennai", "kolkata", "pune",
        "kochi", "ahmedabad", "jaipur", "india"
    )
    private val ukCities = setOf("london", "manchester", "birmingham", "edinburgh", "uk")
    private val euroCities = setOf(
        "paris", "berlin", "madrid", "rome", "amsterdam", "barcelona",
        "munich", "dublin", "vienna", "europe"
    )

    fun formatLocalCurrency(amount: Double?, city: String): String {
        if (amount == null) return "See terms"
        if (amount <= 0.0) return "Free"

        val normalized = city.trim().lowercase(Locale.ROOT)
        val locale = when {
            indianCities.any { normalized.contains(it) } -> Locale("en", "IN")
            ukCities.any { normalized.contains(it) } -> Locale.UK
            euroCities.any { normalized.contains(it) } -> Locale.GERMANY
            else -> Locale.US
        }

        val formatter = NumberFormat.getCurrencyInstance(locale)
        formatter.maximumFractionDigits = if (amount % 1.0 == 0.0) 0 else 2
        return formatter.format(amount)
    }

    fun isSafeHttpsUrl(rawUrl: String?): Boolean {
        if (rawUrl.isNullOrBlank()) return false
        return try {
            val uri = Uri.parse(rawUrl.trim())
            uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank()
        } catch (_: Exception) {
            false
        }
    }

    fun openSafeHttpsUrl(context: Context, rawUrl: String?) {
        if (!isSafeHttpsUrl(rawUrl)) return
        val uri = Uri.parse(rawUrl!!.trim())
        try {
            val customTabs = CustomTabsIntent.Builder()
                .setShowTitle(true)
                .build()
            customTabs.launchUrl(context, uri)
        } catch (_: Exception) {
            try {
                val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            } catch (_: Exception) {
                // Ignore if no browser handler is installed.
            }
        }
    }

    fun parseIsoDate(raw: String?): Date? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm'Z'",
            "yyyy-MM-dd'T'HH:mm:ssXXX",
            "yyyy-MM-dd",
        )
        for (pattern in patterns) {
            try {
                val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                    if (pattern.endsWith("'Z'")) {
                        timeZone = TimeZone.getTimeZone("UTC")
                    }
                }
                val parsed = sdf.parse(trimmed)
                if (parsed != null) return parsed
            } catch (_: Exception) {
                // Try next format.
            }
        }
        return null
    }

    fun formatShortDate(raw: String?): String {
        val date = parseIsoDate(raw) ?: return "Soon"
        val out = SimpleDateFormat("MMM d", Locale.getDefault())
        return out.format(date)
    }

    fun formatDateTime(raw: String?): String {
        val date = parseIsoDate(raw) ?: return "Schedule TBA"
        val out = SimpleDateFormat("EEE, MMM d · h:mm a", Locale.getDefault())
        return out.format(date)
    }

    fun formatRelativeDayBucket(raw: String?): CalendarBucket {
        val date = parseIsoDate(raw) ?: return CalendarBucket.UPCOMING
        val now = Calendar.getInstance()
        val target = Calendar.getInstance().apply { time = date }

        val sameDay = now.get(Calendar.YEAR) == target.get(Calendar.YEAR) &&
            now.get(Calendar.DAY_OF_YEAR) == target.get(Calendar.DAY_OF_YEAR)
        if (sameDay) return CalendarBucket.TODAY

        val diffMs = target.timeInMillis - now.timeInMillis
        val diffDays = diffMs / (24L * 60L * 60L * 1000L)
        return when {
            diffDays in 0..7 -> CalendarBucket.THIS_WEEK
            else -> CalendarBucket.UPCOMING
        }
    }

    fun todayIsoDate(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return sdf.format(Date())
    }

    fun friendlySourceName(raw: String?): String {
        val clean = raw?.trim().orEmpty()
        if (clean.isEmpty()) return "Official Source"
        return when (clean.lowercase(Locale.ROOT)) {
            "tvmaze" -> "TVmaze"
            "anilist" -> "AniList"
            "manual" -> "Spotin Picks"
            else -> clean
        }
    }

    fun verificationLabel(raw: String): String = when (raw.lowercase(Locale.ROOT)) {
        "officially_confirmed", "verified" -> "Official"
        "community_confirmed" -> "Confirmed"
        "community_reported", "pending" -> "Community Tip"
        "needs_recheck" -> "Recheck"
        "expired" -> "Expired"
        else -> "Listed"
    }
}

enum class CalendarBucket(val label: String) {
    TODAY("Today"),
    THIS_WEEK("This Week"),
    UPCOMING("Upcoming"),
}
