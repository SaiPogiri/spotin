package com.spotin.app.data

import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.LocalSportsEvent
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.SpotinUiState

enum class AssistantActionType {
    NONE,
    OPEN_HOST_EVENT,
    OPEN_NEARBY,
    OPEN_SPORTS,
}

data class AssistantCard(
    val id: String,
    val badge: String,
    val categoryKey: String, // "live", "movie", "anime", "series", "event", "community"
    val title: String,
    val subtitle: String,
    val directionsQuery: String? = null,
    val detailContent: DetailContent? = null,
    val actionType: AssistantActionType = AssistantActionType.NONE,
    val actionLabel: String? = null,
)

data class AssistantMessage(
    val id: String,
    val isUser: Boolean,
    val text: String,
    val cards: List<AssistantCard> = emptyList(),
)

interface SpotinAssistantAdapter {
    fun ask(query: String, state: SpotinUiState): AssistantMessage
}

/**
 * Zero-cost default assistant engine querying Spotin's live loaded state locally.
 * Swap with a remote HTTPS implementation later without changing any Compose UI.
 */
class LocalSpotinAssistantAdapter : SpotinAssistantAdapter {

    private val cityAliases = mapOf(
        "vizag" to "visakhapatnam",
        "visakhapatnam" to "visakhapatnam",
        "hyderabad" to "hyderabad",
        "hyd" to "hyderabad",
        "bengaluru" to "bengaluru",
        "bangalore" to "bengaluru",
        "blr" to "bengaluru",
        "mumbai" to "mumbai",
        "delhi" to "delhi",
    )

    override fun ask(query: String, state: SpotinUiState): AssistantMessage {
        val trimmed = query.trim()
        val lower = trimmed.lowercase()
        val cityFilter = detectCity(lower)
        val msgId = "a_${System.currentTimeMillis()}"

        // 0. Greetings & fresh-start menu
        val greetingSet = setOf("hi", "hello", "hey", "start", "menu", "help", "namaste")
        if (greetingSet.contains(lower) || lower.startsWith("hi ") || lower.startsWith("hello ")) {
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Hello! I'm Spotin's guide. Discover movies, airing anime, nearby events, live sports, or host your own gathering — pick a quick option below or ask me anything.",
                cards = listOf(
                    AssistantCard(
                        id = "greet_nearby",
                        badge = "Explore",
                        categoryKey = "event",
                        title = "Browse Nearby Events",
                        subtitle = "Free & ticketed gatherings across your city",
                        actionType = AssistantActionType.OPEN_NEARBY,
                        actionLabel = "Open Nearby Events",
                    ),
                    AssistantCard(
                        id = "greet_host",
                        badge = "Quick Action",
                        categoryKey = "community",
                        title = "Host a Public or Private Event",
                        subtitle = "Share openly or with a private invite code",
                        actionType = AssistantActionType.OPEN_HOST_EVENT,
                        actionLabel = "Open Host Form",
                    ),
                ),
            )
        }

