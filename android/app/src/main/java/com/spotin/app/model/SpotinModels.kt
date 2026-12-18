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
    val venueOrBrand: String,
    val dateLabel: String,
    val minBill: Double? = null,
    val distanceKm: Double,
    val verificationStatus: String,
    val sourceUrl: String? = null,
    val details: String = "",
    val isOffer: Boolean = false,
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

data class SpotinUiState(
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val entertainment: List<EntertainmentItem> = emptyList(),
    val newsUpdates: List<NewsUpdateItem> = emptyList(),
    val nearbyItems: List<NearbyItem> = emptyList(),
    val liveHighlights: List<LiveHighlight> = emptyList(),
    val savedIds: Set<String> = emptySet(),
    val statusBanner: String? = null,
)
