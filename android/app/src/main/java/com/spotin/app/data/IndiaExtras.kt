package com.spotin.app.data

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.ConcurrentHashMap

data class EventWeatherBadge(
    val date: String,
    val tempMaxC: Int,
    val rainProb: Int,
    val label: String,
    val rainBackupRecommended: Boolean,
)

object WeatherHelper {
    private const val CACHE_TTL_MS = 30L * 60L * 1000L
    private val cache = ConcurrentHashMap<String, Pair<Long, EventWeatherBadge>>()

    private val cityCoords = mapOf(
        "visakhapatnam" to (17.6868 to 83.2185),
        "vizag" to (17.6868 to 83.2185),
        "vijayawada" to (16.5062 to 80.6480),
        "hyderabad" to (17.3850 to 78.4867),
        "secunderabad" to (17.4399 to 78.4983),
        "bengaluru" to (12.9716 to 77.5946),
        "bangalore" to (12.9716 to 77.5946),
        "chennai" to (13.0827 to 80.2707),
        "mumbai" to (19.0760 to 72.8777),
        "delhi" to (28.6139 to 77.2090),
        "pune" to (18.5204 to 73.8567),
        "kolkata" to (22.5726 to 88.3639),
        "ahmedabad" to (23.0225 to 72.5714),
        "kochi" to (9.9312 to 76.2673),
        "guntur" to (16.3067 to 80.4365),
        "tirupati" to (13.6288 to 79.4192),
        "rajahmundry" to (17.0005 to 81.8040),
        "kakinada" to (16.9891 to 82.2475),
        "warangal" to (17.9689 to 79.5941),
        "jaipur" to (26.9124 to 75.7873),
        "indore" to (22.7196 to 75.8577),
        "lucknow" to (26.8467 to 80.9462),
        "coimbatore" to (11.0168 to 76.9558),
        "goa" to (15.4909 to 73.8278),
        "panaji" to (15.4909 to 73.8278),
    )

    fun isOutdoorCategory(category: String): Boolean {
        val cat = category.lowercase()
        return !(cat.contains("movie") ||
            cat.contains("gaming") ||
            cat.contains("esports") ||
            cat.contains("theatre") ||
            cat.contains("tech") ||
            cat.contains("exhibition"))
    }

    suspend fun fetchForecast(city: String): EventWeatherBadge? = withContext(Dispatchers.IO) {
        val normalized = city.trim().lowercase()
        val coords = cityCoords.entries.firstOrNull { normalized.contains(it.key) || it.key.contains(normalized) }?.value
            ?: return@withContext null

        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("Asia/Kolkata")
        }
        val today = sdf.format(Date())
        val key = "${coords.first},${coords.second}:$today"

        val cached = cache[key]
        if (cached != null && System.currentTimeMillis() - cached.first < CACHE_TTL_MS) {
            return@withContext cached.second
        }

        val urlString =
            "https://api.open-meteo.com/v1/forecast?latitude=${coords.first}" +
                "&longitude=${coords.second}" +
                "&daily=weather_code,temperature_2m_max,precipitation_probability_max" +
                "&timezone=Asia%2FKolkata&start_date=$today&end_date=$today"

        var conn: HttpURLConnection? = null
        try {
            conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 4500
                readTimeout = 4500
            }
            if (conn.responseCode !in 200..299) return@withContext null
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val daily = JSONObject(body).optJSONObject("daily") ?: return@withContext null
            val code = daily.optJSONArray("weather_code")?.optInt(0, 0) ?: 0
            val tempMax = daily.optJSONArray("temperature_2m_max")?.optDouble(0, Double.NaN) ?: return@withContext null
            val rainProb = daily.optJSONArray("precipitation_probability_max")?.optInt(0, 0) ?: 0
            if (tempMax.isNaN()) return@withContext null

            val (label, backupRecommended) = when {
                code >= 95 || rainProb >= 65 -> (if (code >= 95) "Storm Risk" else "High Rain Chance") to true
                code in 51..82 || rainProb >= 35 -> "Light Rain Possible" to true
                tempMax >= 36.0 -> "Hot Outdoors" to false
                code == 0 || code == 1 -> "Clear Skies" to false
                else -> "Partly Cloudy" to false
            }

            val badge = EventWeatherBadge(
                date = today,
                tempMaxC = tempMax.toInt(),
                rainProb = rainProb,
                label = label,
                rainBackupRecommended = backupRecommended,
            )
            cache[key] = System.currentTimeMillis() to badge
            badge
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    fun buildRainBackupAlert(
        title: String,
        originalVenue: String,
        backupVenue: String,
        rainProb: Int,
    ): String {
        val cleanBackup = backupVenue.trim().ifBlank { "TBD indoor spot" }
        return buildString {
            appendLine("Weather Update — $title")
            appendLine("Rain chance is $rainProb%. Switching backup plan:")
            appendLine("Original: $originalVenue")
            appendLine("Rain Backup: $cleanBackup")
            append("Check Spotin for latest updates.")
        }
    }
}

