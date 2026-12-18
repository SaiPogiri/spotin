package com.spotin.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.PosterCard
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private val EntertainmentFilters = listOf("All", "Movies", "Series", "Anime")

@Composable
fun EntertainmentScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
) {
    var selectedFilter by remember { mutableStateOf("All") }

    val filtered = remember(state.entertainment, selectedFilter) {
        when (selectedFilter) {
            "Movies" -> state.entertainment.filter { it.type.equals("movie", ignoreCase = true) }
            "Series" -> state.entertainment.filter { it.type.equals("series", ignoreCase = true) }
            "Anime" -> state.entertainment.filter { it.type.equals("anime", ignoreCase = true) }
            else -> state.entertainment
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
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = "Watch & Discover",
                style = MaterialTheme.typography.labelSmall,
                color = ElectricCyan,
            )
            Text(
                text = "Entertainment",
                style = MaterialTheme.typography.displaySmall,
                color = SpotinTextPrimary,
            )
            Text(
                text = "Tap any title for synopsis, release dates, and official links.",
                style = MaterialTheme.typography.bodySmall,
                color = SpotinTextMuted,
            )
        }

        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(bottom = 12.dp),
        ) {
            items(EntertainmentFilters) { label ->
                val active = selectedFilter == label
                FilterChip(
                    selected = active,
                    onClick = { selectedFilter = label },
                    label = { Text(label) },
                    shape = RoundedCornerShape(50),
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = ObsidianSurface,
                        labelColor = SpotinTextMuted,
                        selectedContainerColor = ElectricCyan,
                        selectedLabelColor = ObsidianBg,
                    ),
                    border = FilterChipDefaults.filterChipBorder(
                        enabled = true,
                        selected = active,
                        borderColor = SpotinBorder,
                        selectedBorderColor = ElectricCyan,
                    ),
                )
            }
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.fillMaxSize(),
        ) {
            items(filtered, key = { it.id }) { item ->
                PosterCard(
                    item = item,
                    modifier = Modifier.fillMaxWidth(),
                    onClick = { onOpenDetail(DetailContent.TitleDetail(item)) },
                )
            }
        }
    }
}
