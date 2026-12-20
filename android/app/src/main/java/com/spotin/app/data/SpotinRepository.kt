package com.spotin.app.data

import android.util.Log
import com.spotin.app.BuildConfig
import com.spotin.app.config.AppConfig
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.EventMember
import com.spotin.app.model.EventMessage
import com.spotin.app.model.LiveHighlight
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.NewsUpdateItem
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

data class CatalogPayload(
    val entertainment: List<EntertainmentItem>,
    val newsUpdates: List<NewsUpdateItem>,
    val nearbyItems: List<NearbyItem>,
    val liveHighlights: List<LiveHighlight>,
    val usingFeaturedPicks: Boolean,
    val loadError: String? = null,
)

/**
 * Swappable data provider contract for Android.
 * Replace SpotinRepository with Supabase, Firebase, DynamoDB, or REST/GraphQL
 * implementations without touching Compose screens.
 */
interface SpotinDataProvider {
    suspend fun loadCatalog(): CatalogPayload
    suspend fun searchLiveMedia(query: String): List<EntertainmentItem>
    suspend fun searchLiveMediaStreaming(
        query: String,
        onPartial: (List<EntertainmentItem>) -> Unit,
    ): List<EntertainmentItem> = searchLiveMedia(query).also(onPartial)
}

/**
 * Public read-only repository.
 * Reads strictly public catalog rows using BuildConfig public identifiers only (zero admin keys).
 * Uses stale-while-revalidate caching, parallel coroutines, and 10s/15s OkHttp timeouts with retry.
 */
