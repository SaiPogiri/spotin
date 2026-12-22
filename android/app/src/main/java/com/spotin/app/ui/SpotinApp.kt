package com.spotin.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.offset
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.spotin.app.data.AppwriteRestAuthProvider
import com.spotin.app.data.AuthProvider
import com.spotin.app.data.SpotinPreviewData
import com.spotin.app.data.SpotinRepository
import com.spotin.app.model.AppFeedbackItem
import com.spotin.app.model.CommunityReview
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.EpisodeComment
import com.spotin.app.model.EventMember
import com.spotin.app.model.EventMessage
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.SpotinUiState
import com.spotin.app.model.WatchPartyPrefill
import com.spotin.app.ui.components.GlassTopBarIconButton
import com.spotin.app.ui.components.SpotinAssistantSheet
import com.spotin.app.ui.components.SpotinDetailBottomSheet
import com.spotin.app.ui.components.SpotinLogoMark
import com.spotin.app.ui.components.SpotinMenuSheet
import com.spotin.app.ui.components.SubmitEventSheet
import com.spotin.app.ui.components.TwoLineMenuButton
import com.spotin.app.ui.screens.CalendarScreen
import com.spotin.app.ui.screens.EntertainmentScreen
import com.spotin.app.ui.screens.FaqScreen
import com.spotin.app.ui.screens.FeedbackScreen
import com.spotin.app.ui.screens.HomeScreen
import com.spotin.app.ui.screens.LegalScreen
import com.spotin.app.ui.screens.NearbyScreen
import com.spotin.app.ui.screens.ProfileScreen
import com.spotin.app.ui.screens.SportsScreen
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.LocalSpotinTabAccent
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.SpotinDockInactiveTint
import com.spotin.app.ui.theme.SpotinFloatingDockBg
import com.spotin.app.ui.theme.SpotinGlassInnerHighlight
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinTopBarBg
import com.spotin.app.ui.theme.tabAccentForRoute
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class SpotinTab(val route: String, val label: String, val icon: ImageVector) {
    HOME("home", "Home", Icons.Rounded.Home),
    ENTERTAINMENT("entertainment", "Watch", Icons.Rounded.Movie),
    SPORTS("sports", "Sports", Icons.Rounded.EmojiEvents),
    NEARBY("nearby", "Nearby", Icons.Rounded.Explore),
    PROFILE("profile", "Profile", Icons.Rounded.Person),
}

