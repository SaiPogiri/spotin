package com.spotin.app.model

data class EntertainmentItem(
    val id: String,
    val title: String,
    val type: String, // "movie", "series", "anime"
    val source: String,
    val posterUrl: String? = null,
    val releaseDate: String? = null,
    val rating: Double? = null,
    val genres: List<String> = emptyList(),
    val synopsis: String = "",
    val officialUrl: String? = null,
    val language: String? = null,
    val region: String? = null,
)

data class NewsUpdateItem(
    val id: String,
    val title: String,
    val summary: String,
    val sourceName: String,
    val category: String,
    val imageUrl: String? = null,
    val sourceUrl: String,
    val publishedAt: String,
)

data class NearbyItem(
    val id: String,
    val title: String,
    val subtitle: String,
    val category: String,
    val city: String,
    val state: String? = null,
    val venueOrBrand: String,
    val dateLabel: String,
    val minBill: Double? = null,
    val distanceKm: Double,
    val verificationStatus: String,
    val sourceUrl: String? = null,
    val details: String = "",
    val isOffer: Boolean = false,
    val isVerifiedHost: Boolean = false,
    val baseGoingCount: Int = 18,
    val visibility: String = "public",
    val joinMode: String = "direct", // "direct" | "approval"
    val inviteCode: String? = null,
    val organizerType: String? = null,
    val organizerName: String? = null,
    val maxGuests: Int? = null,
    val whatToBring: String? = null,
    val createdBy: String? = null,
)

data class EventMember(
    val id: String,
    val eventId: String,
    val userId: String,
    val displayName: String,
    val status: String, // "approved" | "pending" | "declined"
    val createdLabel: String = "Just now",
)

data class EventMessage(
    val id: String,
    val eventId: String,
    val userId: String,
    val displayName: String,
    val text: String,
    val createdLabel: String = "Just now",
)

data class WatchPartyPrefill(
    val title: String,
    val category: String,
    val city: String? = null,
    val sourceUrl: String? = null,
    val note: String? = null,
)

data class LocalSportsEvent(
    val id: String,
    val title: String,
    val sportType: String,
    val city: String,
    val venue: String,
    val address: String,
    val dateLabel: String,
    val entryFee: Double,
    val distanceKm: Double,
    val verificationStatus: String,
    val isVerifiedHost: Boolean = false,
    val organizerName: String = "Local Host",
    val baseGoingCount: Int = 20,
    val sourceUrl: String? = null,
)

fun LocalSportsEvent.toNearbyItem(): NearbyItem = NearbyItem(
    id = id,
    title = title,
    subtitle = "$sportType · $venue",
    category = "Sports Events",
    city = city,
    venueOrBrand = venue,
    dateLabel = dateLabel,
    minBill = entryFee,
    distanceKm = distanceKm,
    verificationStatus = verificationStatus,
    sourceUrl = sourceUrl,
    details = buildString {
        append(sportType)
        append(" event at ")
        append(venue)
        if (address.isNotBlank()) {
            append(", ")
            append(address)
        }
        if (organizerName.isNotBlank()) {
            append(". Hosted by ")
            append(organizerName)
            append(".")
        }
    },
    isOffer = false,
    isVerifiedHost = isVerifiedHost,
    baseGoingCount = baseGoingCount,
    visibility = "public",
    joinMode = "direct",
    organizerName = organizerName,
)

data class CommunityReview(
    val id: String,
    val authorName: String,
    val rating: Int,
    val body: String,
    val isSpoiler: Boolean = false,
    val createdLabel: String = "Just now",
    val tag: String? = null,
)

data class EpisodeComment(
    val id: String,
    val authorName: String,
    val body: String,
    val episodeNumber: Int? = null,
    val isSpoiler: Boolean = false,
    val createdLabel: String = "Just now",
)

data class LiveHighlight(
    val id: String,
    val badge: String,
    val title: String,
    val subtitle: String,
    val isLive: Boolean,
    val detail: DetailContent,
)

sealed interface DetailContent {
    data class TitleDetail(val item: EntertainmentItem) : DetailContent
    data class NewsDetail(val item: NewsUpdateItem) : DetailContent
    data class NearbyDetail(val item: NearbyItem) : DetailContent
    data class SportDetail(
        val id: String,
        val badge: String,
        val title: String,
        val subtitle: String,
        val venue: String,
        val sourceName: String,
        val sourceUrl: String,
        val isLive: Boolean,
    ) : DetailContent
}

data class AppFeedbackItem(
    val id: String,
    val rating: Int,
    val category: String,
    val city: String = "",
    val sourceUrl: String? = null,
    val message: String,
    val createdAtLabel: String,
)

data class SpotinUiState(
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val entertainment: List<EntertainmentItem> = emptyList(),
    val newsUpdates: List<NewsUpdateItem> = emptyList(),
    val nearbyItems: List<NearbyItem> = emptyList(),
    val privateEvents: List<NearbyItem> = emptyList(),
    val localSportsEvents: List<LocalSportsEvent> = emptyList(),
    val liveHighlights: List<LiveHighlight> = emptyList(),
    val savedIds: Set<String> = emptySet(),
    val rsvpEventIds: Set<String> = emptySet(),
    val reminderIds: Set<String> = emptySet(),
    val watchedEpisodes: Map<String, Int> = emptyMap(),
    val watchStatuses: Map<String, String> = emptyMap(),
    val reviewsByTarget: Map<String, List<CommunityReview>> = emptyMap(),
    val commentsByTarget: Map<String, List<EpisodeComment>> = emptyMap(),
    val eventMembersByEvent: Map<String, List<EventMember>> = emptyMap(),
    val eventMessagesByEvent: Map<String, List<EventMessage>> = emptyMap(),
    val feedbackItems: List<AppFeedbackItem> = emptyList(),
    val activeLocation: com.spotin.app.data.ActiveLocation? = null,
    val isGuest: Boolean = true,
    val currentUserId: String = "local_user",
    val currentUserName: String = "You",
    val currentUserEmail: String? = null,
    val authLoading: Boolean = false,
    val authError: String? = null,
    val eventSocialLoading: Boolean = false,
    val eventSocialError: String? = null,
    val selectedLanguage: String = "all",
    val statusBanner: String? = null,
    val loadError: String? = null,
)

val REVIEW_TAGS = listOf(
    "Must Watch",
    "Regional Gem",
    "Rewatch",
    "Skip",
)

val INDIA_EVENT_CATEGORIES = listOf(
    "Anime & Manga",
    "Gaming & Esports",
    "Music & Concerts",
    "Movies & Screenings",
    "Food Festivals",
    "Tech & Hackathons",
    "College Festivals",
    "Stand-up Comedy",
    "Theatre & Arts",
    "Community Meetups",
    "Exhibitions",
    "Sports Activities",
    "Photography & Workshops",
    "Family & Kids",
    "Lifestyle & Auto Meets",
)

val ANIME_SUB_TAGS = listOf(
    "Conventions",
    "Cosplay",
    "Screenings",
    "Manga Exhibitions",
    "Merch Pop-ups",
    "Fan Meetups",
    "Watch Parties",
    "Japanese Cultural",
    "Anime Gaming",
)
