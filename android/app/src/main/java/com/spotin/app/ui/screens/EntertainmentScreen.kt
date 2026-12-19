package com.spotin.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.spotin.app.data.IndiaLocations
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.PosterCard
import com.spotin.app.ui.theme.AccentViolet
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinChipInactiveBg
import com.spotin.app.ui.theme.SpotinChipInactiveText
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinViolet
import kotlinx.coroutines.delay

private val EntertainmentFilters = listOf("All", "Movies", "Series", "Anime")

@Composable
fun EntertainmentScreen(
    state: SpotinUiState,
    onSearchLiveMedia: suspend (String, (List<EntertainmentItem>) -> Unit) -> List<EntertainmentItem> = { _, _ -> emptyList() },
    onFetchRegional: suspend (String) -> List<EntertainmentItem> = { emptyList() },
    onOpenDetail: (DetailContent) -> Unit,
) {
    var selectedFilter by remember { mutableStateOf("All") }
    var selectedLanguage by remember { mutableStateOf("all") }
    var searchQuery by remember { mutableStateOf("") }
    var liveResults by remember { mutableStateOf<List<EntertainmentItem>>(emptyList()) }
    var regionalResults by remember { mutableStateOf<List<EntertainmentItem>>(emptyList()) }
    var isSearchingLive by remember { mutableStateOf(false) }

    LaunchedEffect(searchQuery) {
        val clean = searchQuery.trim()
        if (clean.length < 2) {
            liveResults = emptyList()
            isSearchingLive = false
            return@LaunchedEffect
        }
        isSearchingLive = true
        delay(180)
        liveResults = try {
            onSearchLiveMedia(clean) { partial ->
                liveResults = partial
            }
        } catch (_: Exception) {
            emptyList()
        }
        isSearchingLive = false
    }

    LaunchedEffect(selectedLanguage, state.entertainment.size) {
        if (selectedLanguage == "all") {
            regionalResults = emptyList()
            return@LaunchedEffect
        }
        val localCount = state.entertainment.count { item ->
            IndiaLocations.matchesLanguageFilter(
                item.language,
                "${item.title} ${item.genres.joinToString(" ")} ${item.synopsis}",
                selectedLanguage,
            )
        }
        if (localCount < 6) {
            isSearchingLive = true
            regionalResults = try {
                onFetchRegional(selectedLanguage)
            } catch (_: Exception) {
                emptyList()
            }
            isSearchingLive = false
        }
    }

    val combined = remember(state.entertainment, liveResults, regionalResults, searchQuery, selectedFilter, selectedLanguage) {
        val q = searchQuery.trim().lowercase()
        val mergedPool = buildList {
            val seen = mutableSetOf<String>()
            for (item in state.entertainment + regionalResults + liveResults) {
                val key = "${item.type.lowercase()}::${item.title.lowercase().replace(Regex("[^a-z0-9]+"), " ").trim()}"
                if (seen.add(key)) add(item)
            }
        }

        val queryFiltered = if (q.length >= 2) {
            mergedPool.filter { item ->
                item.title.lowercase().contains(q) ||
                    item.synopsis.lowercase().contains(q) ||
                    item.genres.any { it.lowercase().contains(q) } ||
                    (item.language?.lowercase()?.contains(q) == true)
            }
        } else {
            mergedPool
        }

        val langFiltered = queryFiltered.filter { item ->
            IndiaLocations.matchesLanguageFilter(
                item.language,
                "${item.title} ${item.genres.joinToString(" ")} ${item.synopsis}",
                selectedLanguage,
            )
        }

        when (selectedFilter) {
            "Movies" -> langFiltered.filter { it.type.equals("movie", ignoreCase = true) }
            "Series" -> langFiltered.filter { it.type.equals("series", ignoreCase = true) }
            "Anime" -> langFiltered.filter { it.type.equals("anime", ignoreCase = true) }
            else -> langFiltered
        }
    }

    val popularAcrossIndia = remember(combined, state.entertainment) {
        if (combined.size >= 6) {
            emptyList()
        } else {
            val shown = combined.map { it.id }.toSet()
            state.entertainment.filter { !shown.contains(it.id) }.take(6)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = "Watch & Discover",
                style = MaterialTheme.typography.labelSmall,
                color = AccentViolet,
            )
            Text(
                text = "Entertainment",
                style = MaterialTheme.typography.displaySmall,
                color = SpotinTextPrimary,
            )
            Text(
                text = "Search English, Telugu, Tamil, Hindi, Malayalam, Kannada & anime.",
                style = MaterialTheme.typography.bodySmall,
                color = SpotinTextMuted,
            )
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search movies, series, anime...", color = SpotinTextMuted) },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = AccentViolet) },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Clear", tint = SpotinTextMuted)
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = ObsidianSurface,
                    unfocusedContainerColor = ObsidianSurface,
                    focusedBorderColor = SpotinViolet,
                    unfocusedBorderColor = SpotinBorder,
                    focusedTextColor = SpotinTextPrimary,
                    unfocusedTextColor = SpotinTextPrimary,
                ),
                modifier = Modifier.fillMaxWidth(),
            )
            if (isSearchingLive) {
                LinearProgressIndicator(
                    color = AccentViolet,
                    trackColor = ObsidianSurface,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        // Format filter chips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f),
            ) {
                items(EntertainmentFilters) { label ->
                    val active = selectedFilter == label
                    FilterChip(
                        selected = active,
                        onClick = { selectedFilter = label },
                        label = { Text(label) },
                        shape = RoundedCornerShape(50),
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SpotinChipInactiveBg,
                            labelColor = SpotinChipInactiveText,
                            selectedContainerColor = SpotinViolet,
                            selectedLabelColor = Color.White,
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = active,
                            borderColor = SpotinBorder,
                            selectedBorderColor = SpotinViolet,
                        ),
                    )
                }
            }
            if (isSearchingLive) {
                CircularProgressIndicator(
                    color = AccentViolet,
                    strokeWidth = 2.dp,
                    modifier = Modifier
                        .padding(end = 16.dp)
                        .size(18.dp),
                )
            }
        }

        // Language / Region filter chips
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 10.dp),
        ) {
            items(IndiaLocations.languageOptions, key = { it.code }) { option ->
                val active = selectedLanguage == option.code
                FilterChip(
                    selected = active,
                    onClick = { selectedLanguage = option.code },
                    label = { Text(option.label) },
                    shape = RoundedCornerShape(50),
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = SpotinChipInactiveBg,
                        labelColor = SpotinChipInactiveText,
                        selectedContainerColor = SpotinViolet,
                        selectedLabelColor = Color.White,
                    ),
                    border = FilterChipDefaults.filterChipBorder(
                        enabled = true,
                        selected = active,
                        borderColor = SpotinBorder,
                        selectedBorderColor = SpotinViolet,
                    ),
                )
            }
        }

        if (combined.isEmpty() && popularAcrossIndia.isEmpty() && !isSearchingLive) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = if (searchQuery.trim().length >= 2) {
                        "No titles matched \"${searchQuery.trim()}\". Try another spelling or filter."
                    } else {
                        "No titles available right now."
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = SpotinTextMuted,
                )
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxSize(),
            ) {
                items(combined, key = { it.id }) { item ->
                    PosterCard(
                        item = item,
                        modifier = Modifier.fillMaxWidth(),
                        onClick = { onOpenDetail(DetailContent.TitleDetail(item)) },
                    )
                }

                if (popularAcrossIndia.isNotEmpty()) {
                    item(span = { GridItemSpan(2) }) {
                        Column(
                            modifier = Modifier.padding(top = 12.dp, bottom = 2.dp),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                text = "Popular across India",
                                style = MaterialTheme.typography.titleMedium,
                                color = SpotinTextPrimary,
                            )
                            Text(
                                text = "Trending picks to explore alongside your selected filter.",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }
                    items(popularAcrossIndia, key = { "pop_${it.id}" }) { item ->
                        PosterCard(
                            item = item,
                            modifier = Modifier.fillMaxWidth(),
                            onClick = { onOpenDetail(DetailContent.TitleDetail(item)) },
                        )
                    }
                }
            }
        }
    }
}