class SpotinViewModel(
    application: android.app.Application,
) : androidx.lifecycle.AndroidViewModel(application) {
    private val repository: SpotinRepository = SpotinRepository(application.applicationContext)
    private val authProvider: AuthProvider = AppwriteRestAuthProvider(application.applicationContext)
    private val _uiState = MutableStateFlow(SpotinUiState(isLoading = true))
    val uiState: StateFlow<SpotinUiState> = _uiState.asStateFlow()

    private var lastRefreshAtMs: Long = 0L

    private fun tagHostedEvents(items: List<NearbyItem>, userId: String): List<NearbyItem> {
        val hostedIds = repository.getHostedEventIds(userId)
        if (hostedIds.isEmpty()) return items
        return items.map { item ->
            if (hostedIds.contains(item.id)) item.copy(createdBy = userId) else item
        }
    }

    init {
        authProvider.currentSession?.let { session ->
            _uiState.update {
                it.copy(
                    isGuest = false,
                    currentUserId = session.userId,
                    currentUserName = session.displayName,
                    currentUserEmail = session.email,
                )
            }
        }
        viewModelScope.launch {
            val restored = authProvider.restoreSession()
            if (restored != null) {
                _uiState.update { cur ->
                    cur.copy(
                        isGuest = false,
                        currentUserId = restored.userId,
                        currentUserName = restored.displayName,
                        currentUserEmail = restored.email,
                        nearbyItems = tagHostedEvents(cur.nearbyItems, restored.userId),
                    )
                }
            } else {
                _uiState.update { cur ->
                    cur.copy(
                        isGuest = true,
                        currentUserId = "local_user",
                        currentUserName = "You",
                        currentUserEmail = null,
                    )
                }
            }
        }

        val cached = repository.loadCachedCatalog()
        if (cached != null) {
            val uid = _uiState.value.currentUserId
            _uiState.update {
                it.copy(
                    isLoading = false,
                    entertainment = cached.entertainment,
                    newsUpdates = cached.newsUpdates,
                    nearbyItems = tagHostedEvents(cached.nearbyItems, uid),
                    localSportsEvents = SpotinPreviewData.featuredLocalSports,
                    liveHighlights = cached.liveHighlights,
                    statusBanner = "Showing saved updates — refreshing…",
                )
            }
            refresh(initial = false)
        } else {
            refresh(initial = true)
        }
    }

    fun refreshIfStale(cooldownMs: Long = 5L * 60L * 1000L) {
        val elapsed = System.currentTimeMillis() - lastRefreshAtMs
        if (elapsed > cooldownMs && !_uiState.value.isRefreshing && !_uiState.value.isLoading) {
            refresh(initial = false)
        }
    }

    fun refresh(initial: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = initial && it.entertainment.isEmpty(),
                    isRefreshing = !initial,
                    loadError = null,
                )
            }
            val payload = repository.loadCatalog()
            lastRefreshAtMs = System.currentTimeMillis()
            _uiState.update { cur ->
                val taggedNearby = tagHostedEvents(payload.nearbyItems, cur.currentUserId)
                cur.copy(
                    isLoading = false,
                    isRefreshing = false,
                    entertainment = payload.entertainment,
                    newsUpdates = payload.newsUpdates,
                    nearbyItems = taggedNearby,
                    localSportsEvents = SpotinPreviewData.featuredLocalSports,
                    liveHighlights = payload.liveHighlights,
                    statusBanner = if (payload.usingFeaturedPicks) "Featured picks for you" else null,
                    loadError = payload.loadError,
                )
            }
        }
    }

    fun toggleSaved(itemId: String) {
        _uiState.update { current ->
            val next = if (current.savedIds.contains(itemId)) current.savedIds - itemId else current.savedIds + itemId
            current.copy(savedIds = next)
        }
    }

    fun toggleRsvp(eventId: String) {
        _uiState.update { current ->
            val next = if (current.rsvpEventIds.contains(eventId)) current.rsvpEventIds - eventId else current.rsvpEventIds + eventId
            current.copy(rsvpEventIds = next)
        }
    }

    fun toggleReminder(itemId: String) {
        _uiState.update { current ->
            val next = if (current.reminderIds.contains(itemId)) current.reminderIds - itemId else current.reminderIds + itemId
            current.copy(reminderIds = next)
        }
    }

    fun markEpisodeWatched(itemId: String, episode: Int) {
        _uiState.update { current ->
            val next = current.watchedEpisodes.toMutableMap()
            next[itemId] = episode
            current.copy(watchedEpisodes = next)
        }
    }

    fun setWatchStatus(itemId: String, status: String) {
        _uiState.update { current ->
            val next = current.watchStatuses.toMutableMap()
            if (next[itemId] == status) {
                next.remove(itemId)
            } else {
                next[itemId] = status
            }
            current.copy(watchStatuses = next)
        }
    }

    suspend fun searchLiveMedia(
        query: String,
        onPartial: (List<EntertainmentItem>) -> Unit = {},
    ): List<EntertainmentItem> {
        return repository.searchLiveMediaStreaming(query, onPartial)
    }

    suspend fun fetchRegionalSuggestions(languageCode: String): List<EntertainmentItem> {
        return repository.fetchRegionalSuggestions(languageCode)
    }

    fun setActiveLocation(location: com.spotin.app.data.ActiveLocation) {
        _uiState.update { it.copy(activeLocation = location) }
    }

    fun clearActiveLocation() {
        _uiState.update { it.copy(activeLocation = null) }
    }

    fun continueAsGuest() {
        _uiState.update {
            it.copy(
                isGuest = true,
                authError = null,
                statusBanner = "Continuing as Guest — saved locally on this device.",
            )
        }
    }

    fun clearAuthError() {
        _uiState.update { it.copy(authError = null) }
    }

    fun signIn(email: String, password: String) {
        if (_uiState.value.authLoading) return
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            val result = authProvider.signIn(email, password)
            result.fold(
                onSuccess = { session ->
                    _uiState.update { cur ->
                        cur.copy(
                            isGuest = false,
                            authLoading = false,
                            authError = null,
                            currentUserId = session.userId,
                            currentUserName = session.displayName,
                            currentUserEmail = session.email,
                            nearbyItems = tagHostedEvents(cur.nearbyItems, session.userId),
                            statusBanner = "Signed in as ${session.displayName}.",
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            authLoading = false,
                            authError = err.message ?: "Sign-in failed. Please try again.",
                        )
                    }
                },
            )
        }
    }

    fun signUp(name: String, email: String, password: String) {
        if (_uiState.value.authLoading) return
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            val result = authProvider.signUp(name, email, password)
            result.fold(
                onSuccess = { session ->
                    _uiState.update { cur ->
                        cur.copy(
                            isGuest = false,
                            authLoading = false,
                            authError = null,
                            currentUserId = session.userId,
                            currentUserName = session.displayName,
                            currentUserEmail = session.email,
                            nearbyItems = tagHostedEvents(cur.nearbyItems, session.userId),
                            statusBanner = "Account created — welcome, ${session.displayName}!",
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            authLoading = false,
                            authError = err.message ?: "Could not create account.",
                        )
                    }
                },
            )
        }
    }

    fun signOut() {
        viewModelScope.launch {
            authProvider.signOut()
            _uiState.update {
                it.copy(
                    isGuest = true,
                    authLoading = false,
                    authError = null,
                    currentUserId = "local_user",
                    currentUserName = "You",
                    currentUserEmail = null,
                    statusBanner = "Signed out — browsing as Guest.",
                )
            }
        }
    }

    fun loadEventSocial(event: NearbyItem) {
        _uiState.update { it.copy(eventSocialError = null) }
        if (repository.isLocalEventId(event.id)) return
        val sessionSecret = authProvider.currentSession?.sessionSecret
        viewModelScope.launch {
            val remoteMembers = repository.fetchEventMembersRemote(event.id, sessionSecret)
            val remoteMessages = repository.fetchEventMessagesRemote(event.id, sessionSecret)
            _uiState.update { cur ->
                val nextMembers = cur.eventMembersByEvent.toMutableMap()
                if (remoteMembers != null) nextMembers[event.id] = remoteMembers
                val nextMessages = cur.eventMessagesByEvent.toMutableMap()
                if (remoteMessages != null) nextMessages[event.id] = remoteMessages
                cur.copy(
                    eventMembersByEvent = nextMembers,
                    eventMessagesByEvent = nextMessages,
                )
            }
        }
    }

    fun loadHostedEventRequests() {
        val session = authProvider.currentSession ?: return
        val hostedRemote = _uiState.value.nearbyItems
            .filter { it.createdBy == session.userId && !repository.isLocalEventId(it.id) }
            .take(8)
        if (hostedRemote.isEmpty()) return
        viewModelScope.launch {
            val updates = mutableMapOf<String, List<EventMember>>()
            for (ev in hostedRemote) {
                val remoteMembers = repository.fetchEventMembersRemote(ev.id, session.sessionSecret)
                if (remoteMembers != null) updates[ev.id] = remoteMembers
            }
            if (updates.isNotEmpty()) {
                _uiState.update { cur ->
                    cur.copy(eventMembersByEvent = cur.eventMembersByEvent + updates)
                }
            }
        }
    }

    fun addReview(targetId: String, rating: Int, body: String, tag: String? = null) {
        _uiState.update { current ->
            val existing = current.reviewsByTarget[targetId].orEmpty()
            val created = CommunityReview(
                id = "rev_${System.currentTimeMillis()}",
                authorName = "You",
                rating = rating.coerceIn(1, 5),
                body = body,
                tag = tag?.takeIf { it.isNotBlank() },
            )
            val next = current.reviewsByTarget.toMutableMap()
            next[targetId] = listOf(created) + existing
            current.copy(reviewsByTarget = next)
        }
    }

    fun addComment(targetId: String, body: String, episodeNumber: Int?) {
        _uiState.update { current ->
            val existing = current.commentsByTarget[targetId].orEmpty()
            val created = EpisodeComment(
                id = "cmt_${System.currentTimeMillis()}",
                authorName = "You",
                body = body,
                episodeNumber = episodeNumber,
            )
            val next = current.commentsByTarget.toMutableMap()
            next[targetId] = listOf(created) + existing
            current.copy(commentsByTarget = next)
        }
    }

    suspend fun createEvent(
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
        val session = authProvider.currentSession
        val created = if (!isPrivate && session != null && !session.sessionSecret.isNullOrBlank()) {
            // Live Appwrite write — throws inline error on failure (never silently drops into local-only storage)
            repository.createPublicEventRemote(
                title = title,
                category = category,
                city = city,
                state = state,
                venue = venue,
                dateLabel = dateLabel,
                organizerType = organizerType,
                organizerName = organizerName,
                joinMode = joinMode,
                isFree = isFree,
                entryFee = entryFee,
                maxGuests = maxGuests,
                whatToBring = whatToBring,
                sourceUrl = sourceUrl,
                userId = session.userId,
                sessionSecret = session.sessionSecret,
            )
        } else {
            repository.createEvent(
                title = title,
                category = category,
                city = city,
                state = state,
                venue = venue,
                dateLabel = dateLabel,
                organizerType = organizerType,
                organizerName = organizerName,
                isPrivate = isPrivate,
                joinMode = joinMode,
                isFree = isFree,
                entryFee = entryFee,
                maxGuests = maxGuests,
                whatToBring = whatToBring,
                sourceUrl = sourceUrl,
            )
        }
        _uiState.update { current ->
            if (isPrivate) {
                current.copy(privateEvents = listOf(created) + current.privateEvents)
            } else {
                current.copy(
                    nearbyItems = listOf(created) + current.nearbyItems,
                    statusBanner = if (session != null) "Event published live!" else "Saved locally — sign in to publish live.",
                )
            }
        }
        return created
    }

    fun updateEvent(
        eventId: String,
        title: String,
        city: String,
        venue: String,
        dateLabel: String,
        joinMode: String = "direct",
    ) {
        val cleanTitle = title.trim().take(200)
        val cleanCity = city.trim()
        val cleanVenue = venue.trim()
        val session = authProvider.currentSession
        val isRemote = !repository.isLocalEventId(eventId)
        if (isRemote && session != null && !session.sessionSecret.isNullOrBlank()) {
            viewModelScope.launch {
                try {
                    repository.updatePublicEventRemote(
                        eventId = eventId,
                        title = cleanTitle,
                        city = cleanCity,
                        venue = cleanVenue,
                        dateLabel = dateLabel,
                        joinMode = joinMode,
                        sessionSecret = session.sessionSecret,
                    )
                    applyLocalEventUpdate(eventId, cleanTitle, cleanCity, cleanVenue, dateLabel, joinMode)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(statusBanner = e.message ?: "Could not update event right now.")
                    }
                }
            }
            return
        }
        repository.updateEvent(eventId, cleanTitle, cleanCity, cleanVenue, dateLabel, joinMode)
        applyLocalEventUpdate(eventId, cleanTitle, cleanCity, cleanVenue, dateLabel, joinMode)
    }

    private fun applyLocalEventUpdate(
        eventId: String,
        cleanTitle: String,
        cleanCity: String,
        cleanVenue: String,
        dateLabel: String,
        joinMode: String,
    ) {
        _uiState.update { current ->
            val updater: (NearbyItem) -> NearbyItem = { item ->
                if (item.id == eventId) {
                    item.copy(
                        title = cleanTitle.ifEmpty { item.title },
                        city = cleanCity.ifEmpty { item.city },
                        venueOrBrand = cleanVenue.ifEmpty { item.venueOrBrand },
                        dateLabel = dateLabel.trim().ifEmpty { item.dateLabel },
                        joinMode = joinMode,
                        subtitle = "${cleanVenue.ifEmpty { item.venueOrBrand }} · ${item.organizerName ?: item.organizerType ?: "Host"}",
                    )
                } else {
                    item
                }
            }
            current.copy(
                privateEvents = current.privateEvents.map(updater),
                nearbyItems = current.nearbyItems.map(updater),
            )
        }
    }

    fun joinOrRequestEvent(event: NearbyItem) {
        _uiState.update { it.copy(eventSocialError = null) }
        val session = authProvider.currentSession
        val isRemote = !repository.isLocalEventId(event.id)
        if (isRemote && session != null && !session.sessionSecret.isNullOrBlank()) {
            viewModelScope.launch {
                try {
                    val member = repository.joinOrRequestEventRemote(
                        event = event,
                        userId = session.userId,
                        displayName = session.displayName,
                        sessionSecret = session.sessionSecret,
                    )
                    if (member != null) {
                        _uiState.update { current ->
                            val existing = current.eventMembersByEvent[event.id].orEmpty()
                                .filterNot { it.userId == member.userId }
                            val nextMembers = current.eventMembersByEvent.toMutableMap()
                            nextMembers[event.id] = existing + member
                            val nextRsvps = if (member.status == "approved") current.rsvpEventIds + event.id else current.rsvpEventIds
                            current.copy(
                                eventMembersByEvent = nextMembers,
                                rsvpEventIds = nextRsvps,
                                eventSocialError = null,
                            )
                        }
                        return@launch
                    }
                    joinOrRequestLocal(event)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(eventSocialError = e.message ?: "Could not join event. Please try again.")
                    }
                }
            }
            return
        }
        joinOrRequestLocal(event)
    }

    private fun joinOrRequestLocal(event: NearbyItem) {
        val status = if (event.joinMode.equals("approval", ignoreCase = true)) "pending" else "approved"
        _uiState.update { current ->
            val existing = current.eventMembersByEvent[event.id].orEmpty().toMutableList()
            val idx = existing.indexOfFirst { it.userId == current.currentUserId }
            if (idx >= 0) {
                if (existing[idx].status == "approved" || existing[idx].status == "pending") {
                    return@update current
                }
                existing[idx] = existing[idx].copy(status = status)
            } else {
                existing.add(
                    EventMember(
                        id = "mem_${System.currentTimeMillis()}",
                        eventId = event.id,
                        userId = current.currentUserId,
                        displayName = current.currentUserName,
                        status = status,
                    ),
                )
            }
            val nextMembers = current.eventMembersByEvent.toMutableMap()
            nextMembers[event.id] = existing
            val nextRsvps = if (status == "approved") current.rsvpEventIds + event.id else current.rsvpEventIds
            current.copy(eventMembersByEvent = nextMembers, rsvpEventIds = nextRsvps)
        }
    }

    fun updateMemberStatus(eventId: String, memberId: String, status: String) {
        val session = authProvider.currentSession
        if (session != null && !session.sessionSecret.isNullOrBlank() && !memberId.startsWith("mem_")) {
            viewModelScope.launch {
                try {
                    repository.updateMemberStatusRemote(memberId, status, session.sessionSecret)
                    applyLocalMemberStatus(eventId, memberId, status)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(statusBanner = e.message ?: "Could not update join request.")
                    }
                }
            }
            return
        }
        applyLocalMemberStatus(eventId, memberId, status)
    }

    private fun applyLocalMemberStatus(eventId: String, memberId: String, status: String) {
        _uiState.update { current ->
            val list = current.eventMembersByEvent[eventId].orEmpty().map {
                if (it.id == memberId) it.copy(status = status) else it
            }
            val nextMap = current.eventMembersByEvent.toMutableMap()
            nextMap[eventId] = list
            current.copy(eventMembersByEvent = nextMap)
        }
    }

    private val lastChatSentMs = mutableMapOf<String, Long>()

    fun sendEventMessage(event: NearbyItem, text: String) {
        val clean = text.trim().take(500)
        if (clean.isEmpty()) return
        val now = System.currentTimeMillis()
        val last = lastChatSentMs[event.id] ?: 0L
        if (now - last < 1500L) return
        lastChatSentMs[event.id] = now
        _uiState.update { it.copy(eventSocialError = null) }

        val session = authProvider.currentSession
        val isRemote = !repository.isLocalEventId(event.id)
        if (isRemote && session != null && !session.sessionSecret.isNullOrBlank()) {
            viewModelScope.launch {
                try {
                    val sent = repository.sendEventMessageRemote(
                        event = event,
                        userId = session.userId,
                        displayName = session.displayName,
                        text = clean,
                        sessionSecret = session.sessionSecret,
                    )
                    if (sent != null) {
                        _uiState.update { current ->
                            val existing = current.eventMessagesByEvent[event.id].orEmpty()
                            val nextMap = current.eventMessagesByEvent.toMutableMap()
                            nextMap[event.id] = (existing + sent).takeLast(150)
                            current.copy(eventMessagesByEvent = nextMap, eventSocialError = null)
                        }
                        return@launch
                    }
                    appendLocalMessage(event.id, now, clean)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(eventSocialError = e.message ?: "Could not send message. Please try again.")
                    }
                }
            }
            return
        }
        appendLocalMessage(event.id, now, clean)
    }

    private fun appendLocalMessage(eventId: String, now: Long, clean: String) {
        _uiState.update { current ->
            val existing = current.eventMessagesByEvent[eventId].orEmpty()
            val msg = EventMessage(
                id = "msg_$now",
                eventId = eventId,
                userId = current.currentUserId,
                displayName = current.currentUserName,
                text = clean,
            )
            val nextMap = current.eventMessagesByEvent.toMutableMap()
            nextMap[eventId] = (existing + msg).takeLast(150)
            current.copy(eventMessagesByEvent = nextMap)
        }
    }

    fun deleteEventMessage(event: NearbyItem, messageId: String) {
        val session = authProvider.currentSession
        if (session != null && !session.sessionSecret.isNullOrBlank() && !messageId.startsWith("msg_")) {
            viewModelScope.launch {
                try {
                    repository.deleteEventMessageRemote(messageId, session.sessionSecret)
                    removeLocalMessage(event, messageId)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(eventSocialError = e.message ?: "Could not delete message.")
                    }
                }
            }
            return
        }
        removeLocalMessage(event, messageId)
    }

    private fun removeLocalMessage(event: NearbyItem, messageId: String) {
        _uiState.update { current ->
            val existing = current.eventMessagesByEvent[event.id].orEmpty()
            val nextList = existing.filterNot { msg ->
                msg.id == messageId && (msg.userId == current.currentUserId || event.createdBy == current.currentUserId)
            }
            val nextMap = current.eventMessagesByEvent.toMutableMap()
            nextMap[event.id] = nextList
            current.copy(eventMessagesByEvent = nextMap)
        }
    }

    fun deleteEvent(eventId: String) {
        val session = authProvider.currentSession
        val isRemote = !repository.isLocalEventId(eventId)
        if (isRemote && session != null && !session.sessionSecret.isNullOrBlank()) {
            viewModelScope.launch {
                try {
                    repository.deletePublicEventRemote(eventId, session.userId, session.sessionSecret)
                    removeLocalEvent(eventId)
                } catch (e: Exception) {
                    _uiState.update {
                        it.copy(statusBanner = e.message ?: "Could not delete event right now.")
                    }
                }
            }
            return
        }
        repository.deleteEvent(eventId)
        removeLocalEvent(eventId)
    }

    private fun removeLocalEvent(eventId: String) {
        _uiState.update { current ->
            current.copy(
                privateEvents = current.privateEvents.filterNot { it.id == eventId },
                nearbyItems = current.nearbyItems.filterNot { it.id == eventId },
                rsvpEventIds = current.rsvpEventIds - eventId,
            )
        }
    }

    fun findPrivateEventByInviteCode(code: String): NearbyItem? {
        return repository.findPrivateEventByInviteCode(code)
    }

    fun submitFeedback(
        rating: Int,
        category: String,
        city: String,
        sourceUrl: String?,
        message: String,
    ): AppFeedbackItem {
        val now = java.text.SimpleDateFormat("MMM d · h:mm a", java.util.Locale.getDefault())
            .format(java.util.Date())
        val item = AppFeedbackItem(
            id = "fb_${System.currentTimeMillis()}",
            rating = rating.coerceIn(1, 5),
            category = category,
            city = city,
            sourceUrl = sourceUrl,
            message = message.trim().take(1000),
            createdAtLabel = now,
        )
        _uiState.update { current ->
            current.copy(feedbackItems = (listOf(item) + current.feedbackItems).take(50))
        }
        return item
    }

    fun deleteFeedback(id: String) {
        _uiState.update { current ->
            current.copy(feedbackItems = current.feedbackItems.filterNot { it.id == id })
        }
    }
}