data class SplitMember(
    val id: String,
    val name: String,
    val amount: Double,
    val paid: Boolean,
)

data class UpiSplitState(
    val upiId: String = "",
    val payeeName: String = "",
    val totalAmount: Double = 0.0,
    val headcount: Int = 4,
    val members: List<SplitMember> = emptyList(),
)

object UpiSplitHelper {
    private const val PREFS_NAME = "spotin_upi_splits_v1"
    private val upiRegex = Regex("^[\\w.-]{2,256}@[a-zA-Z]{2,64}$")

    fun isValidUpiId(raw: String): Boolean = upiRegex.matches(raw.trim())

    fun equalShare(total: Double, headcount: Int): Double {
        if (total <= 0.0) return 0.0
        val count = headcount.coerceAtLeast(1)
        return Math.round((total / count) * 100.0) / 100.0
    }

    fun buildUpiUri(upiId: String, payeeName: String, amount: Double, note: String): Uri? {
        val clean = upiId.trim()
        if (!isValidUpiId(clean)) return null
        val builder = Uri.Builder()
            .scheme("upi")
            .authority("pay")
            .appendQueryParameter("pa", clean)
            .appendQueryParameter("pn", payeeName.trim().ifBlank { "Spotin Host" }.take(60))
            .appendQueryParameter("cu", "INR")
        if (amount > 0.0) {
            builder.appendQueryParameter("am", String.format(Locale.US, "%.2f", amount))
        }
        if (note.isNotBlank()) {
            builder.appendQueryParameter("tn", note.trim().take(80))
        }
        return builder.build()
    }

    fun openUpiApp(context: Context, uri: Uri): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun shareToWhatsAppOrChooser(context: Context, text: String, subject: String) {
        try {
            val waIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                `package` = "com.whatsapp"
                putExtra(Intent.EXTRA_TEXT, text)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(waIntent)
        } catch (_: Exception) {
            try {
                val chooser = Intent.createChooser(
                    Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, subject)
                        putExtra(Intent.EXTRA_TEXT, text)
                    },
                    "Share via"
                ).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
                context.startActivity(chooser)
            } catch (_: Exception) {
                // No share target available
            }
        }
    }

    fun copyText(context: Context, label: String, text: String) {
        try {
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            cm?.setPrimaryClip(ClipData.newPlainText(label, text))
        } catch (_: Exception) {
            // Ignore clipboard errors
        }
    }

    fun buildSummary(eventTitle: String, state: UpiSplitState): String {
        val share = equalShare(state.totalAmount, state.headcount)
        val paidCount = state.members.count { it.paid }
        return buildString {
            appendLine("$eventTitle — Bill Split")
            appendLine("Total: ₹${state.totalAmount.toInt()} ÷ ${state.headcount} = ₹${share.toInt()}/person")
            if (state.upiId.isNotBlank()) {
                appendLine("UPI ID: ${state.upiId.trim()} (${state.payeeName.trim().ifBlank { "Host" }})")
            }
            if (state.members.isNotEmpty()) {
                appendLine("Checklist ($paidCount/${state.members.size} paid):")
                state.members.forEach { m ->
                    appendLine("${if (m.paid) "✅" else "⏳"} ${m.name} — ₹${m.amount.toInt()}")
                }
            }
            append("Zero-fee split via Spotin.")
        }
    }

    fun load(context: Context, eventId: String, defaultEntryFee: Double? = null): UpiSplitState {
        return try {
            val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(eventId, null)
            if (raw.isNullOrBlank()) {
                val initTotal = if (defaultEntryFee != null && defaultEntryFee > 0.0) defaultEntryFee * 4 else 0.0
                return UpiSplitState(totalAmount = initTotal, headcount = 4)
            }
            val json = JSONObject(raw)
            val arr = json.optJSONArray("members") ?: JSONArray()
            val members = buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    add(
                        SplitMember(
                            id = obj.optString("id"),
                            name = obj.optString("name"),
                            amount = obj.optDouble("amount", 0.0),
                            paid = obj.optBoolean("paid", false),
                        )
                    )
                }
            }
            UpiSplitState(
                upiId = json.optString("upiId", ""),
                payeeName = json.optString("payeeName", ""),
                totalAmount = json.optDouble("totalAmount", 0.0),
                headcount = json.optInt("headcount", 4).coerceAtLeast(1),
                members = members,
            )
        } catch (_: Exception) {
            UpiSplitState()
        }
    }

    fun save(context: Context, eventId: String, state: UpiSplitState) {
        try {
            val arr = JSONArray()
            state.members.forEach { m ->
                arr.put(
                    JSONObject()
                        .put("id", m.id)
                        .put("name", m.name)
                        .put("amount", m.amount)
                        .put("paid", m.paid)
                )
            }
            val json = JSONObject()
                .put("upiId", state.upiId)
                .put("payeeName", state.payeeName)
                .put("totalAmount", state.totalAmount)
                .put("headcount", state.headcount)
                .put("members", arr)
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(eventId, json.toString())
                .apply()
        } catch (_: Exception) {
            // Ignore preference write failures
        }
    }
}