        // 1. Host / private invite-only guide
        if (containsAny(lower, listOf("host", "create", "submit", "organize", "invite", "private event"))) {
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "You can host any public or private invite-only gathering for free — movie nights, society potlucks, picnics, game nights, or meetups. Choose Public to list after review or Private for an invite-only code.",
                cards = listOf(
                    AssistantCard(
                        id = "act_host",
                        badge = "Quick Action",
                        categoryKey = "community",
                        title = "Host a Public or Private Event",
                        subtitle = "Set category, organizer type, guest cap & What to Bring note",
                        actionType = AssistantActionType.OPEN_HOST_EVENT,
                        actionLabel = "Open Host Form",
                    ),
                    AssistantCard(
                        id = "act_nearby",
                        badge = "Explore",
                        categoryKey = "event",
                        title = "Browse Nearby Events & Invite Codes",
                        subtitle = "Discover local listings or enter a private invite code",
                        actionType = AssistantActionType.OPEN_NEARBY,
                        actionLabel = "Explore Nearby",
                    ),
                ),
            )
        }

        // 1b. Nearby Events quick chip
        if (containsAny(lower, listOf("nearby", "local event", "events near")) && !lower.contains("free")) {
            val eventCards = filterNearby(state.nearbyItems, cityFilter).take(4).map(::nearbyToCard)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = if (eventCards.isNotEmpty()) "Here are nearby events and gatherings:" else "Explore your city in Nearby Events:",
                cards = eventCards.ifEmpty {
                    listOf(
                        AssistantCard(
                            id = "act_nearby_only",
                            badge = "Nearby Events",
                            categoryKey = "event",
                            title = "Open Nearby Events",
                            subtitle = "Pick a city or tap Use My Location",
                            actionType = AssistantActionType.OPEN_NEARBY,
                            actionLabel = "Open Nearby",
                        ),
                    )
                },
            )
        }

        // 2. What's happening today / live
        if (containsAny(lower, listOf("today", "tonight", "happening", "live now", "what's on")) && !lower.contains("free")) {
            val liveCards = state.liveHighlights.take(3).map { h ->
                AssistantCard(
                    id = "live_${h.id}",
                    badge = h.badge,
                    categoryKey = if (h.isLive) "live" else "event",
                    title = h.title,
                    subtitle = h.subtitle,
                    detailContent = h.detail,
                )
            }
            val eventCards = filterNearby(state.nearbyItems, cityFilter).take(2).map(::nearbyToCard)
            val combined = (liveCards + eventCards).take(5)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = if (combined.isNotEmpty()) {
                    "Here is what is live and happening right now:"
                } else {
                    "Here are upcoming picks to check out:"
                },
                cards = combined.ifEmpty { state.entertainment.take(3).map(::entertainmentToCard) },
            )
        }

        // 3. Free events / perks
        if (containsAny(lower, listOf("free", "zero", "deal", "offer", "perk"))) {
            val freeNearby = filterNearby(
                state.nearbyItems.filter { (it.minBill ?: 0.0) <= 0.0 || it.isOffer },
                cityFilter,
            ).take(3).map(::nearbyToCard)
            val freeSports = filterSports(
                state.localSportsEvents.filter { it.entryFee <= 0.0 },
                cityFilter,
            ).take(2).map(::sportToCard)
            val cards = (freeNearby + freeSports).take(5)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = if (cards.isNotEmpty()) {
                    "Found ${cards.size} free events and local perks:"
                } else {
                    "Here are active local events nearby:"
                },
                cards = cards.ifEmpty { state.nearbyItems.take(3).map(::nearbyToCard) },
            )
        }

        // 4. Top rated movies
        if (containsAny(lower, listOf("movie", "movies", "film", "cinema"))) {
            val movies = state.entertainment
                .filter { it.type.equals("movie", ignoreCase = true) }
                .sortedByDescending { it.rating ?: 0.0 }
                .take(4)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Here are the top movie picks currently on Spotin:",
                cards = (movies.ifEmpty { state.entertainment.take(4) }).map(::entertainmentToCard),
            )
        }

        // 5. Airing anime
        if (containsAny(lower, listOf("anime", "manga"))) {
            val anime = state.entertainment
                .filter { it.type.equals("anime", ignoreCase = true) }
                .sortedByDescending { it.rating ?: 0.0 }
                .take(4)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Here are the latest airing and top-rated anime picks:",
                cards = (anime.ifEmpty { state.entertainment.take(4) }).map(::entertainmentToCard),
            )
        }

        // 6. TV series
        if (containsAny(lower, listOf("series", "tv", "show", "binge", "episode"))) {
            val series = state.entertainment
                .filter { it.type.equals("series", ignoreCase = true) }
                .sortedByDescending { it.rating ?: 0.0 }
                .take(4)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Here are trending TV series right now:",
                cards = (series.ifEmpty { state.entertainment.take(4) }).map(::entertainmentToCard),
            )
        }

        // 7. Sports
        if (containsAny(lower, listOf("sport", "cricket", "football", "f1", "esports", "match", "run", "5k"))) {
            val sportCards = filterSports(state.localSportsEvents, cityFilter).take(4).map(::sportToCard)
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Here are upcoming local sports gatherings:",
                cards = sportCards.ifEmpty {
                    listOf(
                        AssistantCard(
                            id = "act_sports",
                            badge = "Live Sports",
                            categoryKey = "live",
                            title = "Open Live Sports Hub",
                            subtitle = "View live cricket, football, F1 & esports schedules",
                            actionType = AssistantActionType.OPEN_SPORTS,
                            actionLabel = "View Sports",
                        ),
                    )
                },
            )
        }

        // 8. Keyword search across loaded data
        val tokens = lower.split(Regex("\\s+")).filter { it.length >= 2 }
        val matches = mutableListOf<AssistantCard>()

        state.entertainment.forEach { item ->
            if (matches.size < 3) {
                val hay = "${item.title} ${item.type} ${item.genres.joinToString(" ")}".lowercase()
                if (tokens.any { hay.contains(it) }) {
                    matches.add(entertainmentToCard(item))
                }
            }
        }
        filterNearby(state.nearbyItems, cityFilter).forEach { item ->
            if (matches.size < 5) {
                val hay = "${item.title} ${item.city} ${item.venueOrBrand} ${item.category}".lowercase()
                if (cityFilter != null || tokens.any { hay.contains(it) }) {
                    matches.add(nearbyToCard(item))
                }
            }
        }
        filterSports(state.localSportsEvents, cityFilter).forEach { evt ->
            if (matches.size < 6) {
                val hay = "${evt.title} ${evt.city} ${evt.venue} ${evt.sportType}".lowercase()
                if (cityFilter != null || tokens.any { hay.contains(it) }) {
                    matches.add(sportToCard(evt))
                }
            }
        }

        if (matches.isNotEmpty()) {
            return AssistantMessage(
                id = msgId,
                isUser = false,
                text = "Here is what I found for \"$trimmed\":",
                cards = matches.take(5),
            )
        }

        return AssistantMessage(
            id = msgId,
            isUser = false,
            text = "Try asking about today's highlights, top movies, airing anime, free events in your city, or how to host a gathering.",
            cards = state.entertainment.take(2).map(::entertainmentToCard) +
                state.nearbyItems.take(1).map(::nearbyToCard),
        )
    }

    private fun detectCity(lower: String): String? {
        for ((alias, canonical) in cityAliases) {
            if (lower.contains(alias)) return canonical
        }
        return null
    }

    private fun containsAny(text: String, keywords: List<String>): Boolean {
        return keywords.any { text.contains(it) }
    }

    private fun filterNearby(items: List<NearbyItem>, cityFilter: String?): List<NearbyItem> {
        return if (cityFilter == null) items else items.filter { it.city.lowercase().contains(cityFilter) }
    }

    private fun filterSports(items: List<LocalSportsEvent>, cityFilter: String?): List<LocalSportsEvent> {
        return if (cityFilter == null) items else items.filter { it.city.lowercase().contains(cityFilter) }
    }

    private fun entertainmentToCard(item: EntertainmentItem): AssistantCard {
        val key = when {
            item.type.equals("movie", ignoreCase = true) -> "movie"
            item.type.equals("anime", ignoreCase = true) -> "anime"
            else -> "series"
        }
        val ratingText = item.rating?.let { String.format("%.1f ★", it) } ?: "Featured"
        val genreText = item.genres.firstOrNull() ?: item.type.replaceFirstChar { it.uppercase() }
        return AssistantCard(
            id = "ent_${item.id}",
            badge = item.type.replaceFirstChar { it.uppercase() },
            categoryKey = key,
            title = item.title,
            subtitle = "$ratingText · $genreText",
            detailContent = DetailContent.TitleDetail(item),
        )
    }

    private fun nearbyToCard(item: NearbyItem): AssistantCard {
        val feeLabel = item.minBill?.let {
            if (it <= 0.0) "Free" else Formatting.formatLocalCurrency(it, item.city)
        } ?: item.dateLabel
        return AssistantCard(
            id = "nby_${item.id}",
            badge = if (item.isOffer) "Local Offer" else item.category,
            categoryKey = if (item.category.contains("sport", ignoreCase = true)) "live" else "event",
            title = item.title,
            subtitle = "${item.venueOrBrand}, ${item.city} · $feeLabel",
            directionsQuery = "${item.venueOrBrand}, ${item.city}",
            detailContent = DetailContent.NearbyDetail(item),
        )
    }

    private fun sportToCard(evt: LocalSportsEvent): AssistantCard {
        val feeLabel = if (evt.entryFee <= 0.0) "Free" else Formatting.formatLocalCurrency(evt.entryFee, evt.city)
        return AssistantCard(
            id = "sp_${evt.id}",
            badge = evt.sportType,
            categoryKey = "live",
            title = evt.title,
            subtitle = "${evt.venue}, ${evt.city} · $feeLabel",
            directionsQuery = "${evt.venue}, ${evt.address}, ${evt.city}",
            detailContent = DetailContent.SportDetail(
                id = evt.id,
                badge = evt.sportType,
                title = evt.title,
                subtitle = "${evt.dateLabel} · $feeLabel",
                venue = "${evt.venue}, ${evt.city}",
                sourceName = evt.organizerName,
                sourceUrl = evt.sourceUrl ?: "https://spotin.spotinmyapps.workers.dev/sports",
                isLive = false,
            ),
        )
    }
}