@Composable
fun SpotinApp(viewModel: SpotinViewModel = viewModel()) {
    val navController = rememberNavController()
    val state by viewModel.uiState.collectAsState()
    var activeDetail by remember { mutableStateOf<DetailContent?>(null) }
    var showHostSheet by remember { mutableStateOf(false) }
    var watchPartyPrefill by remember { mutableStateOf<WatchPartyPrefill?>(null) }
    var showLocationSheet by remember { mutableStateOf(false) }
    var showAssistant by remember { mutableStateOf(false) }
    var showMenuSheet by remember { mutableStateOf(false) }
    var feedbackInitialCategory by remember { mutableStateOf("General Feedback") }

    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val isTopTabRoute = SpotinTab.entries.any { it.route == currentDestination?.route }
    val lifecycleOwner = LocalLifecycleOwner.current

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                viewModel.refreshIfStale()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    fun navigateToTab(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    val activeTab = SpotinTab.entries.firstOrNull { tab ->
        currentDestination?.hierarchy?.any { it.route == tab.route } == true
    } ?: SpotinTab.HOME
    val topBarTitle = when (activeTab) {
        SpotinTab.HOME -> "Spotin"
        SpotinTab.ENTERTAINMENT -> "Watch"
        SpotinTab.SPORTS -> "Sports"
        SpotinTab.NEARBY -> "Nearby"
        SpotinTab.PROFILE -> "Profile"
    }

    val currentTabAccent = tabAccentForRoute(activeTab.route)
    val orbAColor by animateColorAsState(
        targetValue = currentTabAccent.glowA,
        animationSpec = tween(durationMillis = 420),
        label = "orbAColor",
    )
    val orbBColor by animateColorAsState(
        targetValue = currentTabAccent.glowB,
        animationSpec = tween(durationMillis = 420),
        label = "orbBColor",
    )

    CompositionLocalProvider(LocalSpotinTabAccent provides currentTabAccent) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
    ) {
        // Dual vivid chromatic ambient radial orbs behind pitch black so translucent glass refracts real color
        Box(
            modifier = Modifier
                .size(380.dp)
                .offset(x = (-90).dp, y = (-70).dp)
                .align(Alignment.TopStart)
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            orbAColor,
                            orbAColor.copy(alpha = 0.14f),
                            Color.Transparent,
                        ),
                    ),
                ),
        )
        Box(
            modifier = Modifier
                .size(340.dp)
                .offset(x = 110.dp, y = 210.dp)
                .align(Alignment.TopEnd)
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            orbBColor,
                            orbBColor.copy(alpha = 0.12f),
                            Color.Transparent,
                        ),
                    ),
                ),
        )

        Column(modifier = Modifier.fillMaxSize()) {
            // Minimalist edge-to-edge translucent smoked glass top bar
            if (isTopTabRoute) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SpotinTopBarBg)
                        .statusBarsPadding(),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            SpotinLogoMark(size = 28.dp)
                            Text(
                                text = topBarTitle,
                                style = MaterialTheme.typography.titleLarge,
                                color = SpotinTextPrimary,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            GlassTopBarIconButton(
                                onClick = { navController.navigate("calendar") },
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.CalendarMonth,
                                    contentDescription = "Release Calendar",
                                    tint = SpotinTextPrimary.copy(alpha = 0.90f),
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                            GlassTopBarIconButton(
                                onClick = { viewModel.refresh(initial = false) },
                                enabled = !state.isRefreshing,
                            ) {
                                if (state.isRefreshing) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(16.dp),
                                        color = currentTabAccent.primary,
                                        strokeWidth = 2.dp,
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.Rounded.Refresh,
                                        contentDescription = "Refresh updates",
                                        tint = SpotinTextPrimary.copy(alpha = 0.90f),
                                        modifier = Modifier.size(18.dp),
                                    )
                                }
                            }
                            TwoLineMenuButton(onClick = { showMenuSheet = true })
                        }
                    }
                    HorizontalDivider(color = currentTabAccent.borderTint.copy(alpha = 0.45f), thickness = 1.dp)
                }
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
            ) {
                if (state.isLoading) {
                    CircularProgressIndicator(
                        color = ElectricCyan,
                        modifier = Modifier.align(Alignment.Center),
                    )
                } else {
                    NavHost(
                        navController = navController,
                        startDestination = SpotinTab.HOME.route,
                    ) {
                    composable(SpotinTab.HOME.route) {
                        HomeScreen(
                            state = state,
                            onRefresh = { viewModel.refresh(initial = false) },
                            onOpenDetail = { activeDetail = it },
                            onExploreEntertainment = { navigateToTab(SpotinTab.ENTERTAINMENT.route) },
                            onOpenSports = { navigateToTab(SpotinTab.SPORTS.route) },
                            onOpenCalendar = { navController.navigate("calendar") },
                            onOpenNearby = { navigateToTab(SpotinTab.NEARBY.route) },
                            onOpenLocationPicker = { showLocationSheet = true },
                        )
                    }
                    composable(SpotinTab.ENTERTAINMENT.route) {
                        EntertainmentScreen(
                            state = state,
                            onSearchLiveMedia = { query, onPartial ->
                                viewModel.searchLiveMedia(query, onPartial)
                            },
                            onFetchRegional = { lang -> viewModel.fetchRegionalSuggestions(lang) },
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                    composable(SpotinTab.SPORTS.route) {
                        SportsScreen(
                            state = state,
                            onToggleRsvp = { viewModel.toggleRsvp(it) },
                            onOpenDetail = { activeDetail = it },
                            onRefresh = { viewModel.refresh(initial = false) },
                        )
                    }
                    composable(SpotinTab.NEARBY.route) {
                        NearbyScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                            onOpenHostEvent = { showHostSheet = true },
                            onOpenLocationPicker = { showLocationSheet = true },
                            onRefresh = { viewModel.refresh(initial = false) },
                            onLookupInviteCode = { code -> viewModel.findPrivateEventByInviteCode(code) },
                        )
                    }
                    composable("calendar") {
                        CalendarScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                        )
                    }
                    composable(SpotinTab.PROFILE.route) {
                        LaunchedEffect(state.currentUserId, state.isGuest) {
                            if (!state.isGuest) viewModel.loadHostedEventRequests()
                        }
                        ProfileScreen(
                            state = state,
                            onOpenDetail = { activeDetail = it },
                            onOpenLegal = { section -> navController.navigate("legal/$section") },
                            onOpenFaq = { navController.navigate("faq") },
                            onOpenFeedback = {
                                feedbackInitialCategory = "General Feedback"
                                navController.navigate("feedback")
                            },
                            onContinueAsGuest = { viewModel.continueAsGuest() },
                            onSignIn = { email, password -> viewModel.signIn(email, password) },
                            onSignUp = { name, email, password -> viewModel.signUp(name, email, password) },
                            onSignOut = { viewModel.signOut() },
                            onClearAuthError = { viewModel.clearAuthError() },
                            onOpenHostEvent = {
                                watchPartyPrefill = null
                                showHostSheet = true
                            },
                            onUpdateEvent = { id, title, city, venue, dateLabel, joinMode ->
                                viewModel.updateEvent(id, title, city, venue, dateLabel, joinMode)
                            },
                            onDeleteEvent = { id -> viewModel.deleteEvent(id) },
                            onToggleRsvp = { id -> viewModel.toggleRsvp(id) },
                            onUpdateMemberStatus = { evId, memId, status ->
                                viewModel.updateMemberStatus(evId, memId, status)
                            },
                        )
                    }
                    composable("faq") {
                        FaqScreen(
                            onBack = { navController.popBackStack() },
                            onOpenFeedback = { cat ->
                                feedbackInitialCategory = cat
                                navController.navigate("feedback")
                            },
                            onOpenHostEvent = {
                                watchPartyPrefill = null
                                showHostSheet = true
                            },
                        )
                    }
                    composable("feedback") {
                        FeedbackScreen(
                            defaultCity = state.activeLocation?.city ?: "",
                            initialCategory = feedbackInitialCategory,
                            history = state.feedbackItems,
                            onSubmitFeedback = { stars, cat, city, url, msg ->
                                viewModel.submitFeedback(stars, cat, city, url, msg)
                            },
                            onDeleteFeedback = { id -> viewModel.deleteFeedback(id) },
                            onOpenFaq = { navController.navigate("faq") },
                            onBack = { navController.popBackStack() },
                        )
                    }
                    composable("legal/{section}") { entry ->
                        val section = entry.arguments?.getString("section") ?: "terms"
                        LegalScreen(
                            initialSection = section,
                            onBack = { navController.popBackStack() },
                        )
                    }
                }
            }
        }
        }

        // Subtle bottom gradient scrim so scrolling card text fades behind the floating dock
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(128.dp)
                .align(Alignment.BottomCenter)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color(0x9905040A),
                            Color(0xE605040A),
                        )
                    )
                ),
        )

        // Floating SpotinBot orb positioned cleanly above the floating capsule dock
        com.spotin.app.ui.components.SpotinBotFab(
            onClick = { showAssistant = true },
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(end = 16.dp, bottom = 86.dp),
        )

        // Floating Liquid Glass capsule bottom navigation dock (all 5 tabs)
        FloatingGlassBottomDock(
            currentDestination = currentDestination,
            onSelectTab = { navigateToTab(it) },
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 10.dp),
        )
    }
    }

    activeDetail?.let { detail ->
        LaunchedEffect(detail) {
            if (detail is DetailContent.NearbyDetail) {
                viewModel.loadEventSocial(detail.item)
            }
        }
        val targetId = when (detail) {
            is DetailContent.TitleDetail -> detail.item.id
            is DetailContent.NewsDetail -> detail.item.id
            is DetailContent.NearbyDetail -> detail.item.id
            is DetailContent.SportDetail -> detail.id
        }
        SpotinDetailBottomSheet(
            detail = detail,
            isSaved = state.savedIds.contains(targetId),
            isGoing = state.rsvpEventIds.contains(targetId),
            isReminded = state.reminderIds.contains(targetId),
            watchStatus = state.watchStatuses[targetId],
            watchedEpisode = state.watchedEpisodes[targetId] ?: 0,
            reviews = state.reviewsByTarget[targetId].orEmpty(),
            comments = state.commentsByTarget[targetId].orEmpty(),
            eventMembers = state.eventMembersByEvent[targetId].orEmpty(),
            eventMessages = state.eventMessagesByEvent[targetId].orEmpty(),
            currentUserId = state.currentUserId,
            isGuest = state.isGuest,
            eventSocialError = state.eventSocialError,
            onToggleSave = { viewModel.toggleSaved(it) },
            onToggleRsvp = { viewModel.toggleRsvp(it) },
            onToggleReminder = { viewModel.toggleReminder(it) },
            onSetWatchStatus = { id, status -> viewModel.setWatchStatus(id, status) },
            onMarkEpisodeWatched = { id, ep -> viewModel.markEpisodeWatched(id, ep) },
            onAddReview = { id, stars, text, tag -> viewModel.addReview(id, stars, text, tag) },
            onAddComment = { id, text, ep -> viewModel.addComment(id, text, ep) },
            onJoinOrRequestEvent = { ev -> viewModel.joinOrRequestEvent(ev) },
            onSendEventMessage = { ev, text -> viewModel.sendEventMessage(ev, text) },
            onDeleteEventMessage = { ev, msgId -> viewModel.deleteEventMessage(ev, msgId) },
            onPlanWatchParty = { prefill ->
                watchPartyPrefill = prefill.copy(
                    city = prefill.city ?: state.activeLocation?.city ?: "Visakhapatnam",
                )
                showHostSheet = true
            },
            onDismiss = { activeDetail = null },
        )
    }

    if (showLocationSheet) {
        com.spotin.app.ui.components.LocationPickerSheet(
            activeLocation = state.activeLocation,
            onSelectLocation = { viewModel.setActiveLocation(it) },
            onClearLocation = { viewModel.clearActiveLocation() },
            onDismiss = { showLocationSheet = false },
        )
    }

    if (showHostSheet) {
        SubmitEventSheet(
            defaultCity = state.activeLocation?.city ?: "Visakhapatnam",
            prefill = watchPartyPrefill,
            onCreateEvent = { title, category, city, stateName, venue, dateLabel, orgType, orgName, isPrivate, joinMode, isFree, fee, maxGuests, whatToBring, sourceUrl ->
                viewModel.createEvent(
                    title = title,
                    category = category,
                    city = city,
                    state = stateName,
                    venue = venue,
                    dateLabel = dateLabel,
                    organizerType = orgType,
                    organizerName = orgName,
                    isPrivate = isPrivate,
                    joinMode = joinMode,
                    isFree = isFree,
                    entryFee = fee,
                    maxGuests = maxGuests,
                    whatToBring = whatToBring,
                    sourceUrl = sourceUrl,
                )
            },
            onOpenEventDetail = { item -> activeDetail = DetailContent.NearbyDetail(item) },
            onDismiss = {
                showHostSheet = false
                watchPartyPrefill = null
            },
        )
    }

    if (showAssistant) {
        SpotinAssistantSheet(
            state = state,
            onOpenDetail = { activeDetail = it },
            onOpenHostEvent = { showHostSheet = true },
            onOpenNearby = { navigateToTab(SpotinTab.NEARBY.route) },
            onOpenSports = { navigateToTab(SpotinTab.SPORTS.route) },
            onDismiss = { showAssistant = false },
        )
    }

    if (showMenuSheet) {
        SpotinMenuSheet(
            isGuest = state.isGuest,
            feedbackCount = state.feedbackItems.size,
            onOpenFaq = { navController.navigate("faq") },
            onOpenFeedback = {
                feedbackInitialCategory = "General Feedback"
                navController.navigate("feedback")
            },
            onOpenCalendar = { navController.navigate("calendar") },
            onOpenHostEvent = {
                watchPartyPrefill = null
                showHostSheet = true
            },
            onOpenProfile = { navigateToTab(SpotinTab.PROFILE.route) },
            onOpenLegal = { section -> navController.navigate("legal/$section") },
            onDismiss = { showMenuSheet = false },
        )
    }
}