data class QuickPlanPreset(
    val id: String,
    val label: String,
    val title: String,
    val category: String,
    val maxGuests: String,
    val whatToBring: String,
    val isFree: Boolean,
)

data class ParsedForwardEvent(
    val title: String? = null,
    val city: String? = null,
    val venue: String? = null,
    val dateLabel: String? = null,
    val isFree: Boolean? = null,
    val entryFee: String? = null,
    val maxGuests: String? = null,
    val category: String? = null,
    val sourceUrl: String? = null,
    val whatToBring: String? = null,
    val matchedFields: List<String> = emptyList(),
)

object EventForwardParser {
    val quickPresets = listOf(
        QuickPlanPreset("turf", "Need Players", "Evening Box Cricket — Need Players", "Sports / Turf", "10", "Sports shoes, water bottle, split turf fee on UPI.", false),
        QuickPlanPreset("watch", "Watch Party", "Late-Night Match / Movie Screening", "Movie Night", "8", "Snacks & drinks — chill hangout.", true),
        QuickPlanPreset("ride", "Chai & Ride", "Sunset Chai & Evening Ride", "Meetup", "6", "Helmet, license, and good vibes.", true),
        QuickPlanPreset("biryani", "Biryani Plan", "Who's Down for Biryani Tonight?", "Potluck / Dinner", "6", "Split bill equally via UPI.", true),
    )

    private val cityAliases = listOf(
        "visakhapatnam" to "Visakhapatnam",
        "vizag" to "Visakhapatnam",
        "hyderabad" to "Hyderabad",
        "hyd" to "Hyderabad",
        "secunderabad" to "Secunderabad",
        "bengaluru" to "Bengaluru",
        "bangalore" to "Bengaluru",
        "blr" to "Bengaluru",
        "chennai" to "Chennai",
        "mumbai" to "Mumbai",
        "bombay" to "Mumbai",
        "delhi" to "Delhi NCR",
        "gurgaon" to "Delhi NCR",
        "gurugram" to "Delhi NCR",
        "noida" to "Delhi NCR",
        "pune" to "Pune",
        "kolkata" to "Kolkata",
        "vijayawada" to "Vijayawada",
        "guntur" to "Guntur",
        "tirupati" to "Tirupati",
        "warangal" to "Warangal",
        "rajahmundry" to "Rajahmundry",
        "kakinada" to "Kakinada",
        "kochi" to "Kochi",
        "coimbatore" to "Coimbatore",
        "jaipur" to "Jaipur",
        "indore" to "Indore",
        "lucknow" to "Lucknow",
        "goa" to "Goa (Panaji)",
    )