class SpotinRepository(
    private val appContext: android.content.Context? = null,
) : SpotinDataProvider {
    private val cachePrefs by lazy {
        appContext?.getSharedPreferences("spotin_catalog_cache", android.content.Context.MODE_PRIVATE)
    }

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .addInterceptor { chain ->
            val request = chain.request()
            var lastException: java.io.IOException? = null
            for (attempt in 0..1) {
                try {
                    val response = chain.proceed(request)
                    if (response.code in listOf(502, 503, 504) && attempt == 0) {
                        response.close()
                        continue
                    }
                    return@addInterceptor response
                } catch (e: java.io.IOException) {
                    lastException = e
                    if (attempt == 1) throw e
                }
            }
            throw lastException ?: java.io.IOException("Network request failed")
        }
        .build()

    // Dedicated fast client for interactive live search so slow endpoints never stall UI.
    private val searchHttpClient = httpClient.newBuilder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(4, TimeUnit.SECONDS)
        .callTimeout(4500, TimeUnit.MILLISECONDS)
        .build()

    private val endpoint = BuildConfig.BACKEND_ENDPOINT.trim().trimEnd('/')
    private val projectId = BuildConfig.BACKEND_PROJECT_ID.trim()
    private val databaseId = BuildConfig.BACKEND_DATABASE_ID.trim().ifEmpty { "6b2560ea0007d621f443" }

    private val isConfigured: Boolean
        get() = endpoint.startsWith("https://") && projectId.isNotEmpty()

    /**
     * Instantly returns the last persisted catalog snapshot for cold-start rendering
     * while the background coroutine fetches fresh rows from Appwrite and live feeds.
     */
    fun loadCachedCatalog(): CatalogPayload? {
        val raw = cachePrefs?.getString("catalog_v1", null) ?: return null
        return try {
            val root = JSONObject(raw)
            val entArr = root.optJSONArray("entertainment") ?: JSONArray()
            val newsArr = root.optJSONArray("news") ?: JSONArray()
            val nearArr = root.optJSONArray("nearby") ?: JSONArray()

            val ent = buildList {
                for (i in 0 until entArr.length()) {
                    val o = entArr.optJSONObject(i) ?: continue
                    val genresArr = o.optJSONArray("genres") ?: JSONArray()
                    val genres = buildList {
                        for (g in 0 until genresArr.length()) add(genresArr.optString(g))
                    }
                    add(
                        EntertainmentItem(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            type = o.optString("type", "series"),
                            source = o.optString("source"),
                            posterUrl = o.optString("posterUrl").takeIf { it.isNotBlank() && it != "null" },
                            releaseDate = o.optString("releaseDate").takeIf { it.isNotBlank() && it != "null" },
                            rating = if (o.has("rating") && !o.isNull("rating")) o.optDouble("rating") else null,
                            genres = genres,
                            synopsis = o.optString("synopsis"),
                            officialUrl = o.optString("officialUrl").takeIf { it.isNotBlank() && it != "null" },
                        )
                    )
                }
            }
            val news = buildList {
                for (i in 0 until newsArr.length()) {
                    val o = newsArr.optJSONObject(i) ?: continue
                    add(
                        NewsUpdateItem(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            summary = o.optString("summary"),
                            sourceName = o.optString("sourceName"),
                            category = o.optString("category", "news"),
                            imageUrl = o.optString("imageUrl").takeIf { it.isNotBlank() && it != "null" },
                            sourceUrl = o.optString("sourceUrl"),
                            publishedAt = o.optString("publishedAt"),
                        )
                    )
                }
            }
            val nearby = buildList {
                for (i in 0 until nearArr.length()) {
                    val o = nearArr.optJSONObject(i) ?: continue
                    add(
                        NearbyItem(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            subtitle = o.optString("subtitle"),
                            category = o.optString("category", "Events"),
                            city = o.optString("city", "Hyderabad"),
                            venueOrBrand = o.optString("venueOrBrand"),
                            dateLabel = o.optString("dateLabel", "Soon"),
                            minBill = o.optDouble("minBill", 0.0),
                            distanceKm = o.optDouble("distanceKm", 2.0),
                            verificationStatus = o.optString("verificationStatus", "community_submitted"),
                            sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() && it != "null" },
                            isOffer = o.optBoolean("isOffer", false),
                        )
                    )
                }
            }
            if (ent.isEmpty() && nearby.isEmpty()) return null
            CatalogPayload(
                entertainment = ent,
                newsUpdates = news,
                nearbyItems = nearby,
                liveHighlights = buildLiveHighlights(emptyList(), ent, nearby),
                usingFeaturedPicks = false,
            )
        } catch (_: Exception) {
            null
        }
    }

    private fun saveCatalogCache(payload: CatalogPayload) {
        val prefs = cachePrefs ?: return
        try {
            val entArr = JSONArray()
            payload.entertainment.take(80).forEach { item ->
                entArr.put(
                    JSONObject().apply {
                        put("id", item.id)
                        put("title", item.title)
                        put("type", item.type)
                        put("source", item.source)
                        put("posterUrl", item.posterUrl ?: "")
                        put("releaseDate", item.releaseDate ?: "")
                        if (item.rating != null) put("rating", item.rating)
                        put("genres", JSONArray(item.genres))
                        put("synopsis", item.synopsis.take(320))
                        put("officialUrl", item.officialUrl ?: "")
                    }
                )
            }
            val newsArr = JSONArray()
            payload.newsUpdates.take(40).forEach { item ->
                newsArr.put(
                    JSONObject().apply {
                        put("id", item.id)
                        put("title", item.title)
                        put("summary", item.summary.take(260))
                        put("sourceName", item.sourceName)
                        put("category", item.category)
                        put("imageUrl", item.imageUrl ?: "")
                        put("sourceUrl", item.sourceUrl)
                        put("publishedAt", item.publishedAt)
                    }
                )
            }
            val nearArr = JSONArray()
            payload.nearbyItems.take(80).forEach { item ->
                nearArr.put(
                    JSONObject().apply {
                        put("id", item.id)
                        put("title", item.title)
                        put("subtitle", item.subtitle)
                        put("category", item.category)
                        put("city", item.city)
                        put("venueOrBrand", item.venueOrBrand)
                        put("dateLabel", item.dateLabel)
                        put("minBill", item.minBill)
                        put("distanceKm", item.distanceKm)
                        put("verificationStatus", item.verificationStatus)
                        put("sourceUrl", item.sourceUrl ?: "")
                        put("isOffer", item.isOffer)
                    }
                )
            }
            val root = JSONObject().apply {
                put("entertainment", entArr)
                put("news", newsArr)
                put("nearby", nearArr)
                put("savedAt", System.currentTimeMillis())
            }
            prefs.edit().putString("catalog_v1", root.toString()).apply()
        } catch (_: Exception) {
            // Non-fatal cache write failure
        }
    }

    override suspend fun loadCatalog(): CatalogPayload = withContext(Dispatchers.IO) {
        coroutineScope {
            val entDeferred = async { fetchEntertainmentRows() }
            val newsDeferred = async { fetchNewsRows() }
            val eventsDeferred = async { fetchEventRows() }
            val liveEventsDeferred = async { fetchLiveIndiaEvents() }
            val promosDeferred = async { fetchPromotionRows() }
            val sportsDeferred = async { fetchLiveSportsHighlights() }

            val remoteEnt = entDeferred.await()
            val remoteNews = newsDeferred.await()
            val remoteEvents = eventsDeferred.await()
            val liveIndiaEvents = liveEventsDeferred.await()
            val remotePromos = promosDeferred.await()
            val liveSports = sportsDeferred.await()

            val usingFallback = remoteEnt.isEmpty() && remoteNews.isEmpty()
            val loadError = if (isConfigured && remoteEnt.isEmpty() && remoteNews.isEmpty() && remoteEvents.isEmpty() && liveIndiaEvents.isEmpty()) {
                "Couldn't reach server — Tap to retry"
            } else {
                null
            }

            val entertainment = buildEntertainmentList(remoteItems = remoteEnt)
            val news = if (remoteNews.isNotEmpty()) remoteNews else SpotinPreviewData.featuredNews
            val realEventsMerged = buildList {
                val seen = mutableSetOf<String>()
                for (evt in remoteEvents + liveIndiaEvents) {
                    val key = "${evt.title.lowercase().replace(Regex("[^a-z0-9]+"), " ").trim()}::${evt.city.lowercase().trim()}"
                    if (seen.add(key)) add(evt)
                }
            }
            val nearby = buildList {
                addAll(realEventsMerged)
                addAll(remotePromos)
            }.ifEmpty { SpotinPreviewData.featuredNearby }

            val highlights = buildLiveHighlights(liveSports, entertainment, nearby)

            if (BuildConfig.DEBUG) {
                val movieCount = entertainment.count { it.type.equals("movie", ignoreCase = true) }
                val seriesCount = entertainment.count { it.type.equals("series", ignoreCase = true) }
                val animeCount = entertainment.count { it.type.equals("anime", ignoreCase = true) }
                Log.d(
                    "SpotinCatalog",
                    "Ent(${if (remoteEnt.isEmpty()) "fallback" else "appwrite"}): $movieCount movies, $seriesCount series, $animeCount anime | Events(${if (remoteEvents.isEmpty()) "fallback" else "appwrite"}): ${remoteEvents.size} | Promos(${if (remotePromos.isEmpty()) "fallback" else "appwrite"}): ${remotePromos.size} | News(${if (remoteNews.isEmpty()) "fallback" else "appwrite"}): ${news.size} | Sports(live): ${liveSports.size}"
                )
            }

            val payload = CatalogPayload(
                entertainment = entertainment,
                newsUpdates = news,
                nearbyItems = nearby,
                liveHighlights = highlights,
                usingFeaturedPicks = usingFallback,
                loadError = loadError,
            )
            if (!usingFallback || realEventsMerged.isNotEmpty()) {
                saveCatalogCache(payload)
            }
            payload
        }
    }

    private fun buildEntertainmentList(
        remoteItems: List<EntertainmentItem>,
    ): List<EntertainmentItem> {
        val base = if (remoteItems.isNotEmpty()) remoteItems else SpotinPreviewData.featuredEntertainment
        val hasMovies = base.any { it.type.equals("movie", ignoreCase = true) }
        if (hasMovies) return base
        // Keep news articles strictly inside news_feed; fill missing movies only with curated preview titles.
        return SpotinPreviewData.featuredEntertainment.filter { it.type == "movie" } + base
    }

    private fun buildLiveHighlights(
        sports: List<LiveHighlight>,
        entertainment: List<EntertainmentItem>,
        nearby: List<NearbyItem>,
    ): List<LiveHighlight> {
        val today = Formatting.todayIsoDate()
        return buildList {
            addAll(sports.take(4))
            entertainment
                .filter { it.releaseDate?.startsWith(today) == true }
                .take(2)
                .forEach { item ->
                    add(
                        LiveHighlight(
                            id = "hl_ent_${item.id}",
                            badge = if (item.type.equals("anime", true)) "Airing Today" else "Out Today",
                            title = item.title,
                            subtitle = item.genres.firstOrNull() ?: "Featured release",
                            isLive = true,
                            detail = DetailContent.TitleDetail(item),
                        )
                    )
                }
            nearby.take(2).forEach { spot ->
                add(
                    LiveHighlight(
                        id = "hl_near_${spot.id}",
                        badge = if (spot.isOffer) "Offer" else "Local Event",
                        title = spot.title,
                        subtitle = "${spot.city} · ${
                            if (spot.isOffer) Formatting.formatLocalCurrency(spot.minBill, spot.city) else spot.dateLabel
                        }",
                        isLive = false,
                        detail = DetailContent.NearbyDetail(spot),
                    )
                )
            }
        }.take(8)
    }

    private fun fetchPublicTableRows(
        tableId: String,
        orderField: String? = null,
        descending: Boolean = true,
    ): JSONArray {
        if (!isConfigured) return JSONArray()
        val limitQuery = URLEncoder.encode("""{"method":"limit","values":[100]}""", "UTF-8")
        val orderQuery = orderField?.let { field ->
            val method = if (descending) "orderDesc" else "orderAsc"
            "&queries[]=" + URLEncoder.encode("""{"method":"$method","attribute":"$field"}""", "UTF-8")
        }.orEmpty()
        val candidateUrls = listOf(
            "$endpoint/databases/$databaseId/tables/$tableId/rows?queries[]=$limitQuery$orderQuery",
            "$endpoint/databases/$databaseId/tables/$tableId/rows?queries[]=$limitQuery",
            "$endpoint/databases/$databaseId/collections/$tableId/documents?queries[]=$limitQuery$orderQuery",
        )

        for (url in candidateUrls) {
            try {
                val request = Request.Builder()
                    .url(url)
                    .header("X-Appwrite-Project", projectId)
                    .header("Accept", "application/json")
                    .build()

                httpClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        if (BuildConfig.DEBUG) {
                            Log.w("SpotinCatalog", "HTTP ${response.code} reading $tableId")
                        }
                        return@use
                    }
                    val body = response.body?.string() ?: return@use
                    val root = JSONObject(body)
                    return root.optJSONArray("rows")
                        ?: root.optJSONArray("documents")
                        ?: JSONArray()
                }
            } catch (e: Exception) {
                if (BuildConfig.DEBUG) {
                    Log.w("SpotinCatalog", "Error reading $tableId: ${e.message}")
                }
            }
        }
        return JSONArray()
    }

    private fun fetchEntertainmentRows(): List<EntertainmentItem> {
        val rows = fetchPublicTableRows("entertainment_items", orderField = "\$createdAt", descending = true)
        val items = mutableListOf<EntertainmentItem>()
        for (i in 0 until rows.length()) {
            val obj = rows.optJSONObject(i) ?: continue
            val id = obj.optString("\$id")
            if (id.isEmpty()) continue
            val title = obj.optString("title").trim()
            if (title.isEmpty()) continue
            val ratingValue = if (obj.has("rating") && !obj.isNull("rating")) {
                obj.optDouble("rating").takeIf { !it.isNaN() && it > 0.0 }
            } else {
                null
            }
            val genresArray = obj.optJSONArray("genres")
            val genres = buildList {
                if (genresArray != null) {
                    for (g in 0 until genresArray.length()) {
                        val name = genresArray.optString(g).trim()
                        if (name.isNotEmpty()) add(name)
                    }
                }
            }
            items.add(
                EntertainmentItem(
                    id = id,
                    title = title,
                    type = obj.optString("type", "series").lowercase(),
                    source = Formatting.friendlySourceName(obj.optString("source")),
                    posterUrl = Formatting.resolveImageUrl(obj.optString("poster_url")),
                    releaseDate = obj.optString("release_date").takeIf { it.isNotBlank() && it != "null" },
                    rating = ratingValue,
                    genres = genres,
                    synopsis = obj.optString("synopsis").takeIf { it != "null" }.orEmpty(),
                    officialUrl = obj.optString("official_url").takeIf { Formatting.isSafeHttpsUrl(it) },
                )
            )
        }
        return items
    }

    private fun fetchNewsRows(): List<NewsUpdateItem> {
        val rows = fetchPublicTableRows("news_feed", orderField = "published_at", descending = true)
        val items = mutableListOf<NewsUpdateItem>()
        for (i in 0 until rows.length()) {
            val obj = rows.optJSONObject(i) ?: continue
            val id = obj.optString("\$id")
            if (id.isEmpty()) continue
            val title = obj.optString("title").trim()
            if (title.isEmpty()) continue
            val sourceUrl = obj.optString("source_url").trim()
            if (!Formatting.isSafeHttpsUrl(sourceUrl)) continue
            items.add(
                NewsUpdateItem(
                    id = id,
                    title = title,
                    summary = obj.optString("summary").takeIf { it != "null" }.orEmpty(),
                    sourceName = Formatting.friendlySourceName(obj.optString("source_name")),
                    category = obj.optString("category", "news").lowercase(),
                    imageUrl = Formatting.resolveImageUrl(obj.optString("image_url")),
                    sourceUrl = sourceUrl,
                    publishedAt = obj.optString("published_at"),
                )
            )
        }
        return items.sortedByDescending { it.publishedAt }
    }

    private fun fetchEventRows(): List<NearbyItem> {
        val rows = fetchPublicTableRows("local_events", orderField = "start_date", descending = false)
        val items = mutableListOf<NearbyItem>()
        val seenKeys = mutableSetOf<String>()
        for (i in 0 until rows.length()) {
            val obj = rows.optJSONObject(i) ?: continue
            val id = obj.optString("\$id")
            if (id.isEmpty()) continue
            val title = obj.optString("title").trim()
            if (title.isEmpty()) continue
            val city = obj.optString("city", "Visakhapatnam")
            val startRaw = obj.optString("start_date")
            val endRaw = obj.optString("end_date").ifBlank { startRaw }
            val status = obj.optString("verification_status", "community_submitted")
            if (isEventClosedOrCancelled(title, status)) continue
            if (!isWithinUpcomingWindow(startRaw, endRaw, isSynced = obj.optString("created_by").isNullOrBlank() || obj.optString("created_by") == "null")) continue
            val dedupKey = "${title.lowercase().replace(Regex("[^a-z0-9]+"), " ").trim()}::${startRaw.take(10)}::${city.lowercase().trim()}"
            if (!seenKeys.add(dedupKey)) continue
            items.add(
                NearbyItem(
                    id = id,
                    title = title,
                    subtitle = obj.optString("venue", "Local venue"),
                    category = obj.optString("category", "Events"),
                    city = city,
                    venueOrBrand = obj.optString("venue", "Venue"),
                    dateLabel = Formatting.formatShortDate(startRaw),
                    minBill = 0.0,
                    distanceKm = 2.0 + (i % 15) * 1.1,
                    verificationStatus = status,
                    sourceUrl = obj.optString("source_url").takeIf { Formatting.isSafeHttpsUrl(it) },
                    details = obj.optString("address").takeIf { it.isNotBlank() && it != "null" }
                        ?: "Verify event timings directly with the venue before visiting.",
                    isOffer = false,
                    joinMode = if (obj.optString("join_mode").equals("approval", ignoreCase = true)) "approval" else "direct",
                    createdBy = obj.optString("created_by").takeIf { it.isNotBlank() && it != "null" },
                )
            )
        }
        return items
    }

    private fun normalizeEventCity(raw: String?, fallback: String = "Online"): String {
        val cleaned = raw?.trim().orEmpty()
        if (cleaned.isEmpty() || cleaned.equals("null", ignoreCase = true) || cleaned.equals("unknown", ignoreCase = true)) {
            return fallback
        }
        val lower = cleaned.lowercase()
        return when {
            lower.contains("bangalore") || lower.contains("bengaluru") -> "Bengaluru"
            lower.contains("hyderabad") || lower.contains("secunderabad") || lower.contains("rai durg") || lower.contains("madhapur") -> "Hyderabad"
            lower.contains("mumbai") || lower.contains("thane") -> "Mumbai"
            lower.contains("delhi") || lower.contains("gurgaon") || lower.contains("gurugram") || lower.contains("noida") || lower.contains("faridabad") -> "Delhi NCR"
            lower.contains("chennai") -> "Chennai"
            lower.contains("pune") -> "Pune"
            lower.contains("kolkata") -> "Kolkata"
            lower.contains("visakhapatnam") || lower.contains("vizag") -> "Visakhapatnam"
            lower.contains("vijayawada") -> "Vijayawada"
            lower.contains("ahmedabad") -> "Ahmedabad"
            lower.contains("kochi") -> "Kochi"
            lower.contains("jaipur") -> "Jaipur"
            else -> cleaned
        }
    }

    private fun classifyLiveEventCategory(title: String, hint: String = ""): String {
        val s = "$title $hint".lowercase()
        return when {
            Regex("\\b(anime|manga|cosplay|otaku|comic\\s*con)\\b").containsMatchIn(s) -> "Anime & Manga"
            Regex("\\b(hackathon|hack\\b|coding|developer|devfest|ai\\b|llm|cloud|python|web3|startup|tech|data|devops)\\b").containsMatchIn(s) -> "Tech & Hackathons"
            Regex("\\b(esports|gaming|valorant|bgmi|chess)\\b").containsMatchIn(s) -> "Gaming & Esports"
            Regex("\\b(stand[- ]?up|comedy|open\\s*mic|improv)\\b").containsMatchIn(s) -> "Stand-up Comedy"
            Regex("\\b(concert|music|dj\\b|live\\s*band|acoustic|jazz|rock|edm|sufi|new\\s*year|party|festival)\\b").containsMatchIn(s) -> "Music & Concerts"
            Regex("\\b(food|coffee|culinary|wine|beer|brunch|dining)\\b").containsMatchIn(s) -> "Food Festivals"
            Regex("\\b(movie|film|cinema|screening)\\b").containsMatchIn(s) -> "Movies & Screenings"
            Regex("\\b(exhibition|expo|haat|gallery|art\\b|fashion|design|book\\s*launch|book\\s*fair)\\b").containsMatchIn(s) -> "Exhibitions"
            Regex("\\b(run\\b|marathon|5k|10k|cycling|cricket|football|fitness|yoga|mobility|sports|trek)\\b").containsMatchIn(s) -> "Sports Activities"
            Regex("\\b(photo|photography|workshop|bootcamp|masterclass|summit)\\b").containsMatchIn(s) -> "Photography & Workshops"
            else -> "Community Meetups"
        }
    }

    private val closedEventStatuses = setOf(
        "cancelled", "canceled", "expired", "booking_closed", "closed", "sold_out",
    )

    private val closedEventTitleRegex = Regex(
        "\\b(sold\\s*out|booking(?:s)?\\s*closed|registration(?:s)?\\s*closed|entries\\s*closed|cancelled|canceled|event\\s*ended)\\b",
        RegexOption.IGNORE_CASE,
    )

    private fun isEventClosedOrCancelled(title: String, statusHint: String = ""): Boolean {
        val lowerStatus = statusHint.lowercase().trim()
        if (lowerStatus in closedEventStatuses || Regex("(closed|ended|expired|cancelled|canceled|sold)").containsMatchIn(lowerStatus)) {
            return true
        }
        return closedEventTitleRegex.containsMatchIn(title)
    }

    private fun isWithinUpcomingWindow(
        startRaw: String,
        endRaw: String? = null,
        isSynced: Boolean = true,
        windowDays: Int = 10,
    ): Boolean {
        val startDate = startRaw.take(10)
        if (startDate.length < 10) return false
        val endDate = endRaw?.take(10)?.takeIf { it.length == 10 } ?: startDate
        val today = Formatting.todayIsoDate()
        if (endDate < today) return false
        if (isSynced) {
            val maxDate = try {
                java.time.LocalDate.parse(today).plusDays(windowDays.toLong()).toString()
            } catch (_: Exception) {
                val cal = java.util.Calendar.getInstance()
                cal.add(java.util.Calendar.DAY_OF_YEAR, windowDays)
                java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(cal.time)
            }
            if (startDate > maxDate) return false
        }
        return true
    }

    /**
     * Pulls real upcoming events across India (strictly today through next 10 days, excluding
     * completed / sold-out / booking-closed events) from the shared Spotin Worker `/api/events`
     * (AllEvents.in + Luma) alongside Techsnap (CC BY 4.0) and direct Luma Discover fallback.
     */
    private suspend fun fetchLiveIndiaEvents(): List<NearbyItem> = coroutineScope {
        val hubs = listOf(
            Triple("Hyderabad", 17.385, 78.4867),
            Triple("Bengaluru", 12.9716, 77.5946),
            Triple("Mumbai", 19.076, 72.8777),
            Triple("Chennai", 13.0827, 80.2707),
            Triple("Delhi NCR", 28.6139, 77.209),
            Triple("Visakhapatnam", 17.6868, 83.2185),
        )

        val workerDeferred = async {
            val out = mutableListOf<NearbyItem>()
            try {
                val req = Request.Builder()
                    .url("${AppConfig.PUBLIC_APP_URL}/api/events")
                    .header("User-Agent", "Mozilla/5.0 SpotinAndroid/1.0")
                    .build()
                searchHttpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return@use
                    val arr = JSONObject(resp.body?.string().orEmpty()).optJSONArray("events") ?: return@use
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val title = obj.optString("title").trim()
                        val startRaw = obj.optString("start_date").trim()
                        val endRaw = obj.optString("end_date").ifBlank { startRaw }
                        val status = obj.optString("verification_status", "source_verified")
                        val directUrl = Formatting.sanitizeExternalUrl(obj.optString("source_url")) ?: continue
                        if (title.isEmpty() || isEventClosedOrCancelled(title, status)) continue
                        if (!isWithinUpcomingWindow(startRaw, endRaw, isSynced = true)) continue
                        val city = normalizeEventCity(obj.optString("city"), "India")
                        val venue = obj.optString("venue").takeIf { it.isNotBlank() && it != "null" } ?: city
                        out.add(
                            NearbyItem(
                                id = obj.optString("\$id", "live_api_${directUrl.hashCode().toUInt()}"),
                                title = title,
                                subtitle = venue,
                                category = obj.optString("category").ifBlank { classifyLiveEventCategory(title) },
                                city = city,
                                venueOrBrand = venue,
                                dateLabel = Formatting.formatShortDate(startRaw),
                                minBill = 0.0,
                                distanceKm = 2.0 + (i % 12) * 0.9,
                                verificationStatus = status,
                                sourceUrl = directUrl,
                                details = obj.optString("address").takeIf { it.isNotBlank() && it != "null" }
                                    ?: "Direct event listing on ${Formatting.resolveFriendlySourceLabel(null, directUrl)}.",
                                isOffer = false,
                                joinMode = "direct",
                            )
                        )
                    }
                }
            } catch (_: Exception) {
                // Fall back to direct Techsnap + Luma calls below
            }
            out
        }

        val techsnapDeferred = async {
            val out = mutableListOf<NearbyItem>()
            for ((feedUrl, isHackathon) in listOf(
                "https://techsnap.in/events/feed.json" to false,
                "https://techsnap.in/hackathons/feed.json" to true,
            )) {
                try {
                    val req = Request.Builder()
                        .url(feedUrl)
                        .header("User-Agent", "Mozilla/5.0 SpotinAndroid/1.0")
                        .build()
                    searchHttpClient.newCall(req).execute().use { resp ->
                        if (!resp.isSuccessful) return@use
                        val body = resp.body?.string().orEmpty()
                        val items = JSONObject(body).optJSONArray("items") ?: return@use
                        var added = 0
                        val limit = if (isHackathon) 25 else 50
                        for (i in 0 until items.length()) {
                            if (added >= limit) break
                            val obj = items.optJSONObject(i) ?: continue
                            val title = obj.optString("title").trim()
                            val startDate = obj.optString("start_date").trim()
                            val endDate = obj.optString("end_date").takeIf { it.isNotBlank() && it != "null" } ?: startDate
                            if (title.isEmpty()) continue
                            if (isEventClosedOrCancelled(title, obj.optString("registration_status"))) continue
                            if (!isWithinUpcomingWindow(startDate, endDate, isSynced = true)) continue
                            val directUrl = listOf(
                                obj.optString("register_url"),
                                obj.optString("apply_url"),
                                obj.optString("url"),
                            ).firstNotNullOfOrNull { Formatting.sanitizeExternalUrl(it) } ?: continue
                            val isOnline = obj.optString("mode").equals("online", ignoreCase = true)
                            val city = normalizeEventCity(obj.optString("city"), if (isOnline) "Online" else "India")
                            val venue = obj.optString("venue").takeIf { it.isNotBlank() && it != "null" }
                                ?: obj.optString("organiser").takeIf { it.isNotBlank() && it != "null" }
                                ?: if (isOnline) "Online Event" else city
                            out.add(
                                NearbyItem(
                                    id = "live_${if (isHackathon) "hack" else "ts"}_${directUrl.hashCode().toUInt()}",
                                    title = title,
                                    subtitle = venue,
                                    category = if (isHackathon) "Tech & Hackathons" else classifyLiveEventCategory(title, obj.optString("type")),
                                    city = city,
                                    venueOrBrand = venue,
                                    dateLabel = Formatting.formatShortDate(startDate),
                                    minBill = 0.0,
                                    distanceKm = if (isOnline) 0.5 else 3.0 + (added % 12) * 0.9,
                                    verificationStatus = "source_verified",
                                    sourceUrl = directUrl,
                                    details = obj.optString("address").takeIf { it.isNotBlank() && it != "null" }
                                        ?: "Direct registration via ${Formatting.resolveFriendlySourceLabel(null, directUrl)}.",
                                    isOffer = false,
                                    joinMode = "direct",
                                )
                            )
                            added++
                        }
                    }
                } catch (_: Exception) {
                    // Best-effort source
                }
            }
            out
        }

        val lumaDeferred = hubs.map { (hubCity, lat, lng) ->
            async {
                val out = mutableListOf<NearbyItem>()
                try {
                    val req = Request.Builder()
                        .url("https://api.lu.ma/discover/get-paginated-events?latitude=$lat&longitude=$lng&pagination_limit=8")
                        .header("User-Agent", "Mozilla/5.0 SpotinAndroid/1.0")
                        .build()
                    searchHttpClient.newCall(req).execute().use { resp ->
                        if (!resp.isSuccessful) return@use
                        val entries = JSONObject(resp.body?.string().orEmpty()).optJSONArray("entries") ?: return@use
                        for (i in 0 until entries.length()) {
                            val entry = entries.optJSONObject(i) ?: continue
                            if (entry.optJSONObject("ticket_info")?.optBoolean("is_sold_out") == true) continue
                            val evt = entry.optJSONObject("event") ?: continue
                            val title = evt.optString("name").trim()
                            val startAt = evt.optString("start_at").trim()
                            val endAt = evt.optString("end_at").ifBlank { startAt }
                            val slug = evt.optString("url").trim()
                            if (title.isEmpty() || slug.isEmpty()) continue
                            if (isEventClosedOrCancelled(title, evt.optString("visibility"))) continue
                            if (!isWithinUpcomingWindow(startAt, endAt, isSynced = true)) continue
                            val rawUrl = if (slug.startsWith("https://")) slug else "https://lu.ma/$slug"
                            val directUrl = Formatting.sanitizeExternalUrl(rawUrl) ?: continue
                            val geo = evt.optJSONObject("geo_address_info")
                            val isOnline = evt.optString("location_type").equals("online", ignoreCase = true)
                            val city = normalizeEventCity(geo?.optString("city"), if (isOnline) "Online" else hubCity)
                            val venue = geo?.optString("address")?.takeIf { it.isNotBlank() && it != "null" }
                                ?: geo?.optString("sublocality")?.takeIf { it.isNotBlank() && it != "null" }
                                ?: if (isOnline) "Online via Luma" else city
                            out.add(
                                NearbyItem(
                                    id = "live_luma_${evt.optString("api_id", slug)}",
                                    title = title,
                                    subtitle = venue,
                                    category = classifyLiveEventCategory(title),
                                    city = city,
                                    venueOrBrand = venue,
                                    dateLabel = Formatting.formatShortDate(startAt),
                                    minBill = 0.0,
                                    distanceKm = 2.0 + (i % 10) * 1.0,
                                    verificationStatus = "source_verified",
                                    sourceUrl = directUrl,
                                    details = geo?.optString("full_address")?.takeIf { it.isNotBlank() && it != "null" }
                                        ?: "Verified event hosted on Luma.",
                                    isOffer = false,
                                    joinMode = "direct",
                                )
                            )
                        }
                    }
                } catch (_: Exception) {
                    // Best-effort source
                }
                out
            }
        }

        val combined = mutableListOf<NearbyItem>()
        combined.addAll(workerDeferred.await())
        lumaDeferred.awaitAll().forEach { combined.addAll(it) }
        combined.addAll(techsnapDeferred.await())
        combined
    }

    private fun fetchPromotionRows(): List<NearbyItem> {
        val rows = fetchPublicTableRows("promotions")
        val items = mutableListOf<NearbyItem>()
        for (i in 0 until rows.length()) {
            val obj = rows.optJSONObject(i) ?: continue
            val id = obj.optString("\$id")
            if (id.isEmpty()) continue
            val title = obj.optString("title").trim()
            if (title.isEmpty()) continue
            val minBill = if (obj.has("min_bill") && !obj.isNull("min_bill")) {
                obj.optDouble("min_bill").takeIf { !it.isNaN() }
            } else {
                null
            }
            items.add(
                NearbyItem(
                    id = id,
                    title = title,
                    subtitle = obj.optString("brand", "Local partner"),
                    category = obj.optString("category", "Restaurant Offers"),
                    city = obj.optString("city", "Visakhapatnam"),
                    venueOrBrand = obj.optString("brand", "Partner"),
                    dateLabel = obj.optString("end_date")
                        .takeIf { it.isNotBlank() && it != "null" }
                        ?.let { "Until ${Formatting.formatShortDate(it)}" }
                        ?: "Limited time",
                    minBill = minBill,
                    distanceKm = 3.0 + (i % 14) * 1.3,
                    verificationStatus = obj.optString("verification_status", "community_reported"),
                    sourceUrl = obj.optString("source_url").takeIf { Formatting.isSafeHttpsUrl(it) },
                    details = obj.optString("benefit_details").takeIf { it != "null" }.orEmpty(),
                    isOffer = true,
                )
            )
        }
        return items
    }

    private fun fetchLiveSportsHighlights(): List<LiveHighlight> {
        val highlights = mutableListOf<LiveHighlight>()

        // Live Cricket scoreboard (India-first, all events per league)
        try {
            val req = Request.Builder()
                .url("https://site.web.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=in&lang=en")
                .build()
            httpClient.newCall(req).execute().use { res ->
                if (res.isSuccessful) {
                    val body = res.body?.string() ?: return@use
                    val leagues = JSONObject(body)
                        .optJSONArray("sports")
                        ?.optJSONObject(0)
                        ?.optJSONArray("leagues")
                        ?: JSONArray()
                    val scoredCricket = mutableListOf<Pair<Int, LiveHighlight>>()
                    val seenIds = mutableSetOf<String>()
                    for (i in 0 until leagues.length()) {
                        val league = leagues.optJSONObject(i) ?: continue
                        val leagueName = league.optString("shortName").ifBlank { league.optString("name", "Cricket") }
                        val events = league.optJSONArray("events") ?: continue
                        for (j in 0 until events.length()) {
                            val ev = events.optJSONObject(j) ?: continue
                            val evId = ev.optString("id")
                            if (evId.isBlank() || !seenIds.add(evId)) continue
                            val comps = ev.optJSONArray("competitors") ?: continue
                            if (comps.length() < 2) continue
                            val c0 = comps.optJSONObject(0) ?: continue
                            val c1 = comps.optJSONObject(1) ?: continue
                            val rawState = ev.optJSONObject("fullStatus")?.optJSONObject("type")?.optString("state")
                                ?.takeIf { it.isNotBlank() } ?: ev.optString("status")
                            val isLive = rawState.equals("in", ignoreCase = true)
                            val name0 = c0.optString("displayName", c0.optString("name"))
                            val name1 = c1.optString("displayName", c1.optString("name"))
                            val title = "$name0 vs $name1"
                            val combinedLower = "$leagueName $title".lowercase()
                            val scoreParts = listOf(c0, c1)
                                .mapNotNull { c ->
                                    val s = c.optString("score")
                                    if (s.isNotBlank()) "${c.optString("shortDisplayName", c.optString("name"))} $s" else null
                                }
                                .joinToString(" · ")
                            val summary = ev.optJSONObject("fullStatus")?.optJSONObject("type")?.optString("shortDetail")
                                ?.takeIf { it.isNotBlank() } ?: ev.optString("summary", "Cricket")
                            val score = if (scoreParts.isNotBlank()) "$summary · $scoreParts" else summary
                            val link = ev.optString("link").takeIf { Formatting.isSafeHttpsUrl(it) }
                                ?: "https://www.espncricinfo.com/live-cricket-score"

                            var priority = if (isLive) 1000 else if (rawState.equals("pre", true)) 300 else 100
                            val isDomesticIndia = listOf("a women", "vijay hazare", "ranji", "street", "u19", "duleep").any { combinedLower.contains(it) }
                            if (combinedLower.contains("india") && !isDomesticIndia) priority += 500
                            else if (combinedLower.contains("india")) priority += 200
                            if (listOf("sri lanka", "australia", "england", "south africa", "pakistan", "new zealand", "west indies", "icc", "ipl", "wpl").any { combinedLower.contains(it) }) {
                                priority += 180
                            }
                            if (listOf("logan cup", "csa 3-day", "major league 4-day", "silver league", "bhutan", "thailand").any { combinedLower.contains(it) }) {
                                priority -= 150
                            }

                            scoredCricket.add(
                                priority to LiveHighlight(
                                    id = "cric_$evId",
                                    badge = if (isLive) "Live Cricket" else "Cricket",
                                    title = title,
                                    subtitle = score,
                                    isLive = isLive,
                                    detail = DetailContent.SportDetail(
                                        id = "cric_$evId",
                                        badge = if (isLive) "Live Match" else "Cricket",
                                        title = title,
                                        subtitle = score,
                                        venue = ev.optString("location").ifBlank { leagueName },
                                        sourceName = "ESPNcricinfo",
                                        sourceUrl = link,
                                        isLive = isLive,
                                    ),
                                )
                            )
                        }
                    }
                    scoredCricket
                        .sortedByDescending { it.first }
                        .take(4)
                        .forEach { highlights.add(it.second) }
                }
            }
        } catch (_: Exception) {
            // Skip silently if offline.
        }

        // Premier League Football fixtures
        try {
            val req = Request.Builder()
                .url("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard")
                .build()
            httpClient.newCall(req).execute().use { res ->
                if (res.isSuccessful) {
                    val body = res.body?.string() ?: return@use
                    val events = JSONObject(body).optJSONArray("events") ?: JSONArray()
                    for (i in 0 until events.length()) {
                        if (highlights.size >= 4) break
                        val ev = events.optJSONObject(i) ?: continue
                        val comp = ev.optJSONArray("competitions")?.optJSONObject(0) ?: continue
                        val comps = comp.optJSONArray("competitors") ?: continue
                        if (comps.length() < 2) continue
                        val c0 = comps.optJSONObject(0) ?: continue
                        val c1 = comps.optJSONObject(1) ?: continue
                        val state = ev.optJSONObject("status")?.optJSONObject("type")?.optString("state").orEmpty()
                        val isLive = state.equals("in", ignoreCase = true)
                        val title = "${c0.optJSONObject("team")?.optString("shortDisplayName") ?: "Home"} vs ${c1.optJSONObject("team")?.optString("shortDisplayName") ?: "Away"}"
                        val date = ev.optString("date")
                        val subtitle = if (isLive) {
                            "${c0.optString("score", "0")} – ${c1.optString("score", "0")} Live"
                        } else {
                            Formatting.formatDateTime(date)
                        }
                        val link = ev.optJSONArray("links")
                            ?.optJSONObject(0)
                            ?.optString("href")
                            ?.takeIf { Formatting.isSafeHttpsUrl(it) }
                            ?: "https://www.premierleague.com/fixtures"

                        highlights.add(
                            LiveHighlight(
                                id = "soc_${ev.optString("id")}",
                                badge = if (isLive) "Live Football" else "Premier League",
                                title = title,
                                subtitle = subtitle,
                                isLive = isLive,
                                detail = DetailContent.SportDetail(
                                    id = "soc_${ev.optString("id")}",
                                    badge = if (isLive) "Live Match" else "Premier League",
                                    title = title,
                                    subtitle = subtitle,
                                    venue = comp.optJSONObject("venue")?.optString("fullName").orEmpty().ifBlank { "Stadium" },
                                    sourceName = "Premier League",
                                    sourceUrl = link,
                                    isLive = isLive,
                                ),
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            // Skip silently if offline.
        }

        return highlights
    }

    private data class SearchCacheEntry(
        val items: List<EntertainmentItem>,
        val cachedAtMs: Long,
    )

    private val searchCache = ConcurrentHashMap<String, SearchCacheEntry>()
    private val searchCacheTtlMs = 15L * 60L * 1000L

    override suspend fun searchLiveMedia(query: String): List<EntertainmentItem> {
        return searchLiveMediaStreaming(query) { }
    }

    override suspend fun searchLiveMediaStreaming(
        query: String,
        onPartial: (List<EntertainmentItem>) -> Unit,
    ): List<EntertainmentItem> = withContext(Dispatchers.IO) {
        val clean = query.trim().replace(Regex("\\s+"), " ")
        if (clean.length < 2) return@withContext emptyList()
        val cacheKey = clean.lowercase()
        val now = System.currentTimeMillis()
        searchCache[cacheKey]?.let { entry ->
            if (now - entry.cachedAtMs <= searchCacheTtlMs) {
                onPartial(entry.items)
                return@withContext entry.items
            }
        }

        val expanded = expandTransliterationQuery(clean)
        val queryLower = expanded.lowercase()
        val mutex = Mutex()
        val collected = mutableListOf<EntertainmentItem>()

        suspend fun emitBatch(batch: List<EntertainmentItem>) {
            if (batch.isEmpty()) return
            val snapshot = mutex.withLock {
                collected.addAll(batch)
                rankAndDedupeMedia(collected, queryLower).take(24)
            }
            onPartial(snapshot)
        }

        val results = coroutineScope {
            val jobs = listOf(
                async {
                    val animePrimary = searchAniList(expanded)
                    if (animePrimary.isNotEmpty()) {
                        emitBatch(animePrimary)
                    } else {
                        emitBatch(searchJikanAnime(expanded))
                    }
                },
                async { emitBatch(searchTvmaze(expanded)) },
                async { emitBatch(searchItunesMovies(expanded, "IN")) },
                async { emitBatch(searchItunesMovies(expanded, "US")) },
                async { emitBatch(searchWikipediaMedia(expanded)) },
            )
            jobs.awaitAll()
            mutex.withLock {
                rankAndDedupeMedia(collected, queryLower).take(24)
            }
        }

        if (searchCache.size > 80) {
            searchCache.entries.sortedBy { it.value.cachedAtMs }.take(20).forEach {
                searchCache.remove(it.key)
            }
        }
        searchCache[cacheKey] = SearchCacheEntry(results, System.currentTimeMillis())
        results
    }

    private fun rankAndDedupeMedia(
        items: List<EntertainmentItem>,
        queryLower: String,
    ): List<EntertainmentItem> {
        val deduped = dedupeMediaItems(items)
        return deduped.sortedByDescending { item ->
            val t = item.title.lowercase().trim()
            var score = 0
            if (t == queryLower) score += 100
            else if (t.startsWith(queryLower)) score += 60
            else if (t.contains(queryLower)) score += 35
            if (!item.posterUrl.isNullOrBlank()) score += 15
            if ((item.rating ?: 0.0) > 0.0) score += 6
            if (item.source == "itunes" || item.source == "anilist" || item.source == "tvmaze") {
                score += 4
            }
            score
        }
    }

    private fun expandTransliterationQuery(query: String): String {
        val lower = query.lowercase()
        val aliases = mapOf(
            "bahubali" to "Baahubali",
            "aot" to "Attack on Titan",
            "jjk" to "Jujutsu Kaisen",
            "mha" to "My Hero Academia",
            "ds" to "Demon Slayer",
            "op" to "One Piece",
            "kgf" to "K.G.F",
            "sankranthiki" to "Sankranthiki Vasthunam",
        )
        return aliases[lower] ?: query
    }

    private fun cleanDisplayText(raw: String?): String {
        if (raw.isNullOrBlank() || raw == "null") return ""
        return raw
            .replace(Regex("<[^>]+>"), " ")
            .replace("&amp;", "&")
            .replace("&quot;", "\"")
            .replace("&#039;", "'")
            .replace("&apos;", "'")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&nbsp;", " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    private fun inferLanguage(rawLang: String?, textHint: String = ""): String {
        val combined = "${rawLang.orEmpty()} $textHint".lowercase()
        return when {
            combined.contains("telugu") || combined == "te" -> "Telugu"
            combined.contains("tamil") || combined == "ta" -> "Tamil"
            combined.contains("hindi") || combined == "hi" -> "Hindi"
            combined.contains("malayalam") || combined == "ml" -> "Malayalam"
            combined.contains("kannada") || combined == "kn" -> "Kannada"
            combined.contains("japanese") || combined == "ja" -> "Japanese"
            combined.contains("korean") || combined == "ko" -> "Korean"
            combined.contains("english") || combined == "en" -> "English"
            !rawLang.isNullOrBlank() && rawLang != "null" -> rawLang.trim()
            else -> "Global"
        }
    }

    private fun dedupeMediaItems(items: List<EntertainmentItem>): List<EntertainmentItem> {
        val seen = mutableSetOf<String>()
        val out = mutableListOf<EntertainmentItem>()
        for (item in items) {
            val normTitle = item.title.lowercase().replace(Regex("[^a-z0-9]+"), " ").trim()
            val year = item.releaseDate?.take(4).orEmpty()
            val exactKey = "${item.type.lowercase()}::$normTitle::$year"
            val looseKey = "${item.type.lowercase()}::$normTitle"
            if (seen.contains(exactKey) || (year.isEmpty() && seen.contains(looseKey))) continue
            seen.add(exactKey)
            seen.add(looseKey)
            out.add(item)
        }
        return out
    }

    private fun searchAniList(query: String): List<EntertainmentItem> {
        return try {
            val gql = JSONObject().apply {
                put(
                    "query",
                    "query(\$s:String){Page(page:1,perPage:8){media(search:\$s,type:ANIME,isAdult:false,sort:[POPULARITY_DESC]){id title{english romaji} coverImage{large medium} startDate{year month day} averageScore genres description(asHtml:false) siteUrl}}}"
                )
                put("variables", JSONObject().put("s", query))
            }
            val body = gql.toString().toRequestBody("application/json; charset=utf-8".toMediaType())
            val req = Request.Builder()
                .url("https://graphql.anilist.co")
                .post(body)
                .header("Accept", "application/json")
                .build()
            searchHttpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val text = res.body?.string() ?: return emptyList()
                val arr = JSONObject(text)
                    .optJSONObject("data")
                    ?.optJSONObject("Page")
                    ?.optJSONArray("media")
                    ?: return emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val titleObj = obj.optJSONObject("title")
                        val title = titleObj?.optString("english")?.takeIf { it.isNotBlank() && it != "null" }
                            ?: titleObj?.optString("romaji")?.takeIf { it.isNotBlank() && it != "null" }
                            ?: continue
                        val start = obj.optJSONObject("startDate")
                        val year = start?.optInt("year", 0) ?: 0
                        val month = start?.optInt("month", 1)?.coerceIn(1, 12) ?: 1
                        val day = start?.optInt("day", 1)?.coerceIn(1, 28) ?: 1
                        val dateStr = if (year > 0) String.format("%04d-%02d-%02d", year, month, day) else null
                        val avg = obj.optInt("averageScore", 0)
                        val genresArr = obj.optJSONArray("genres")
                        val genres = buildList {
                            add("Anime")
                            if (genresArr != null) {
                                for (g in 0 until genresArr.length()) {
                                    val gn = genresArr.optString(g).trim()
                                    if (gn.isNotEmpty() && size < 4) add(gn)
                                }
                            }
                        }
                        val cover = obj.optJSONObject("coverImage")
                        val poster = cover?.optString("large")?.takeIf { Formatting.isSafeHttpsUrl(it) }
                            ?: cover?.optString("medium")?.takeIf { Formatting.isSafeHttpsUrl(it) }
                        add(
                            EntertainmentItem(
                                id = "live_anilist_${obj.optInt("id")}",
                                title = title,
                                type = "anime",
                                source = "anilist",
                                posterUrl = poster,
                                releaseDate = dateStr,
                                rating = if (avg > 0) Math.round(avg / 10.0 * 10.0) / 10.0 else null,
                                genres = genres,
                                synopsis = cleanDisplayText(obj.optString("description")).take(420),
                                officialUrl = obj.optString("siteUrl").takeIf { Formatting.isSafeHttpsUrl(it) },
                                language = "Japanese",
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun searchJikanAnime(query: String): List<EntertainmentItem> {
        return try {
            val encoded = URLEncoder.encode(query, "UTF-8")
            val req = Request.Builder()
                .url("https://api.jikan.moe/v4/anime?q=$encoded&limit=6&sfw=true")
                .header("Accept", "application/json")
                .build()
            searchHttpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val text = res.body?.string() ?: return emptyList()
                val arr = JSONObject(text).optJSONArray("data") ?: return emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val title = obj.optString("title_english").takeIf { it.isNotBlank() && it != "null" }
                            ?: obj.optString("title").takeIf { it.isNotBlank() && it != "null" }
                            ?: continue
                        val score = if (!obj.isNull("score")) obj.optDouble("score").takeIf { !it.isNaN() && it > 0.0 } else null
                        val poster = obj.optJSONObject("images")
                            ?.optJSONObject("jpg")
                            ?.optString("large_image_url")
                            ?.takeIf { Formatting.isSafeHttpsUrl(it) }
                        val airedFrom = obj.optJSONObject("aired")?.optString("from")?.take(10)?.takeIf { it.length == 10 }
                        val genresArr = obj.optJSONArray("genres")
                        val genres = buildList {
                            add("Anime")
                            if (genresArr != null) {
                                for (g in 0 until genresArr.length()) {
                                    val gn = genresArr.optJSONObject(g)?.optString("name")?.trim().orEmpty()
                                    if (gn.isNotEmpty() && size < 4) add(gn)
                                }
                            }
                        }
                        add(
                            EntertainmentItem(
                                id = "live_jikan_${obj.optInt("mal_id")}",
                                title = title,
                                type = "anime",
                                source = "jikan",
                                posterUrl = poster,
                                releaseDate = airedFrom,
                                rating = score,
                                genres = genres,
                                synopsis = cleanDisplayText(obj.optString("synopsis")).take(420),
                                officialUrl = obj.optString("url").takeIf { Formatting.isSafeHttpsUrl(it) },
                                language = "Japanese",
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun searchTvmaze(query: String): List<EntertainmentItem> {
        return try {
            val encoded = URLEncoder.encode(query, "UTF-8")
            val req = Request.Builder()
                .url("https://api.tvmaze.com/search/shows?q=$encoded")
                .header("Accept", "application/json")
                .build()
            searchHttpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val text = res.body?.string() ?: return emptyList()
                val arr = JSONArray(text)
                buildList {
                    for (i in 0 until minOf(arr.length(), 8)) {
                        val show = arr.optJSONObject(i)?.optJSONObject("show") ?: continue
                        val title = show.optString("name").trim()
                        if (title.isEmpty()) continue
                        val rawLang = show.optString("language")
                        val genresArr = show.optJSONArray("genres")
                        val genres = buildList {
                            add("Series")
                            if (genresArr != null) {
                                for (g in 0 until genresArr.length()) {
                                    val gn = genresArr.optString(g).trim()
                                    if (gn.isNotEmpty() && size < 4) add(gn)
                                }
                            }
                        }
                        val ratingObj = show.optJSONObject("rating")
                        val avg = if (ratingObj != null && !ratingObj.isNull("average")) {
                            ratingObj.optDouble("average").takeIf { !it.isNaN() && it > 0.0 }
                        } else null
                        val imgObj = show.optJSONObject("image")
                        val poster = imgObj?.optString("original")?.takeIf { Formatting.isSafeHttpsUrl(it) }
                            ?: imgObj?.optString("medium")?.takeIf { Formatting.isSafeHttpsUrl(it) }
                        add(
                            EntertainmentItem(
                                id = "live_tvmaze_${show.optInt("id")}",
                                title = title,
                                type = "series",
                                source = "tvmaze",
                                posterUrl = poster,
                                releaseDate = show.optString("premiered").takeIf { it.isNotBlank() && it != "null" },
                                rating = avg,
                                genres = genres,
                                synopsis = cleanDisplayText(show.optString("summary")).take(420),
                                officialUrl = show.optString("officialSite").takeIf { Formatting.isSafeHttpsUrl(it) }
                                    ?: show.optString("url").takeIf { Formatting.isSafeHttpsUrl(it) },
                                language = inferLanguage(rawLang, title),
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun searchItunesMovies(query: String, country: String = "IN"): List<EntertainmentItem> {
        return try {
            val encoded = URLEncoder.encode(query, "UTF-8")
            val req = Request.Builder()
                .url("https://itunes.apple.com/search?term=$encoded&entity=movie&country=$country&limit=8")
                .header("Accept", "application/json")
                .build()
            searchHttpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val text = res.body?.string() ?: return emptyList()
                val arr = JSONObject(text).optJSONArray("results") ?: return emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val title = obj.optString("trackName").trim()
                        if (title.isEmpty()) continue
                        val rawArt = obj.optString("artworkUrl100")
                            .replace("100x100bb", "600x600bb")
                            .takeIf { Formatting.isSafeHttpsUrl(it) }
                        val desc = cleanDisplayText(
                            obj.optString("longDescription").takeIf { it.isNotBlank() && it != "null" }
                                ?: obj.optString("shortDescription")
                        )
                        val primaryGenre = obj.optString("primaryGenreName").takeIf { it.isNotBlank() && it != "null" }
                        val genres = buildList {
                            add("Movies")
                            if (primaryGenre != null && !primaryGenre.equals("Movies", ignoreCase = true)) {
                                add(primaryGenre)
                            }
                        }
                        add(
                            EntertainmentItem(
                                id = "live_itunes_${obj.optLong("trackId")}",
                                title = title,
                                type = "movie",
                                source = "itunes",
                                posterUrl = rawArt,
                                releaseDate = obj.optString("releaseDate").take(10).takeIf { it.length == 10 },
                                rating = null,
                                genres = genres,
                                synopsis = desc.take(420),
                                officialUrl = obj.optString("trackViewUrl").takeIf { Formatting.isSafeHttpsUrl(it) },
                                language = inferLanguage(primaryGenre, "$title $desc"),
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun searchWikipediaMedia(query: String): List<EntertainmentItem> {
        return try {
            val encoded = URLEncoder.encode(query, "UTF-8")
            val req = Request.Builder()
                .url(
                    "https://en.wikipedia.org/w/api.php?action=query&generator=search" +
                        "&gsrsearch=$encoded&gsrnamespace=0&gsrlimit=8" +
                        "&prop=pageimages|extracts|info|description&inprop=url" +
                        "&piprop=thumbnail|original&pithumbsize=500&pilicense=any" +
                        "&exintro=1&explaintext=1&exsentences=3&format=json"
                )
                .header("Accept", "application/json")
                .header("User-Agent", "Spotin/1.0")
                .build()
            val nonMediaRegex = Regex(
                "\\b(actor|actress|singer|composer|musician|politician|cricketer|director|cinematographer|filmmaker|screenwriter|writer|producer|editor|choreographer|footballer|athlete|album|song|soundtrack|village|city|town|district|company|university|temple)\\b",
                RegexOption.IGNORE_CASE,
            )
            val mediaRegex = Regex(
                "\\b(film|movie|motion picture|television series|tv series|web series|streaming series|miniseries|drama series|comedy series|animated series|anime|documentary)\\b",
                RegexOption.IGNORE_CASE,
            )
            val yearRegex = Regex("\\b(19|20)\\d{2}\\b")
            searchHttpClient.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val text = res.body?.string() ?: return emptyList()
                val pagesObj = JSONObject(text).optJSONObject("query")?.optJSONObject("pages") ?: return emptyList()
                val pages = buildList {
                    val keys = pagesObj.keys()
                    while (keys.hasNext()) {
                        pagesObj.optJSONObject(keys.next())?.let { add(it) }
                    }
                }.sortedBy { it.optInt("index", 99) }

                buildList {
                    for (page in pages) {
                        val rawTitle = page.optString("title").trim()
                        if (rawTitle.isEmpty() || rawTitle.startsWith("List of ", ignoreCase = true)) continue
                        if (Regex("\\bseason\\s+\\d+$", RegexOption.IGNORE_CASE).containsMatchIn(rawTitle)) continue
                        val desc = page.optString("description").trim()
                        val extract = cleanDisplayText(page.optString("extract"))
                        if (desc.isNotEmpty() && nonMediaRegex.containsMatchIn(desc)) continue
                        if (!mediaRegex.containsMatchIn(desc) && !mediaRegex.containsMatchIn(extract.take(240))) continue

                        val combinedMeta = "$desc ${extract.take(240)}".lowercase()
                        val type = when {
                            combinedMeta.contains("anime") -> "anime"
                            Regex("\\b(television series|tv series|web series|streaming series|miniseries|drama series|comedy series|animated series)\\b").containsMatchIn(combinedMeta) -> "series"
                            else -> "movie"
                        }
                        val cleanTitle = rawTitle.replace(
                            Regex("\\s*\\((?:\\d{4}\\s+)?(?:film|movie|tv series|television series|web series|miniseries|anime)\\)$", RegexOption.IGNORE_CASE),
                            "",
                        ).trim().ifEmpty { rawTitle }
                        val year = yearRegex.find("$desc $extract")?.value
                        val lang = inferLanguage(null, "$cleanTitle $desc $extract $query")
                        val thumb = (
                            page.optJSONObject("thumbnail")?.optString("source")
                                ?.takeIf { Formatting.isSafeHttpsUrl(it) }
                                ?: page.optJSONObject("original")?.optString("source")
                                    ?.takeIf { Formatting.isSafeHttpsUrl(it) }
                        )
                        val url = page.optString("fullurl").takeIf { Formatting.isSafeHttpsUrl(it) }
                        val genres = buildList {
                            add(type.replaceFirstChar { it.uppercase() })
                            if (lang != "English") add(lang)
                        }
                        add(
                            EntertainmentItem(
                                id = "live_ref_${page.optInt("pageid")}",
                                title = cleanTitle,
                                type = type,
                                source = "Wikipedia",
                                posterUrl = thumb,
                                releaseDate = year?.let { "$it-01-01" },
                                rating = null,
                                genres = genres,
                                synopsis = extract.ifEmpty { desc }.take(420),
                                officialUrl = url,
                                language = lang,
                                region = if (desc.contains("Indian", ignoreCase = true)) "IN" else null,
                            )
                        )
                        if (size >= 6) break
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    suspend fun fetchRegionalSuggestions(languageCode: String): List<EntertainmentItem> {
        val term = when (languageCode.trim().lowercase()) {
            "te" -> "Telugu movie"
            "ta" -> "Tamil movie"
            "hi" -> "Hindi Bollywood"
            "ml" -> "Malayalam movie"
            "kn" -> "Kannada movie"
            else -> return emptyList()
        }
        return searchLiveMedia(term).map { item ->
            if (item.language.isNullOrBlank()) {
                val langLabel = when (languageCode.trim().lowercase()) {
                    "te" -> "Telugu"
                    "ta" -> "Tamil"
                    "hi" -> "Hindi"
                    "ml" -> "Malayalam"
                    "kn" -> "Kannada"
                    else -> "English"
                }
                item.copy(language = langLabel, region = "IN")
            } else {
                item.copy(region = item.region ?: "IN")
            }
        }
    }

    private val privateEventStore = mutableListOf<NearbyItem>()

    fun createEvent(
        title: String,
        category: String,
        city: String,
        state: String? = null,
        venue: String,
        dateLabel: String,
        organizerType: String,
        organizerName: String,
        isPrivate: Boolean,
        joinMode: String = "direct",
        isFree: Boolean,
        entryFee: Double,
        maxGuests: Int?,
        whatToBring: String?,
        sourceUrl: String? = null,
    ): NearbyItem {
        val cleanTitle = title.trim().take(200)
        val cleanCity = city.trim().ifEmpty { "Visakhapatnam" }
        val cleanState = state?.trim()?.takeIf { it.isNotEmpty() }
        val cleanVenue = venue.trim().ifEmpty { "Local Venue" }
        val cleanOrg = organizerName.trim().ifEmpty { "$organizerType · $cleanVenue" }
        val normalizedJoinMode = if (joinMode.equals("approval", ignoreCase = true)) "approval" else "direct"
        val inviteCode = if (isPrivate) Formatting.generateInviteCode() else null
        val created = NearbyItem(
            id = if (isPrivate) "priv_evt_${System.currentTimeMillis()}" else "local_evt_${System.currentTimeMillis()}",
            title = cleanTitle,
            subtitle = "$cleanVenue · $cleanOrg",
            category = category,
            city = cleanCity,
            state = cleanState,
            venueOrBrand = cleanVenue,
            dateLabel = dateLabel.trim().ifEmpty { "Upcoming" },
            minBill = if (isFree) 0.0 else entryFee.coerceAtLeast(0.0),
            distanceKm = 0.5,
            verificationStatus = if (isPrivate) "community_confirmed" else "community_reported",
            sourceUrl = Formatting.sanitizeExternalUrl(sourceUrl),
            details = if (isPrivate) {
                "Private gathering hosted by $cleanOrg ($organizerType). Visible only to invitees."
            } else {
                "$category hosted by $cleanOrg ($organizerType). Verify timing directly with the host."
            },
            isOffer = false,
            isVerifiedHost = false,
            baseGoingCount = 1,
            visibility = if (isPrivate) "private" else "public",
            joinMode = normalizedJoinMode,
            inviteCode = inviteCode,
            organizerType = organizerType,
            organizerName = cleanOrg,
            maxGuests = maxGuests,
            whatToBring = whatToBring?.trim()?.takeIf { it.isNotEmpty() },
            createdBy = "local_user",
        )
        if (isPrivate) {
            privateEventStore.add(0, created)
        }
        return created
    }

    fun updateEvent(
        eventId: String,
        title: String,
        city: String,
        venue: String,
        dateLabel: String,
        joinMode: String? = null,
    ): NearbyItem? {
        val cleanTitle = title.trim().take(200)
        val cleanCity = city.trim()
        val cleanVenue = venue.trim()
        val idx = privateEventStore.indexOfFirst { it.id == eventId }
        if (idx >= 0) {
            val current = privateEventStore[idx]
            val updated = current.copy(
                title = cleanTitle.ifEmpty { current.title },
                city = cleanCity.ifEmpty { current.city },
                venueOrBrand = cleanVenue.ifEmpty { current.venueOrBrand },
                dateLabel = dateLabel.trim().ifEmpty { current.dateLabel },
                joinMode = if (joinMode == "approval" || joinMode == "direct") joinMode else current.joinMode,
                subtitle = "${cleanVenue.ifEmpty { current.venueOrBrand }} · ${current.organizerName ?: current.organizerType ?: "Host"}",
            )
            privateEventStore[idx] = updated
            return updated
        }
        return null
    }

    fun deleteEvent(eventId: String): Boolean {
        return privateEventStore.removeAll { it.id == eventId }
    }

    fun findPrivateEventByInviteCode(code: String): NearbyItem? {
        val normalized = code.trim().uppercase()
        if (normalized.isEmpty()) return null
        return privateEventStore.firstOrNull {
            it.inviteCode?.trim()?.uppercase() == normalized
        }
    }

    // --- Live Appwrite TablesDB REST writes (authenticated via X-Appwrite-Session) ---

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val hostedEventsPrefs by lazy {
        appContext?.getSharedPreferences("spotin_hosted_events", android.content.Context.MODE_PRIVATE)
    }

    fun isLocalEventId(eventId: String): Boolean =
        eventId.startsWith("local_") ||
            eventId.startsWith("priv_") ||
            eventId.startsWith("evt_") ||
            eventId.startsWith("seed_")

    fun getHostedEventIds(userId: String): Set<String> {
        if (userId.isBlank() || userId == "local_user") return emptySet()
        return hostedEventsPrefs?.getStringSet("hosted_$userId", emptySet()).orEmpty().toSet()
    }

    fun rememberHostedEventId(userId: String, eventId: String) {
        if (userId.isBlank() || userId == "local_user" || eventId.isBlank()) return
        val next = getHostedEventIds(userId) + eventId
        hostedEventsPrefs?.edit()?.putStringSet("hosted_$userId", next)?.apply()
    }

    fun forgetHostedEventId(userId: String, eventId: String) {
        if (userId.isBlank() || userId == "local_user" || eventId.isBlank()) return
        val next = getHostedEventIds(userId) - eventId
        hostedEventsPrefs?.edit()?.putStringSet("hosted_$userId", next)?.apply()
    }

    private fun isoNowUtc(): String {
        val sdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US)
        sdf.timeZone = java.util.TimeZone.getTimeZone("UTC")
        return sdf.format(java.util.Date())
    }

    private fun parseDateLabelToIso(label: String): String {
        val trimmed = label.trim()
        val utcSdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US).apply {
            timeZone = java.util.TimeZone.getTimeZone("UTC")
        }
        val cal = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata"))
        val lower = trimmed.lowercase(java.util.Locale.US)
        if (lower.contains("tomorrow")) {
            cal.add(java.util.Calendar.DAY_OF_YEAR, 1)
            cal.set(java.util.Calendar.HOUR_OF_DAY, 18)
            cal.set(java.util.Calendar.MINUTE, 0)
            cal.set(java.util.Calendar.SECOND, 0)
            return utcSdf.format(cal.time)
        }
        if (lower.contains("today") || lower.contains("tonight")) {
            cal.add(java.util.Calendar.HOUR_OF_DAY, 2)
            return utcSdf.format(cal.time)
        }
        if (Regex("^\\d{4}-\\d{2}-\\d{2}T").containsMatchIn(trimmed)) {
            return trimmed
        }
        if (Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(trimmed)) {
            return "${trimmed}T12:30:00.000Z"
        }
        val patterns = listOf("yyyy-MM-dd HH:mm", "MMM d, yyyy", "MMM d", "d MMM yyyy", "d MMM")
        for (p in patterns) {
            try {
                val parser = java.text.SimpleDateFormat(p, java.util.Locale.US)
                parser.isLenient = true
                val parsed = parser.parse(trimmed)
                if (parsed != null) {
                    val outCal = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata"))
                    outCal.time = parsed
                    if (!p.contains("yyyy")) {
                        val nowYear = java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)
                        outCal.set(java.util.Calendar.YEAR, nowYear)
                    }
                    if (!p.contains("HH")) {
                        outCal.set(java.util.Calendar.HOUR_OF_DAY, 18)
                        outCal.set(java.util.Calendar.MINUTE, 0)
                    }
                    return utcSdf.format(outCal.time)
                }
            } catch (_: Exception) {
                // Try next pattern
            }
        }
        cal.add(java.util.Calendar.HOUR_OF_DAY, 2)
        return utcSdf.format(cal.time)
    }

    private fun extractAppwriteMessage(raw: String?, fallback: String): String {
        if (raw.isNullOrBlank()) return fallback
        return try {
            JSONObject(raw).optString("message").takeIf { it.isNotBlank() } ?: fallback
        } catch (_: Exception) {
            fallback
        }
    }

    private fun formatShortCreatedLabel(isoRaw: String?): String {
        if (isoRaw.isNullOrBlank()) return "Just now"
        return try {
            val sdf = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }
            val parsed = sdf.parse(isoRaw.take(19)) ?: return "Just now"
            java.text.SimpleDateFormat("MMM d · h:mm a", java.util.Locale.getDefault()).format(parsed)
        } catch (_: Exception) {
            "Just now"
        }
    }

    private fun buildOwnerPermissionsArray(userId: String, includeReadAny: Boolean = true): JSONArray {
        return JSONArray().apply {
            if (includeReadAny) put("read(\"any\")")
            put("update(\"user:$userId\")")
            put("delete(\"user:$userId\")")
        }
    }

    private fun buildMemberPermissionsArray(memberUserId: String, hostUserId: String?): JSONArray {
        return JSONArray().apply {
            put("read(\"any\")")
            put("update(\"user:$memberUserId\")")
            put("delete(\"user:$memberUserId\")")
            if (!hostUserId.isNullOrBlank() && hostUserId != memberUserId && hostUserId != "local_user") {
                put("update(\"user:$hostUserId\")")
                put("delete(\"user:$hostUserId\")")
            }
        }
    }

    private fun buildMessagePermissionsArray(authorUserId: String, hostUserId: String?): JSONArray {
        return JSONArray().apply {
            put("read(\"any\")")
            put("delete(\"user:$authorUserId\")")
            if (!hostUserId.isNullOrBlank() && hostUserId != authorUserId && hostUserId != "local_user") {
                put("delete(\"user:$hostUserId\")")
            }
        }
    }

    private fun executeAuthedTableRequest(
        method: String,
        url: String,
        sessionSecret: String?,
        bodyJson: JSONObject? = null,
    ): Pair<Int, String> {
        val builder = Request.Builder()
            .url(url)
            .header("X-Appwrite-Project", projectId)
            .header("Accept", "application/json")
        if (!sessionSecret.isNullOrBlank()) {
            builder.header("X-Appwrite-Session", sessionSecret)
        }
        when (method) {
            "POST" -> {
                builder.header("Content-Type", "application/json")
                builder.post((bodyJson?.toString() ?: "{}").toRequestBody(jsonMediaType))
            }
            "PATCH" -> {
                builder.header("Content-Type", "application/json")
                builder.patch((bodyJson?.toString() ?: "{}").toRequestBody(jsonMediaType))
            }
            "DELETE" -> builder.delete()
            else -> builder.get()
        }
        httpClient.newCall(builder.build()).execute().use { res ->
            return res.code to (res.body?.string().orEmpty())
        }
    }

    private fun isMissingTableOrAttr(raw: String, code: Int): Boolean =
        code == 404 || Regex("not found|could not be found|collection|table", RegexOption.IGNORE_CASE).containsMatchIn(raw)

    suspend fun createPublicEventRemote(
        title: String,
        category: String,
        city: String,
        state: String?,
        venue: String,
        dateLabel: String,
        organizerType: String,
        organizerName: String,
        joinMode: String,
        isFree: Boolean,
        entryFee: Double,
        maxGuests: Int?,
        whatToBring: String?,
        sourceUrl: String?,
        userId: String,
        sessionSecret: String,
    ): NearbyItem = withContext(Dispatchers.IO) {
        if (!isConfigured) {
            throw IllegalStateException("Live event publishing is not configured in this build.")
        }
        val cleanTitle = title.trim().take(200)
        val cleanCity = city.trim().ifEmpty { "Visakhapatnam" }
        val cleanVenue = venue.trim().ifEmpty { "Local Venue" }
        val cleanOrg = organizerName.trim().ifEmpty { "$organizerType · $cleanVenue" }
        val normalizedJoinMode = if (joinMode.equals("approval", ignoreCase = true)) "approval" else "direct"
        val cleanSourceUrl = Formatting.sanitizeExternalUrl(sourceUrl)
        val startIso = parseDateLabelToIso(dateLabel)
        val nowIso = isoNowUtc()

        val dataObj = JSONObject()
            .put("title", cleanTitle)
            .put("category", category.take(64))
            .put("city", cleanCity.take(128))
            .put("venue", cleanVenue.take(255))
            .put("start_date", startIso)
            .put("verification_status", "community_submitted")
            .put("last_checked_at", nowIso)
            .put("join_mode", normalizedJoinMode)
        if (!cleanSourceUrl.isNullOrBlank()) {
            dataObj.put("source_url", cleanSourceUrl)
        }

        val payload = JSONObject()
            .put("rowId", "unique()")
            .put("data", dataObj)
            .put("permissions", buildOwnerPermissionsArray(userId))

        val url = "$endpoint/databases/$databaseId/tables/local_events/rows"
        var (code, raw) = executeAuthedTableRequest("POST", url, sessionSecret, payload)
        if (code !in 200..299 && Regex("unknown attribute|join_mode", RegexOption.IGNORE_CASE).containsMatchIn(raw)) {
            dataObj.remove("join_mode")
            payload.put("data", dataObj)
            val retry = executeAuthedTableRequest("POST", url, sessionSecret, payload)
            code = retry.first
            raw = retry.second
        }
        if (code !in 200..299) {
            val detail = extractAppwriteMessage(raw, "Permission denied or network error (HTTP $code).")
            throw IllegalStateException("Could not publish event live ($detail). Please sign in again and retry.")
        }
        val row = JSONObject(raw)
        val rowId = row.optString("\$id").ifBlank { throw IllegalStateException("Server did not return an event ID.") }
        rememberHostedEventId(userId, rowId)
        NearbyItem(
            id = rowId,
            title = cleanTitle,
            subtitle = "$cleanVenue · $cleanOrg",
            category = category,
            city = cleanCity,
            state = state?.trim()?.takeIf { it.isNotEmpty() },
            venueOrBrand = cleanVenue,
            dateLabel = dateLabel.trim().ifEmpty { Formatting.formatShortDate(startIso) },
            minBill = if (isFree) 0.0 else entryFee.coerceAtLeast(0.0),
            distanceKm = 0.5,
            verificationStatus = "community_submitted",
            sourceUrl = cleanSourceUrl,
            details = "$category hosted by $cleanOrg ($organizerType). Verify timing directly with the host.",
            isOffer = false,
            isVerifiedHost = false,
            baseGoingCount = 1,
            visibility = "public",
            joinMode = normalizedJoinMode,
            organizerType = organizerType,
            organizerName = cleanOrg,
            maxGuests = maxGuests,
            whatToBring = whatToBring?.trim()?.takeIf { it.isNotEmpty() },
            createdBy = userId,
        )
    }

    suspend fun updatePublicEventRemote(
        eventId: String,
        title: String,
        city: String,
        venue: String,
        dateLabel: String,
        joinMode: String,
        sessionSecret: String,
    ) = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(eventId)) return@withContext
        val dataObj = JSONObject()
            .put("title", title.trim().take(200))
            .put("city", city.trim().take(128))
            .put("venue", venue.trim().take(255))
            .put("start_date", parseDateLabelToIso(dateLabel))
            .put("last_checked_at", isoNowUtc())
            .put("join_mode", if (joinMode.equals("approval", ignoreCase = true)) "approval" else "direct")
        val url = "$endpoint/databases/$databaseId/tables/local_events/rows/${URLEncoder.encode(eventId, "UTF-8")}"
        var (code, raw) = executeAuthedTableRequest("PATCH", url, sessionSecret, JSONObject().put("data", dataObj))
        if (code !in 200..299 && Regex("unknown attribute|join_mode", RegexOption.IGNORE_CASE).containsMatchIn(raw)) {
            dataObj.remove("join_mode")
            val retry = executeAuthedTableRequest("PATCH", url, sessionSecret, JSONObject().put("data", dataObj))
            code = retry.first
            raw = retry.second
        }
        if (code !in 200..299) {
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not update event (HTTP $code)."))
        }
    }

    suspend fun deletePublicEventRemote(
        eventId: String,
        userId: String,
        sessionSecret: String,
    ) = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(eventId)) return@withContext
        val url = "$endpoint/databases/$databaseId/tables/local_events/rows/${URLEncoder.encode(eventId, "UTF-8")}"
        val (code, raw) = executeAuthedTableRequest("DELETE", url, sessionSecret)
        if (code !in 200..299 && code != 404) {
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not delete event (HTTP $code)."))
        }
        forgetHostedEventId(userId, eventId)
    }

    suspend fun fetchEventMembersRemote(
        eventId: String,
        sessionSecret: String? = null,
    ): List<EventMember>? = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(eventId)) return@withContext null
        val eqQuery = URLEncoder.encode(
            JSONObject().put("method", "equal").put("attribute", "event_id").put("values", JSONArray().put(eventId)).toString(),
            "UTF-8",
        )
        val limitQuery = URLEncoder.encode("""{"method":"limit","values":[100]}""", "UTF-8")
        val orderQuery = URLEncoder.encode("""{"method":"orderAsc","attribute":"created_at"}""", "UTF-8")
        val url = "$endpoint/databases/$databaseId/tables/event_members/rows?queries[]=$eqQuery&queries[]=$limitQuery&queries[]=$orderQuery"
        try {
            val (code, raw) = executeAuthedTableRequest("GET", url, sessionSecret)
            if (code !in 200..299) return@withContext null
            val rows = JSONObject(raw).optJSONArray("rows") ?: JSONArray()
            buildList {
                for (i in 0 until rows.length()) {
                    val o = rows.optJSONObject(i) ?: continue
                    val id = o.optString("\$id")
                    if (id.isEmpty()) continue
                    add(
                        EventMember(
                            id = id,
                            eventId = o.optString("event_id", eventId),
                            userId = o.optString("user_id"),
                            displayName = o.optString("display_name", "Spotin Member"),
                            status = o.optString("status", "approved"),
                            createdLabel = formatShortCreatedLabel(o.optString("created_at")),
                        ),
                    )
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    suspend fun joinOrRequestEventRemote(
        event: NearbyItem,
        userId: String,
        displayName: String,
        sessionSecret: String,
    ): EventMember? = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(event.id)) return@withContext null
        val targetStatus = if (event.joinMode.equals("approval", ignoreCase = true)) "pending" else "approved"
        val nowIso = isoNowUtc()
        val cleanName = displayName.trim().ifBlank { "Spotin Member" }.take(120)

        // Check if membership row already exists
        val eqEvent = URLEncoder.encode(
            JSONObject().put("method", "equal").put("attribute", "event_id").put("values", JSONArray().put(event.id)).toString(),
            "UTF-8",
        )
        val eqUser = URLEncoder.encode(
            JSONObject().put("method", "equal").put("attribute", "user_id").put("values", JSONArray().put(userId)).toString(),
            "UTF-8",
        )
        val limitOne = URLEncoder.encode("""{"method":"limit","values":[1]}""", "UTF-8")
        val listUrl = "$endpoint/databases/$databaseId/tables/event_members/rows?queries[]=$eqEvent&queries[]=$eqUser&queries[]=$limitOne"
        val (listCode, listRaw) = executeAuthedTableRequest("GET", listUrl, sessionSecret)
        if (listCode !in 200..299 && isMissingTableOrAttr(listRaw, listCode)) {
            return@withContext null
        }
        if (listCode in 200..299) {
            val existing = JSONObject(listRaw).optJSONArray("rows")?.optJSONObject(0)
            if (existing != null) {
                val exId = existing.optString("\$id")
                val exStatus = existing.optString("status")
                if (exStatus == "approved" || exStatus == "pending") {
                    return@withContext EventMember(
                        id = exId,
                        eventId = event.id,
                        userId = userId,
                        displayName = existing.optString("display_name", cleanName),
                        status = exStatus,
                        createdLabel = formatShortCreatedLabel(existing.optString("created_at")),
                    )
                }
                val patchUrl = "$endpoint/databases/$databaseId/tables/event_members/rows/${URLEncoder.encode(exId, "UTF-8")}"
                val patchBody = JSONObject().put(
                    "data",
                    JSONObject().put("status", targetStatus).put("updated_at", nowIso),
                )
                val (pCode, pRaw) = executeAuthedTableRequest("PATCH", patchUrl, sessionSecret, patchBody)
                if (pCode !in 200..299) {
                    throw IllegalStateException(extractAppwriteMessage(pRaw, "Could not update join request."))
                }
                return@withContext EventMember(
                    id = exId,
                    eventId = event.id,
                    userId = userId,
                    displayName = cleanName,
                    status = targetStatus,
                    createdLabel = "Just now",
                )
            }
        }

        val createUrl = "$endpoint/databases/$databaseId/tables/event_members/rows"
        val createBody = JSONObject()
            .put("rowId", "unique()")
            .put(
                "data",
                JSONObject()
                    .put("event_id", event.id)
                    .put("user_id", userId)
                    .put("display_name", cleanName)
                    .put("status", targetStatus)
                    .put("created_at", nowIso)
                    .put("updated_at", nowIso),
            )
            .put("permissions", buildMemberPermissionsArray(userId, event.createdBy))
        val (code, raw) = executeAuthedTableRequest("POST", createUrl, sessionSecret, createBody)
        if (code !in 200..299) {
            if (isMissingTableOrAttr(raw, code)) return@withContext null
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not join event right now."))
        }
        val row = JSONObject(raw)
        EventMember(
            id = row.optString("\$id"),
            eventId = event.id,
            userId = userId,
            displayName = cleanName,
            status = targetStatus,
            createdLabel = "Just now",
        )
    }

    suspend fun updateMemberStatusRemote(
        memberId: String,
        status: String,
        sessionSecret: String,
    ) = withContext(Dispatchers.IO) {
        if (!isConfigured || memberId.startsWith("mem_")) return@withContext
        val url = "$endpoint/databases/$databaseId/tables/event_members/rows/${URLEncoder.encode(memberId, "UTF-8")}"
        val body = JSONObject().put(
            "data",
            JSONObject().put("status", status).put("updated_at", isoNowUtc()),
        )
        val (code, raw) = executeAuthedTableRequest("PATCH", url, sessionSecret, body)
        if (code !in 200..299) {
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not update member status."))
        }
    }

    suspend fun fetchEventMessagesRemote(
        eventId: String,
        sessionSecret: String? = null,
    ): List<EventMessage>? = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(eventId)) return@withContext null
        val eqQuery = URLEncoder.encode(
            JSONObject().put("method", "equal").put("attribute", "event_id").put("values", JSONArray().put(eventId)).toString(),
            "UTF-8",
        )
        val limitQuery = URLEncoder.encode("""{"method":"limit","values":[100]}""", "UTF-8")
        val orderQuery = URLEncoder.encode("""{"method":"orderAsc","attribute":"created_at"}""", "UTF-8")
        val url = "$endpoint/databases/$databaseId/tables/event_messages/rows?queries[]=$eqQuery&queries[]=$limitQuery&queries[]=$orderQuery"
        try {
            val (code, raw) = executeAuthedTableRequest("GET", url, sessionSecret)
            if (code !in 200..299) return@withContext null
            val rows = JSONObject(raw).optJSONArray("rows") ?: JSONArray()
            buildList {
                for (i in 0 until rows.length()) {
                    val o = rows.optJSONObject(i) ?: continue
                    val id = o.optString("\$id")
                    if (id.isEmpty()) continue
                    add(
                        EventMessage(
                            id = id,
                            eventId = o.optString("event_id", eventId),
                            userId = o.optString("user_id"),
                            displayName = o.optString("display_name", "Spotin Member"),
                            text = o.optString("text"),
                            createdLabel = formatShortCreatedLabel(o.optString("created_at")),
                        ),
                    )
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    suspend fun sendEventMessageRemote(
        event: NearbyItem,
        userId: String,
        displayName: String,
        text: String,
        sessionSecret: String,
    ): EventMessage? = withContext(Dispatchers.IO) {
        if (!isConfigured || isLocalEventId(event.id)) return@withContext null
        val cleanText = text.trim().take(500)
        if (cleanText.isEmpty()) return@withContext null
        val cleanName = displayName.trim().ifBlank { "Spotin Member" }.take(120)
        val url = "$endpoint/databases/$databaseId/tables/event_messages/rows"
        val body = JSONObject()
            .put("rowId", "unique()")
            .put(
                "data",
                JSONObject()
                    .put("event_id", event.id)
                    .put("user_id", userId)
                    .put("display_name", cleanName)
                    .put("text", cleanText)
                    .put("created_at", isoNowUtc()),
            )
            .put("permissions", buildMessagePermissionsArray(userId, event.createdBy))
        val (code, raw) = executeAuthedTableRequest("POST", url, sessionSecret, body)
        if (code !in 200..299) {
            if (isMissingTableOrAttr(raw, code)) return@withContext null
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not send message right now."))
        }
        val row = JSONObject(raw)
        EventMessage(
            id = row.optString("\$id"),
            eventId = event.id,
            userId = userId,
            displayName = cleanName,
            text = cleanText,
            createdLabel = "Just now",
        )
    }

    suspend fun deleteEventMessageRemote(
        messageId: String,
        sessionSecret: String,
    ) = withContext(Dispatchers.IO) {
        if (!isConfigured || messageId.startsWith("msg_")) return@withContext
        val url = "$endpoint/databases/$databaseId/tables/event_messages/rows/${URLEncoder.encode(messageId, "UTF-8")}"
        val (code, raw) = executeAuthedTableRequest("DELETE", url, sessionSecret)
        if (code !in 200..299 && code != 404) {
            throw IllegalStateException(extractAppwriteMessage(raw, "Could not delete message."))
        }
    }
}
