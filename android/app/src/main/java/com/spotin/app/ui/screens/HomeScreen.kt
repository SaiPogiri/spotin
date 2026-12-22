package com.spotin.app.ui.screens

import android.util.Log
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Newspaper
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.model.toNearbyItem
import com.spotin.app.ui.components.LivePulseDot
import com.spotin.app.ui.components.PosterCard
import com.spotin.app.ui.theme.AccentAnimeMagenta
import com.spotin.app.ui.theme.AccentCommunityViolet
import com.spotin.app.ui.theme.AccentEventsEmerald
import com.spotin.app.ui.theme.AccentLiveCoral
import com.spotin.app.ui.theme.AccentMoviesAmber
import com.spotin.app.ui.theme.AccentSeriesIndigo
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.LocalSpotinTabAccent
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinGlassCardFill
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import kotlinx.coroutines.delay

private data class SpotlightSlide(
    val id: String,
    val badge: String,
    val accent: Color,
    val title: String,
    val subtitle: String,
    val imageUrl: String?,
    val detail: DetailContent,
)

private data class VibeMatch(
    val id: String,
    val badge: String,
    val accent: Color,
    val title: String,
    val subtitle: String,
    val imageUrl: String?,
    val rating: Double? = null,
    val detail: DetailContent,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    state: SpotinUiState,
    onRefresh: () -> Unit,
    onOpenDetail: (DetailContent) -> Unit,
    onExploreEntertainment: () -> Unit,
    onOpenSports: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenNearby: () -> Unit,
    onOpenLocationPicker: () -> Unit = {},
) {
    val context = LocalContext.current
    val spotlightItems = remember(state.entertainment, state.liveHighlights, state.nearbyItems) {
        val seen = mutableSetOf<String>()
        val slides = mutableListOf<SpotlightSlide>()

        val movies = state.entertainment.filter { it.type.equals("movie", ignoreCase = true) }
        val anime = state.entertainment.filter { it.type.equals("anime", ignoreCase = true) }
        val series = state.entertainment.filter {
            !it.type.equals("movie", ignoreCase = true) && !it.type.equals("anime", ignoreCase = true)
        }

        fun tryAdd(slide: SpotlightSlide) {
            val norm = slide.title.trim().lowercase()
            if (slides.size < 10 && norm.isNotEmpty() && seen.add(norm)) {
                slides.add(slide)
            }
        }

        movies.take(2).forEach {
            tryAdd(SpotlightSlide("m_${it.id}", "Movie", AccentMoviesAmber, it.title, it.synopsis, it.posterUrl, DetailContent.TitleDetail(it)))
        }
        anime.take(2).forEach {
            tryAdd(SpotlightSlide("a_${it.id}", "Anime", AccentAnimeMagenta, it.title, it.synopsis, it.posterUrl, DetailContent.TitleDetail(it)))
        }
        series.take(2).forEach {
            tryAdd(SpotlightSlide("s_${it.id}", "Series", AccentSeriesIndigo, it.title, it.synopsis, it.posterUrl, DetailContent.TitleDetail(it)))
        }
        state.liveHighlights.take(2).forEach {
            tryAdd(SpotlightSlide("l_${it.id}", it.badge, AccentLiveCoral, it.title, it.subtitle, null, it.detail))
        }
        state.nearbyItems.take(2).forEach {
            tryAdd(SpotlightSlide("n_${it.id}", "Nearby Event", AccentEventsEmerald, it.title, "${it.venueOrBrand} · ${it.city}", null, DetailContent.NearbyDetail(it)))
        }
        state.entertainment.forEach {
            tryAdd(
                SpotlightSlide(
                    "e_${it.id}",
                    it.type.replaceFirstChar { c -> c.uppercase() },
                    ElectricCyan,
                    it.title,
                    it.synopsis,
                    it.posterUrl,
                    DetailContent.TitleDetail(it),
                ),
            )
        }
        slides.toList()
    }
    val pagerState = rememberPagerState(pageCount = { maxOf(1, spotlightItems.size) })
    val coroutineScope = rememberCoroutineScope()
    var autoAdvanceKey by remember { mutableStateOf(0) }
    var selectedMood by remember { mutableStateOf("Weekend Plans") }
    val moods = listOf("Need a Laugh", "Late Night Binge", "Weekend Plans", "Free Tonight")

    fun goToSpotlightPage(index: Int) {
        if (spotlightItems.isEmpty()) return
        val wrapped = ((index % spotlightItems.size) + spotlightItems.size) % spotlightItems.size
        autoAdvanceKey += 1
        coroutineScope.launch {
            pagerState.animateScrollToPage(wrapped)
        }
    }

    LaunchedEffect(spotlightItems.size, pagerState.isScrollInProgress, autoAdvanceKey) {
        if (spotlightItems.size <= 1 || pagerState.isScrollInProgress) return@LaunchedEffect
        while (true) {
            delay(5000L)
            if (!pagerState.isScrollInProgress) {
                val nextPage = (pagerState.currentPage + 1) % spotlightItems.size
                pagerState.animateScrollToPage(nextPage)
            }
        }
    }

    val tabAccent = LocalSpotinTabAccent.current

    PullToRefreshBox(
        isRefreshing = state.isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(top = 6.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp),
        ) {
        if (state.loadError != null) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = ObsidianSurfaceElevated,
                    border = androidx.compose.foundation.BorderStroke(1.dp, AccentLiveCoral.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .clickable { onRefresh() },
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = state.loadError,
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextPrimary,
                            modifier = Modifier.weight(1f),
                        )
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "Retry",
                            tint = ElectricCyan,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }
        }

        // 1. Live & Happening Now Strip
        if (state.liveHighlights.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = Color(0x0FFFFFFF),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x1FFFFFFF)),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                            ) {
                                LivePulseDot()
                                Text(
                                    text = "Live & Happening Now",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = SpotinTextPrimary,
                                )
                            }
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = if (state.activeLocation?.isDetected == true) {
                                    tabAccent.activePillBg
                                } else {
                                    SpotinGlassCardFill
                                },
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(50))
                                    .clickable(onClick = onOpenLocationPicker),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.LocationOn,
                                        contentDescription = null,
                                        tint = ElectricIndigo,
                                        modifier = Modifier.size(13.dp),
                                    )
                                    Text(
                                        text = state.activeLocation?.label ?: "India",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SpotinTextPrimary,
                                        maxLines = 1,
                                    )
                                }
                            }
                            Text(
                                text = "Nearby",
                                style = MaterialTheme.typography.labelLarge,
                                color = AccentEventsEmerald,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable(onClick = onOpenNearby)
                                    .padding(horizontal = 4.dp, vertical = 4.dp),
                            )
                        }
                    }

                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        items(state.liveHighlights, key = { it.id }) { highlight ->
                            Surface(
                                modifier = Modifier
                                    .width(230.dp)
                                    .clip(RoundedCornerShape(18.dp))
                                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp))
                                    .clickable { onOpenDetail(highlight.detail) },
                                color = SpotinGlassCardFill,
                            ) {
                                Column(
                                    modifier = Modifier.padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        if (highlight.isLive) LivePulseDot()
                                        Text(
                                            text = highlight.badge,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (highlight.isLive) AccentLiveCoral else AccentEventsEmerald,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                    }
                                    Text(
                                        text = highlight.title,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = SpotinTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = highlight.subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SpotinTextMuted,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. Auto-Sliding Featured Spotlight Carousel
        if (spotlightItems.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    HorizontalPager(
                        state = pagerState,
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        pageSpacing = 12.dp,
                    ) { page ->
                        val hero = spotlightItems[page]
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(255.dp)
                                .clip(RoundedCornerShape(24.dp))
                                .border(1.dp, SpotinBorder, RoundedCornerShape(24.dp))
                                .background(
                                    Brush.linearGradient(
                                        colors = listOf(Color(0xFF1C1433), Color(0xFF2E1E59), Color(0xFF140E24))
                                    )
                                )
                                .clickable { onOpenDetail(hero.detail) }
                        ) {
                            val resolvedHeroUrl = remember(hero.imageUrl) {
                                Formatting.resolveImageUrl(hero.imageUrl)
                            }
                            var heroImageFailed by remember(resolvedHeroUrl) { mutableStateOf(false) }
                            if (resolvedHeroUrl != null && !heroImageFailed) {
                                AsyncImage(
                                    model = resolvedHeroUrl,
                                    contentDescription = hero.title,
                                    contentScale = ContentScale.Crop,
                                    onError = { error ->
                                        heroImageFailed = true
                                        Log.w(
                                            "SpotinImage",
                                            "Hero failed: $resolvedHeroUrl (${error.result.throwable.message})"
                                        )
                                    },
                                    modifier = Modifier.fillMaxSize(),
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            colors = listOf(Color(0x330B0714), Color(0xEC0B0714))
                                        )
                                    )
                            )
                            Column(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(hero.accent)
                                        .padding(horizontal = 10.dp, vertical = 4.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.AutoAwesome,
                                        contentDescription = null,
                                        tint = ObsidianBg,
                                        modifier = Modifier.size(13.dp),
                                    )
                                    Text(
                                        text = hero.badge,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ObsidianBg,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }

                                Text(
                                    text = hero.title,
                                    style = MaterialTheme.typography.headlineSmall,
                                    color = Color.White,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (hero.subtitle.isNotBlank()) {
                                    Text(
                                        text = hero.subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color(0xFFD5E1F0),
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Button(
                                        onClick = { onOpenDetail(hero.detail) },
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = ElectricCyan,
                                            contentColor = Color.White,
                                        ),
                                        shape = RoundedCornerShape(12.dp),
                                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                                    ) {
                                        Text("Explore", fontWeight = FontWeight.SemiBold)
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Icon(Icons.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(16.dp))
                                    }
                                    IconButton(
                                        onClick = {
                                            Formatting.shareSpotinItem(
                                                context = context,
                                                id = hero.id,
                                                title = hero.title,
                                                subtitle = hero.subtitle,
                                            )
                                        },
                                        modifier = Modifier
                                            .size(38.dp)
                                            .clip(CircleShape)
                                            .background(Color(0x880B0714)),
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Share,
                                            contentDescription = "Share ${hero.title}",
                                            tint = Color.White,
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (spotlightItems.size > 1) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            IconButton(
                                onClick = { goToSpotlightPage(pagerState.currentPage - 1) },
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(SpotinGlassCardFill)
                                    .border(1.dp, tabAccent.borderTint, CircleShape),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ChevronLeft,
                                    contentDescription = "Previous slide",
                                    tint = SpotinTextPrimary,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                            Row(
                                modifier = Modifier
                                    .padding(horizontal = 10.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(SpotinGlassCardFill)
                                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(50))
                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                for (index in spotlightItems.indices) {
                                    val active = pagerState.currentPage == index
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(50))
                                            .clickable { goToSpotlightPage(index) }
                                            .padding(horizontal = 4.dp, vertical = 8.dp),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .height(7.dp)
                                                .width(if (active) 22.dp else 7.dp)
                                                .clip(RoundedCornerShape(50))
                                                .background(if (active) tabAccent.primary else SpotinBorder),
                                        )
                                    }
                                }
                            }
                            IconButton(
                                onClick = { goToSpotlightPage(pagerState.currentPage + 1) },
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(SpotinGlassCardFill)
                                    .border(1.dp, tabAccent.borderTint, CircleShape),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ChevronRight,
                                    contentDescription = "Next slide",
                                    tint = SpotinTextPrimary,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. Mood / Vibe Picker
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Pick Your Vibe",
                    style = MaterialTheme.typography.titleLarge,
                    color = SpotinTextPrimary,
                    modifier = Modifier.padding(horizontal = 16.dp),
                )
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    items(moods) { mood ->
                        val active = selectedMood == mood
                        FilterChip(
                            selected = active,
                            onClick = { selectedMood = mood },
                            label = { Text(mood) },
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = true,
                                selected = active,
                                borderColor = Color(0x24FFFFFF),
                                selectedBorderColor = tabAccent.activeBorder,
                            ),
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = tabAccent.activePillBg,
                                selectedLabelColor = Color.White,
                                containerColor = Color(0x0FFFFFFF),
                                labelColor = SpotinTextMuted,
                            ),
                        )
                    }
                }
                var vibeMatchIndex by remember(selectedMood) { mutableIntStateOf(0) }
                val vibeMatches = remember(
                    selectedMood,
                    state.entertainment,
                    state.nearbyItems,
                    state.localSportsEvents,
                ) {
                    val nearbyPool = (
                        state.nearbyItems.filter { !it.isOffer } +
                            state.localSportsEvents.map { it.toNearbyItem() }
                        ).distinctBy { it.id }

                    when (selectedMood) {
                        "Need a Laugh" -> {
                            val comedyTitles = state.entertainment.filter { item ->
                                item.genres.any { g ->
                                    g.contains("Comedy", ignoreCase = true) ||
                                        g.contains("Slice", ignoreCase = true) ||
                                        g.contains("Family", ignoreCase = true) ||
                                        g.contains("Adventure", ignoreCase = true)
                                } || item.title.contains("comedy", ignoreCase = true) ||
                                    item.synopsis.contains("comedy", ignoreCase = true) ||
                                    item.synopsis.contains("laugh", ignoreCase = true) ||
                                    item.synopsis.contains("hilarious", ignoreCase = true)
                            }.sortedByDescending { it.rating ?: 0.0 }
                            val comedyEvents = nearbyPool.filter {
                                it.category.contains("Comedy", ignoreCase = true) ||
                                    it.title.contains("comedy", ignoreCase = true) ||
                                    it.title.contains("stand-up", ignoreCase = true)
                            }
                            val picks = buildList {
                                comedyEvents.forEach { ev ->
                                    add(
                                        VibeMatch(
                                            id = "vibe_ev_${ev.id}",
                                            badge = "Comedy Event",
                                            accent = AccentMoviesAmber,
                                            title = ev.title,
                                            subtitle = "${ev.venueOrBrand} · ${ev.city} · ${ev.dateLabel}",
                                            imageUrl = null,
                                            detail = DetailContent.NearbyDetail(ev),
                                        )
                                    )
                                }
                                (comedyTitles.ifEmpty { state.entertainment.sortedByDescending { it.rating ?: 0.0 } })
                                    .take(8)
                                    .forEach { item ->
                                        add(
                                            VibeMatch(
                                                id = "vibe_ent_${item.id}",
                                                badge = item.genres.firstOrNull() ?: item.type.replaceFirstChar { it.uppercase() },
                                                accent = AccentMoviesAmber,
                                                title = item.title,
                                                subtitle = item.synopsis.ifBlank { "${item.type.replaceFirstChar { it.uppercase() }} · ${Formatting.friendlySourceName(item.source)}" },
                                                imageUrl = item.posterUrl,
                                                rating = item.rating,
                                                detail = DetailContent.TitleDetail(item),
                                            )
                                        )
                                    }
                            }
                            picks
                        }
                        "Late Night Binge" -> {
                            val binge = state.entertainment.filter {
                                it.type.equals("series", ignoreCase = true) ||
                                    it.type.equals("anime", ignoreCase = true)
                            }.sortedByDescending { it.rating ?: 0.0 }
                            (binge.ifEmpty { state.entertainment })
                                .take(8)
                                .map { item ->
                                    val isAnime = item.type.equals("anime", ignoreCase = true)
                                    VibeMatch(
                                        id = "vibe_binge_${item.id}",
                                        badge = if (isAnime) "Anime Binge" else "Series Binge",
                                        accent = if (isAnime) AccentAnimeMagenta else AccentSeriesIndigo,
                                        title = item.title,
                                        subtitle = item.synopsis.ifBlank { Formatting.friendlySourceName(item.source) },
                                        imageUrl = item.posterUrl,
                                        rating = item.rating,
                                        detail = DetailContent.TitleDetail(item),
                                    )
                                }
                        }
                        "Free Tonight" -> {
                            val freeEvents = nearbyPool.filter { (it.minBill ?: 1.0) <= 0.0 }
                                .sortedBy { it.distanceKm }
                            val pool = freeEvents.ifEmpty {
                                nearbyPool.sortedWith(compareBy({ it.minBill ?: Double.MAX_VALUE }, { it.distanceKm }))
                            }
                            pool.take(8).map { ev ->
                                val feeLabel = if ((ev.minBill ?: 0.0) <= 0.0) {
                                    "Free Entry"
                                } else {
                                    Formatting.formatLocalCurrency(ev.minBill, ev.city)
                                }
                                VibeMatch(
                                    id = "vibe_free_${ev.id}",
                                    badge = feeLabel,
                                    accent = AccentEventsEmerald,
                                    title = ev.title,
                                    subtitle = "${ev.venueOrBrand} · ${ev.city} · ${ev.dateLabel}",
                                    imageUrl = null,
                                    detail = DetailContent.NearbyDetail(ev),
                                )
                            }
                        }
                        else -> { // "Weekend Plans"
                            nearbyPool
                                .sortedBy { it.distanceKm }
                                .take(8)
                                .map { ev ->
                                    val feeLabel = if ((ev.minBill ?: 0.0) <= 0.0) {
                                        "Free"
                                    } else {
                                        Formatting.formatLocalCurrency(ev.minBill, ev.city)
                                    }
                                    VibeMatch(
                                        id = "vibe_wknd_${ev.id}",
                                        badge = ev.category.ifBlank { "Weekend Plan" },
                                        accent = ElectricCyan,
                                        title = ev.title,
                                        subtitle = "${ev.venueOrBrand} · ${ev.city} · $feeLabel · ${String.format("%.1f", ev.distanceKm)} km",
                                        imageUrl = null,
                                        detail = DetailContent.NearbyDetail(ev),
                                    )
                                }
                        }
                    }
                }
                val safeVibeIndex = if (vibeMatches.isEmpty()) 0 else vibeMatchIndex % vibeMatches.size
                val activeMatch = vibeMatches.getOrNull(safeVibeIndex)

                if (activeMatch != null) {
                    AnimatedContent(
                        targetState = activeMatch,
                        transitionSpec = { fadeIn(tween(180)) togetherWith fadeOut(tween(140)) },
                        label = "vibeMatchCard",
                    ) { match ->
                        val resolvedArt = remember(match.imageUrl) {
                            Formatting.resolveImageUrl(match.imageUrl)
                        }
                        var artFailed by remember(resolvedArt) { mutableStateOf(false) }

                        Surface(
                            modifier = Modifier
                                .padding(horizontal = 16.dp)
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .border(1.dp, match.accent.copy(alpha = 0.42f), RoundedCornerShape(18.dp))
                                .clickable { onOpenDetail(match.detail) },
                            color = SpotinGlassCardFill,
                            shape = RoundedCornerShape(18.dp),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Box(
                                    modifier = Modifier
                                        .width(68.dp)
                                        .height(86.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(
                                            Brush.linearGradient(
                                                colors = listOf(
                                                    match.accent.copy(alpha = 0.34f),
                                                    Color(0xFF15131E),
                                                )
                                            )
                                        ),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    if (resolvedArt != null && !artFailed) {
                                        AsyncImage(
                                            model = resolvedArt,
                                            contentDescription = match.title,
                                            contentScale = ContentScale.Crop,
                                            onError = { artFailed = true },
                                            modifier = Modifier.fillMaxSize(),
                                        )
                                    } else {
                                        Icon(
                                            imageVector = if (match.detail is DetailContent.NearbyDetail) {
                                                Icons.Rounded.LocationOn
                                            } else {
                                                Icons.Rounded.AutoAwesome
                                            },
                                            contentDescription = null,
                                            tint = match.accent,
                                            modifier = Modifier.size(28.dp),
                                        )
                                    }
                                }

                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(5.dp),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        Surface(
                                            color = match.accent.copy(alpha = 0.18f),
                                            shape = RoundedCornerShape(50),
                                        ) {
                                            Text(
                                                text = match.badge,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = match.accent,
                                                fontWeight = FontWeight.SemiBold,
                                                maxLines = 1,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                            )
                                        }
                                        match.rating?.let { score ->
                                            Text(
                                                text = "★ ${String.format("%.1f", score)}",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = AccentMoviesAmber,
                                                fontWeight = FontWeight.SemiBold,
                                            )
                                        }
                                    }

                                    Text(
                                        text = match.title,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = SpotinTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )

                                    Text(
                                        text = match.subtitle,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SpotinTextMuted,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = "Tap for details · ${safeVibeIndex + 1}/${vibeMatches.size}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = SpotinTextMuted,
                                        )
                                        if (vibeMatches.size > 1) {
                                            Surface(
                                                onClick = { vibeMatchIndex = (safeVibeIndex + 1) % vibeMatches.size },
                                                color = Color(0x1FFFFFFF),
                                                shape = RoundedCornerShape(50),
                                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0x2EFFFFFF)),
                                            ) {
                                                Row(
                                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                                                ) {
                                                    Text(
                                                        text = "Next pick",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = SpotinTextPrimary,
                                                        fontWeight = FontWeight.SemiBold,
                                                    )
                                                    Icon(
                                                        imageVector = Icons.Rounded.ChevronRight,
                                                        contentDescription = "Cycle match",
                                                        tint = SpotinTextPrimary,
                                                        modifier = Modifier.size(14.dp),
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. Trending Movies, Series & Anime Carousel
        item {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Trending Now",
                        style = MaterialTheme.typography.titleLarge,
                        color = SpotinTextPrimary,
                    )
                    Text(
                        text = "See all",
                        style = MaterialTheme.typography.labelLarge,
                        color = ElectricCyan,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable(onClick = onExploreEntertainment)
                            .padding(horizontal = 6.dp, vertical = 4.dp),
                    )
                }

                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(state.entertainment.take(10), key = { it.id }) { item ->
                        PosterCard(
                            item = item,
                            modifier = Modifier.width(164.dp),
                            onClick = { onOpenDetail(DetailContent.TitleDetail(item)) },
                        )
                    }
                }
            }
        }

        // 5. Organizing an Event? Banner
        item {
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(22.dp)),
                color = SpotinGlassCardFill,
                shape = RoundedCornerShape(22.dp),
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        text = "Public & Private Invite-Only Events",
                        style = MaterialTheme.typography.labelSmall,
                        color = AccentCommunityViolet,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "Hosting an Event or Gathering?",
                        style = MaterialTheme.typography.titleLarge,
                        color = SpotinTextPrimary,
                    )
                    Text(
                        text = "Plan a movie night, picnic, potluck, workshop, or public meetup—share openly or via a private invite link.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                    Button(
                        onClick = onOpenNearby,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AccentEventsEmerald,
                            contentColor = ObsidianBg,
                        ),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("Explore Nearby", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        // 6. Latest Updates
        item {
            Text(
                text = "Latest News & Updates",
                style = MaterialTheme.typography.titleLarge,
                color = SpotinTextPrimary,
                modifier = Modifier.padding(horizontal = 16.dp),
            )
        }

        items(state.newsUpdates.take(8), key = { it.id }) { update ->
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp))
                    .clickable { onOpenDetail(DetailContent.NewsDetail(update)) },
                color = SpotinGlassCardFill,
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Top,
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(ObsidianSurfaceElevated),
                        contentAlignment = Alignment.Center,
                    ) {
                        val resolvedNewsUrl = remember(update.imageUrl) {
                            Formatting.resolveImageUrl(update.imageUrl)
                        }
                        var newsImageFailed by remember(resolvedNewsUrl) { mutableStateOf(false) }
                        if (resolvedNewsUrl != null && !newsImageFailed) {
                            AsyncImage(
                                model = resolvedNewsUrl,
                                contentDescription = update.title,
                                contentScale = ContentScale.Crop,
                                onError = { error ->
                                    newsImageFailed = true
                                    Log.w(
                                        "SpotinImage",
                                        "News image failed: $resolvedNewsUrl (${error.result.throwable.message})"
                                    )
                                },
                                modifier = Modifier.fillMaxSize(),
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Rounded.Newspaper,
                                contentDescription = null,
                                tint = ElectricIndigo,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                    }

                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        val newsAccent = when {
                            update.category.contains("movie", ignoreCase = true) -> AccentMoviesAmber
                            update.category.contains("anime", ignoreCase = true) -> AccentAnimeMagenta
                            update.category.contains("sport", ignoreCase = true) -> AccentLiveCoral
                            update.category.contains("event", ignoreCase = true) -> AccentEventsEmerald
                            else -> AccentSeriesIndigo
                        }
                        Text(
                            text = "${update.sourceName} · ${Formatting.formatShortDate(update.publishedAt)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = newsAccent,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            text = update.title,
                            style = MaterialTheme.typography.titleMedium,
                            color = SpotinTextPrimary,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (update.summary.isNotBlank()) {
                            Text(
                                text = update.summary,
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = "Spotin · Discover. Rate. Gather.",
                    style = MaterialTheme.typography.labelMedium,
                    color = SpotinTextMuted,
                )
                Text(
                    text = "© 2026 Spotin. All rights reserved.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted.copy(alpha = 0.8f),
                )
            }
        }
        }
    }
}
