package com.spotin.app.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import com.spotin.app.config.AppConfig
import java.net.URLEncoder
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
    private val trackingParams = setOf(
        "fbclid", "gclid", "dclid", "mc_cid", "mc_eid", "igshid", "ref_src", "ref_url", "spm"
    )
    private val badRedirectHosts = setOf(
        "l.facebook.com", "lm.facebook.com", "l.instagram.com", "t.co", "bit.ly", "tinyurl.com"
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

    fun sanitizeExternalUrl(rawUrl: String?): String? {
        if (rawUrl.isNullOrBlank()) return null
        var trimmed = rawUrl.trim()
        val lower = trimmed.lowercase(Locale.ROOT)
        if (
            lower.startsWith("javascript:") ||
            lower.startsWith("data:") ||
            lower.startsWith("vbscript:") ||
            lower.startsWith("file:") ||
            lower.startsWith("blob:")
        ) {
            return null
        }
        if (trimmed.startsWith("//")) {
            trimmed = "https:$trimmed"
        } else if (lower.startsWith("http://")) {
            trimmed = "https://" + trimmed.substring(7)
        }
        return try {
            val uri = Uri.parse(trimmed)
            if (!uri.scheme.equals("https", ignoreCase = true)) return null
            val host = uri.host?.lowercase(Locale.ROOT) ?: return null
            if (!host.contains(".")) return null
            if (badRedirectHosts.contains(host)) return null
            if (host.contains("google.") && uri.path == "/url") return null

            val builder = uri.buildUpon().clearQuery()
            for (param in uri.queryParameterNames) {
                val pLower = param.lowercase(Locale.ROOT)
                if (!pLower.startsWith("utm_") && !trackingParams.contains(pLower)) {
                    for (value in uri.getQueryParameters(param)) {
                        builder.appendQueryParameter(param, value)
                    }
                }
            }
            builder.build().toString()
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Resolves relative /images/ paths against PUBLIC_APP_URL and upgrades http:// image URLs to https://.
     */
    fun resolveImageUrl(rawUrl: String?): String? {
        if (rawUrl.isNullOrBlank()) return null
        val trimmed = rawUrl.trim()
        if (trimmed.equals("null", ignoreCase = true)) return null
        val lower = trimmed.lowercase(Locale.ROOT)
        if (
            lower.startsWith("javascript:") ||
            lower.startsWith("data:") ||
            lower.startsWith("vbscript:") ||
            lower.startsWith("file:") ||
            lower.startsWith("blob:")
        ) {
            return null
        }
        val candidate = when {
            trimmed.startsWith("/images/") || trimmed.startsWith("/") ->
                "${AppConfig.PUBLIC_APP_URL.trimEnd('/')}$trimmed"
            trimmed.startsWith("//") -> "https:$trimmed"
            lower.startsWith("http://") -> "https://${trimmed.substring(7)}"
            else -> trimmed
        }
        return try {
            val uri = Uri.parse(candidate)
            if (!uri.scheme.equals("https", ignoreCase = true)) return null
            val host = uri.host?.lowercase(Locale.ROOT) ?: return null
            if (!host.contains(".")) return null
            candidate
        } catch (_: Exception) {
            null
        }
    }

    fun isSafeHttpsUrl(rawUrl: String?): Boolean = sanitizeExternalUrl(rawUrl) != null

    fun openSafeHttpsUrl(context: Context, rawUrl: String?) {
        val cleanUrl = sanitizeExternalUrl(rawUrl) ?: return
        val uri = Uri.parse(cleanUrl)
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

    fun openMapsDirections(context: Context, destinationQuery: String) {
        val cleanQuery = destinationQuery.trim()
        if (cleanQuery.isEmpty()) return
        val encoded = try {
            URLEncoder.encode(cleanQuery, "UTF-8")
        } catch (_: Exception) {
            cleanQuery
        }
        val geoUri = Uri.parse("geo:0,0?q=$encoded")
        try {
            val intent = Intent(Intent.ACTION_VIEW, geoUri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            openSafeHttpsUrl(
                context,
                "https://www.google.com/maps/dir/?api=1&destination=$encoded"
            )
        }
    }

    fun openGoogleCalendar(
        context: Context,
        title: String,
        startIso: String? = null,
        details: String? = null,
        location: String? = null,
    ) {
        val enc = { value: String ->
            try {
                URLEncoder.encode(value.trim(), "UTF-8")
            } catch (_: Exception) {
                value.trim()
            }
        }
        val params = mutableListOf("action=TEMPLATE", "text=${enc(title.ifBlank { "Spotin Event" })}")
        if (!details.isNullOrBlank()) params.add("details=${enc(details.take(400))}")
        if (!location.isNullOrBlank()) params.add("location=${enc(location.take(180))}")
        val parsed = parseIsoDate(startIso)
        if (parsed != null) {
            val sdf = SimpleDateFormat("yyyyMMdd'T'HHmmss'Z'", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
            }
            val startStamp = sdf.format(parsed)
            val endStamp = sdf.format(Date(parsed.time + 2L * 60L * 60L * 1000L))
            params.add("dates=$startStamp/$endStamp")
        }
        openSafeHttpsUrl(context, "https://calendar.google.com/calendar/render?${params.joinToString("&")}")
    }

    fun shareSpotinItem(context: Context, id: String, title: String, subtitle: String? = null) {
        val encodedId = try {
            URLEncoder.encode(id, "UTF-8")
        } catch (_: Exception) {
            id
        }
        val shareUrl = "https://spotin.spotinmyapps.workers.dev/?item=$encodedId"
        val body = buildString {
            append(title)
            if (!subtitle.isNullOrBlank()) {
                append(" — ")
                append(subtitle)
            }
            append("\n")
            append(shareUrl)
        }
        try {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, body)
            }
            val chooser = Intent.createChooser(intent, "Share via")
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(chooser)
        } catch (_: Exception) {
            // Ignore if no share target is available.
        }
    }

    fun generateInviteCode(): String {
        val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val partA = buildString {
            for (i in 0 until 4) {
                append(alphabet[(Math.random() * alphabet.length).toInt().coerceIn(0, alphabet.lastIndex)])
            }
        }
        val partB = buildString {
            for (i in 0 until 4) {
                append(alphabet[(Math.random() * alphabet.length).toInt().coerceIn(0, alphabet.lastIndex)])
            }
        }
        return "$partA-$partB"
    }

    fun buildInviteUrl(inviteCode: String): String {
        val clean = inviteCode.trim().uppercase(Locale.ROOT)
        val encoded = try {
            URLEncoder.encode(clean, "UTF-8")
        } catch (_: Exception) {
            clean
        }
        return "https://spotin.spotinmyapps.workers.dev/?invite=$encoded"
    }

    fun shareInviteLink(
        context: Context,
        inviteCode: String,
        title: String,
        subtitle: String? = null,
    ) {
        val cleanCode = inviteCode.trim().uppercase(Locale.ROOT)
        val inviteUrl = buildInviteUrl(cleanCode)
        val body = buildString {
            append("You're invited to ")
            append(title)
            if (!subtitle.isNullOrBlank()) {
                append(" (")
                append(subtitle)
                append(")")
            }
            append("\nInvite code: ")
            append(cleanCode)
            append("\n")
            append(inviteUrl)
        }
        try {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, "Spotin Invite: $title")
                putExtra(Intent.EXTRA_TEXT, body)
            }
            val chooser = Intent.createChooser(intent, "Share Invite Link")
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(chooser)
        } catch (_: Exception) {
            // Ignore if no share target is available.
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
            "jikan" -> "Jikan"
            "itunes", "itunes_in" -> "iTunes IN"
            "manual" -> "Spotin Picks"
            else -> clean
        }
    }

    fun resolveFriendlySourceLabel(rawSource: String?, rawUrl: String?): String {
        val cleanUrl = sanitizeExternalUrl(rawUrl)
        if (cleanUrl != null) {
            val host = try {
                Uri.parse(cleanUrl).host?.lowercase(Locale.ROOT)?.removePrefix("www.").orEmpty()
            } catch (_: Exception) {
                ""
            }
            when {
                host.contains("anilist.co") -> return "AniList"
                host.contains("myanimelist.net") || host.contains("jikan.moe") -> return "MyAnimeList"
                host.contains("tvmaze.com") -> return "TVmaze"
                host.contains("itunes.apple.com") || host.contains("tv.apple.com") -> return "iTunes"
                host.contains("wikipedia.org") -> return "Wikipedia"
                host.contains("imdb.com") -> return "IMDb"
                host.contains("kitsu.io") || host.contains("kitsu.app") -> return "Kitsu"
                host.contains("espncricinfo.com") || host.contains("espn.com") -> return "ESPN"
                host.contains("formula1.com") -> return "Formula 1"
                host.contains("crunchyroll.com") -> return "Crunchyroll"
                host.contains("lu.ma") || host.contains("luma.com") -> return "Luma"
                host.contains("allevents.in") -> return "AllEvents"
                host.contains("techsnap.in") -> return "Techsnap"
                host.contains("devfolio.co") -> return "Devfolio"
                host.contains("devsemble.com") -> return "Devsemble"
                host.contains("unstop.com") -> return "Unstop"
                host.contains("konfhub.com") -> return "KonfHub"
                host.contains("meetup.com") -> return "Meetup"
                host.contains("eventbrite.") -> return "Eventbrite"
                host.contains("townscript.com") -> return "Townscript"
                host.contains("bookmyshow.com") -> return "BookMyShow"
                host.contains("district.in") -> return "District"
                host.contains("insider.in") -> return "Insider"
                host.contains("communitie.in") -> return "Communitie"
                host.contains("openct.co") -> return "openCT"
                host.contains("instagram.com") -> return "Instagram"
                host.contains("openstreetmap.org") -> return "OpenStreetMap"
                host.contains("google.com") && cleanUrl.contains("/maps") -> return "Google Maps"
            }
        }
        return friendlySourceName(rawSource)
    }

    fun resolveVenueMapUrl(venue: String, city: String): String {
        val q = try {
            URLEncoder.encode("$venue, $city".trim(), "UTF-8")
        } catch (_: Exception) {
            "$venue $city".trim()
        }
        return "https://www.google.com/maps/search/?api=1&query=$q"
    }

    fun verificationLabel(raw: String): String = when (raw.lowercase(Locale.ROOT)) {
        "officially_listed" -> "Officially Listed"
        "source_verified" -> "Source Verified"
        "community_submitted" -> "Community Submitted"
        "verification_pending" -> "Pending Check"
        "date_changed" -> "Date Changed"
        "cancelled" -> "Cancelled"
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
