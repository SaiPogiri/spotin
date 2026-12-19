package com.spotin.app.data

import com.spotin.app.BuildConfig
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.LiveHighlight
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.NewsUpdateItem
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

data class CatalogPayload(
    val entertainment: List<EntertainmentItem>,
    val newsUpdates: List<NewsUpdateItem>,
    val nearbyItems: List<NearbyItem>,
    val liveHighlights: List<LiveHighlight>,
    val usingFeaturedPicks: Boolean,
)

/**
 * Swappable data provider contract for Android.
 * Replace SpotinRepository with Supabase, Firebase, DynamoDB, or REST/GraphQL
 * implementations without touching Compose screens.
 */
interface SpotinDataProvider {
    suspend fun loadCatalog(): CatalogPayload
}

/**
 * Public read-only repository.
 * Reads strictly public catalog rows using BuildConfig public identifiers only (zero admin keys).
 * Also pulls real keyless live Cricket, Football, and F1 scoreboards.
 */
class SpotinRepository : SpotinDataProvider {
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    private val endpoint = BuildConfig.BACKEND_ENDPOINT.trim().trimEnd('/')
    private val projectId = BuildConfig.BACKEND_PROJECT_ID.trim()
    private val databaseId = BuildConfig.BACKEND_DATABASE_ID.trim().ifEmpty { "6b2560ea0007d621f443" }

    private val isConfigured: Boolean
        get() = endpoint.startsWith("https://") && projectId.isNotEmpty()

    override suspend fun loadCatalog(): CatalogPayload = withContext(Dispatchers.IO) {
        coroutineScope {
            val entDeferred = async { fetchEntertainmentRows() }
            val newsDeferred = async { fetchNewsRows() }
            val eventsDeferred = async { fetchEventRows() }
            val promosDeferred = async { fetchPromotionRows() }
            val sportsDeferred = async { fetchLiveSportsHighlights() }

            val remoteEnt = entDeferred.await()
            val remoteNews = newsDeferred.await()
            val remoteEvents = eventsDeferred.await()
            val remotePromos = promosDeferred.await()
            val liveSports = sportsDeferred.await()

            val usingFallback = remoteEnt.isEmpty() && remoteNews.isEmpty()

            val entertainment = buildEntertainmentList(
                remoteItems = remoteEnt,
                newsItems = if (remoteNews.isNotEmpty()) remoteNews else SpotinPreviewData.featuredNews,
            )
            val news = if (remoteNews.isNotEmpty()) remoteNews else SpotinPreviewData.featuredNews
            val nearby = buildList {
                addAll(remoteEvents)
                addAll(remotePromos)
            }.ifEmpty { SpotinPreviewData.featuredNearby }

            val highlights = buildLiveHighlights(liveSports, entertainment, nearby)

            CatalogPayload(
                entertainment = entertainment,
                newsUpdates = news,
                nearbyItems = nearby,
                liveHighlights = highlights,
                usingFeaturedPicks = usingFallback,
            )
        }
    }