@Composable
private fun FloatingGlassBottomDock(
    currentDestination: androidx.navigation.NavDestination?,
    onSelectTab: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val activeAccent = LocalSpotinTabAccent.current
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(32.dp),
        color = SpotinFloatingDockBg,
        border = BorderStroke(1.dp, activeAccent.borderTint.copy(alpha = 0.72f)),
        shadowElevation = 10.dp,
    ) {
        Box {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SpotinTab.entries.forEach { tab ->
                    val selected = currentDestination?.hierarchy?.any { it.route == tab.route } == true
                    val tabAccent = tabAccentForRoute(tab.route)
                    val interactionSource = remember { MutableInteractionSource() }
                    val pressed by interactionSource.collectIsPressedAsState()
                    val scale by animateFloatAsState(
                        targetValue = when {
                            pressed -> 0.92f
                            selected -> 1.0f
                            else -> 0.97f
                        },
                        animationSpec = spring(
                            dampingRatio = Spring.DampingRatioMediumBouncy,
                            stiffness = Spring.StiffnessMedium,
                        ),
                        label = "dockItemScale",
                    )
                    val contentTint by animateColorAsState(
                        targetValue = if (selected) Color.White else SpotinDockInactiveTint,
                        animationSpec = tween(durationMillis = 180),
                        label = "dockTint",
                    )
                    val pillModifier = if (selected) {
                        Modifier
                            .scale(scale)
                            .clip(RoundedCornerShape(24.dp))
                            .background(tabAccent.activePillBrush, RoundedCornerShape(24.dp))
                            .border(1.dp, tabAccent.activeBorder, RoundedCornerShape(24.dp))
                            .clickable(
                                interactionSource = interactionSource,
                                indication = null,
                                onClick = { onSelectTab(tab.route) },
                            )
                    } else {
                        Modifier
                            .scale(scale)
                            .clip(RoundedCornerShape(24.dp))
                            .clickable(
                                interactionSource = interactionSource,
                                indication = null,
                                onClick = { onSelectTab(tab.route) },
                            )
                    }

                    Box(modifier = pillModifier) {
                        Row(
                            modifier = Modifier.padding(
                                horizontal = if (selected) 14.dp else 11.dp,
                                vertical = 10.dp,
                            ),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = tab.label,
                                tint = contentTint,
                                modifier = Modifier.size(20.dp),
                            )
                            AnimatedVisibility(
                                visible = selected,
                                enter = fadeIn(tween(150)) + expandHorizontally(tween(180)),
                                exit = fadeOut(tween(120)) + shrinkHorizontally(tween(150)),
                            ) {
                                Text(
                                    text = tab.label,
                                    color = Color.White,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .align(Alignment.TopCenter)
                    .padding(horizontal = 24.dp)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                Color.Transparent,
                                SpotinGlassInnerHighlight,
                                Color.Transparent,
                            )
                        )
                    ),
            )
        }
    }
}