    fun parse(raw: String): ParsedForwardEvent {
        val cleaned = raw.replace("\r", "").trim()
        if (cleaned.isEmpty()) return ParsedForwardEvent()
        val matched = mutableListOf<String>()
        val lower = cleaned.lowercase()

        val url = Regex("https?://[^\\s)>\"']+").find(cleaned)?.value?.trimEnd('.', ',', ';')
        if (url != null) matched.add("Link")

        val lines = cleaned.split("\n")
            .map { it.replace(Regex("^\\s*(?:fwd|forwarded)[:\\s-]*", RegexOption.IGNORE_CASE), "").replace(Regex("[*_~`]+"), "").trim() }
            .filter { it.isNotEmpty() }

        var venue: String? = null
        for (line in lines) {
            val m = Regex("(?:venue|location|where|place|address)\\s*[:\\-–]\\s*(.+)", RegexOption.IGNORE_CASE).find(line)
            if (m != null && m.groupValues[1].trim().length >= 3) {
                venue = m.groupValues[1].trim().take(120)
                matched.add("Venue")
                break
            }
        }
        if (venue == null) {
            val atMatch = Regex("(?:^|\\s)(?:@|at)\\s+([A-Z][A-Za-z0-9 '&.,-]{2,55})").find(cleaned)
            if (atMatch != null) {
                val cand = atMatch.groupValues[1]
                    .replace(Regex("\\s+(?:on|at|from|by|this|tomorrow|today|tonight|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)).*$", RegexOption.IGNORE_CASE), "")
                    .trim()
                if (cand.length >= 3 && !cand.first().isDigit()) {
                    venue = cand
                    matched.add("Venue")
                }
            }
        }

        var title: String? = null
        for (line in lines) {
            if (line.startsWith("http", ignoreCase = true)) continue
            if (Regex("^(?:date|time|when|venue|location|where|fee|entry|price|cost|link|register|rsvp|contact|call|note)\\s*[:\\-–]", RegexOption.IGNORE_CASE).containsMatchIn(line)) continue
            val stripped = line.replace(Regex("^[^\\p{L}\\p{N}]+"), "").trim()
            if (stripped.length >= 4) {
                title = stripped.take(120)
                matched.add("Title")
                break
            }
        }

        val city = cityAliases.firstOrNull { Regex("\\b${Regex.escape(it.first)}\\b", RegexOption.IGNORE_CASE).containsMatchIn(lower) }?.second
        if (city != null) matched.add("City")

        val dateParts = mutableListOf<String>()
        Regex("\\b(today|tonight|tomorrow|tmrw|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|\\d{1,2}[/-]\\d{1,2})\\b", RegexOption.IGNORE_CASE)
            .find(cleaned)?.value?.let { dateParts.add(it.replaceFirstChar { c -> c.uppercase() }) }
        Regex("\\b\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)\\b", RegexOption.IGNORE_CASE)
            .find(cleaned)?.value?.let { dateParts.add(it.uppercase()) }
        val dateLabel = dateParts.takeIf { it.isNotEmpty() }?.joinToString(" · ")
        if (dateLabel != null) matched.add("Date/Time")

        var isFree: Boolean? = null
        var entryFee: String? = null
        if (Regex("\\bfree(?:\\s+entry|\\s+for\\s+all|\\s+event)?\\b|\\bno\\s+(?:entry\\s+)?fee\\b|\\b₹\\s*0\\b", RegexOption.IGNORE_CASE).containsMatchIn(cleaned)) {
            isFree = true
            entryFee = "0"
            matched.add("Free Entry")
        } else {
            val feeMatch = Regex("(?:₹|rs\\.?|inr)\\s*(\\d{1,6})", RegexOption.IGNORE_CASE).find(cleaned)
                ?: Regex("(?:fee|entry|price|cost|pass|ticket|per\\s+head)\\s*[:\\-–]?\\s*(\\d{1,6})", RegexOption.IGNORE_CASE).find(cleaned)
            if (feeMatch != null) {
                isFree = false
                entryFee = feeMatch.groupValues[1]
                matched.add("Fee")
            }
        }

        val slotMatch = Regex("(?:need|max|limit|cap|only|spots?|slots?|players?|seats?)\\s*[:\\-–]?\\s*(\\d{1,4})", RegexOption.IGNORE_CASE).find(cleaned)
            ?: Regex("(\\d{1,3})\\s*(?:players?|spots?|slots?|seats?|people|members)\\b", RegexOption.IGNORE_CASE).find(cleaned)
        val maxGuests = slotMatch?.groupValues?.get(1)?.toIntOrNull()?.takeIf { it in 2..1000 }?.toString()
        if (maxGuests != null) matched.add("Slots")

        val category = when {
            Regex("cricket|football|badminton|turf|run\\b|5k|marathon|cycling|trek|sports", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Sports / Turf"
            Regex("movie|screening|fdfs|cinema|watch party", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Movie Night"
            Regex("food|biryani|potluck|dinner|brunch|chai", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Potluck / Dinner"
            Regex("music|concert|jam\\b|gig|dj\\b", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Music & Concerts"
            Regex("game|valorant|bgmi|fifa|chess|board game", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Game Night"
            Regex("workshop|photo|painting|pottery", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Workshop"
            Regex("festival|fest|celebration|diwali|holi|pongal|ugadi", RegexOption.IGNORE_CASE).containsMatchIn(cleaned) -> "Festival / Celebration"
            else -> null
        }
        if (category != null) matched.add("Category")

        val whatToBring = lines.firstOrNull { Regex("bring|carry|wear|note\\s*[:\\-]", RegexOption.IGNORE_CASE).containsMatchIn(it) }
            ?.replace(Regex("^(?:bring|note)\\s*[:\\-–]\\s*", RegexOption.IGNORE_CASE), "")
            ?.trim()
            ?.take(180)

        return ParsedForwardEvent(
            title = title,
            city = city,
            venue = venue,
            dateLabel = dateLabel,
            isFree = isFree,
            entryFee = entryFee,
            maxGuests = maxGuests,
            category = category,
            sourceUrl = url,
            whatToBring = whatToBring,
            matchedFields = matched,
        )
    }

    fun buildWhatsAppInviteEncoded(text: String): String {
        val enc = try { URLEncoder.encode(text, "UTF-8") } catch (_: Exception) { text }
        return "https://wa.me/?text=$enc"
    }
}