    private fun buildEntertainmentList(
        remoteItems: List<EntertainmentItem>,
        newsItems: List<NewsUpdateItem>,
    ): List<EntertainmentItem> {
        val base = if (remoteItems.isNotEmpty()) remoteItems else SpotinPreviewData.featuredEntertainment
        val hasMovies = base.any { it.type.equals("movie", ignoreCase = true) }
        if (hasMovies) return base

        val movieFromNews = newsItems
            .filter { it.category.equals("movie", ignoreCase = true) }
            .take(8)
            .map { article ->
                EntertainmentItem(
                    id = "movie_news_${article.id}",
                    title = article.title,
                    type = "movie",
                    source = article.sourceName,
                    posterUrl = article.imageUrl,
                    releaseDate = article.publishedAt.take(10),
                    rating = null,
                    genres = listOf("Movies", "Film News"),
                    synopsis = article.summary,
                    officialUrl = article.sourceUrl,
                )
            }

        return if (movieFromNews.isNotEmpty()) {
            movieFromNews + base
        } else {
            SpotinPreviewData.featuredEntertainment.filter { it.type == "movie" } + base
        }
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

    private fun fetchPublicTableRows(tableId: String): JSONArray {
        if (!isConfigured) return JSONArray()
        val limitQuery = URLEncoder.encode("""{"method":"limit","values":[40]}""", "UTF-8")
        val candidateUrls = listOf(
            "$endpoint/databases/$databaseId/tables/$tableId/rows?queries[]=$limitQuery",
            "$endpoint/databases/$databaseId/tables/$tableId/rows",
            "$endpoint/databases/$databaseId/collections/$tableId/documents?queries[]=$limitQuery",
        )

        for (url in candidateUrls) {
            try {
                val request = Request.Builder()
                    .url(url)
                    .header("X-Appwrite-Project", projectId)
                    .header("Accept", "application/json")
                    .build()

                httpClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) return@use
                    val body = response.body?.string() ?: return@use
                    val root = JSONObject(body)
                    return root.optJSONArray("rows")
                        ?: root.optJSONArray("documents")
                        ?: JSONArray()
                }
            } catch (_: Exception) {
                // Try next path or fall back cleanly.
            }
        }
        return JSONArray()
    }

    private fun fetchEntertainmentRows(): List<EntertainmentItem> {
        val rows = fetchPublicTableRows("entertainment_items")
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
                    posterUrl = obj.optString("poster_url").takeIf { Formatting.isSafeHttpsUrl(it) },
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
        val rows = fetchPublicTableRows("news_feed")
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
                    imageUrl = obj.optString("image_url").takeIf { Formatting.isSafeHttpsUrl(it) },
                    sourceUrl = sourceUrl,
                    publishedAt = obj.optString("published_at"),
                )
            )
        }
        return items.sortedByDescending { it.publishedAt }
    }

    private fun fetchEventRows(): List<NearbyItem> {
        val rows = fetchPublicTableRows("local_events")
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
                    verificationStatus = obj.optString("verification_status", "community_submitted"),
                    sourceUrl = obj.optString("source_url").takeIf { Formatting.isSafeHttpsUrl(it) },
                    details = obj.optString("address").takeIf { it.isNotBlank() && it != "null" }
                        ?: "Verify event timings directly with the venue before visiting.",
                    isOffer = false,
                )
            )
        }
        return items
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

        // Live Cricket scoreboard
        try {
            val req = Request.Builder()
                .url("https://site.web.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket")
                .build()
            httpClient.newCall(req).execute().use { res ->
                if (res.isSuccessful) {
                    val body = res.body?.string() ?: return@use
                    val leagues = JSONObject(body)
                        .optJSONArray("sports")
                        ?.optJSONObject(0)
                        ?.optJSONArray("leagues")
                        ?: JSONArray()
                    for (i in 0 until leagues.length()) {
                        if (highlights.size >= 2) break
                        val league = leagues.optJSONObject(i) ?: continue
                        val ev = league.optJSONArray("events")?.optJSONObject(0) ?: continue
                        val comps = ev.optJSONArray("competitors") ?: continue
                        if (comps.length() < 2) continue
                        val c0 = comps.optJSONObject(0) ?: continue
                        val c1 = comps.optJSONObject(1) ?: continue
                        val state = ev.optString("status")
                        val isLive = state.equals("in", ignoreCase = true)
                        val title = "${c0.optString("displayName", c0.optString("name"))} vs ${c1.optString("displayName", c1.optString("name"))}"
                        val score = listOf(c0, c1)
                            .mapNotNull { c ->
                                val s = c.optString("score")
                                if (s.isNotBlank()) "${c.optString("shortDisplayName", c.optString("name"))} $s" else null
                            }
                            .joinToString(" · ")
                            .ifBlank { ev.optString("summary", "Cricket") }
                        val link = ev.optString("link").takeIf { Formatting.isSafeHttpsUrl(it) }
                            ?: "https://www.espncricinfo.com/live-cricket-score"

                        highlights.add(
                            LiveHighlight(
                                id = "cric_${ev.optString("id")}",
                                badge = if (isLive) "Live Cricket" else "Cricket",
                                title = title,
                                subtitle = score,
                                isLive = isLive,
                                detail = DetailContent.SportDetail(
                                    id = "cric_${ev.optString("id")}",
                                    badge = if (isLive) "Live Match" else "Cricket",
                                    title = title,
                                    subtitle = score,
                                    venue = ev.optString("location").ifBlank { league.optString("name", "Cricket") },
                                    sourceName = "ESPNcricinfo",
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

    private val privateEventStore = mutableListOf<NearbyItem>()

    fun createEvent(
        title: String,
        category: String,
        city: String,
        venue: String,
        dateLabel: String,
        organizerType: String,
        organizerName: String,
        isPrivate: Boolean,
        isFree: Boolean,
        entryFee: Double,
        maxGuests: Int?,
        whatToBring: String?,
    ): NearbyItem {
        val cleanTitle = title.trim().take(200)
        val cleanCity = city.trim().ifEmpty { "Visakhapatnam" }
        val cleanVenue = venue.trim().ifEmpty { "Local Venue" }
        val cleanOrg = organizerName.trim().ifEmpty { "$organizerType · $cleanVenue" }
        val inviteCode = if (isPrivate) Formatting.generateInviteCode() else null
        val created = NearbyItem(
            id = if (isPrivate) "priv_evt_${System.currentTimeMillis()}" else "local_evt_${System.currentTimeMillis()}",
            title = cleanTitle,
            subtitle = "$cleanVenue · $cleanOrg",
            category = category,
            city = cleanCity,
            venueOrBrand = cleanVenue,
            dateLabel = dateLabel.trim().ifEmpty { "Upcoming" },
            minBill = if (isFree) 0.0 else entryFee.coerceAtLeast(0.0),
            distanceKm = 0.5,
            verificationStatus = if (isPrivate) "community_confirmed" else "community_reported",
            sourceUrl = null,
            details = if (isPrivate) {
                "Private gathering hosted by $cleanOrg ($organizerType). Visible only to invitees."
            } else {
                "$category hosted by $cleanOrg ($organizerType). Verify timing directly with the host."
            },
            isOffer = false,
            isVerifiedHost = false,
            baseGoingCount = 1,
            visibility = if (isPrivate) "private" else "public",
            inviteCode = inviteCode,
            organizerType = organizerType,
            organizerName = cleanOrg,
            maxGuests = maxGuests,
            whatToBring = whatToBring?.trim()?.takeIf { it.isNotEmpty() },
        )
        if (isPrivate) {
            privateEventStore.add(0, created)
        }
        return created
    }

    fun findPrivateEventByInviteCode(code: String): NearbyItem? {
        val normalized = code.trim().uppercase()
        if (normalized.isEmpty()) return null
        return privateEventStore.firstOrNull {
            it.inviteCode?.trim()?.uppercase() == normalized
        }
    }
}
