package com.spotin.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Directions
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.LivePulseDot
import com.spotin.app.ui.components.VerificationBadgeChip
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SportsScreen(
    state: SpotinUiState,
    onToggleRsvp: (String) -> Unit,
    onOpenDetail: (DetailContent) -> Unit,
    onRefresh: () -> Unit = {},
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableStateOf(0) }
    var selectedCity by remember { mutableStateOf("All Cities") }
    val cities = listOf("All Cities", "Visakhapatnam", "Hyderabad", "Bengaluru")

    val onlineHighlights = remember(state.liveHighlights) {
        state.liveHighlights.filter { it.detail is DetailContent.SportDetail }
    }

    val filteredLocalSports = remember(state.localSportsEvents, selectedCity) {
        if (selectedCity == "All Cities") {
            state.localSportsEvents
        } else {
            state.localSportsEvents.filter { it.city.equals(selectedCity, ignoreCase = true) }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Live Matches & Local Play",
                    style = MaterialTheme.typography.labelSmall,
                    color = ElectricCyan,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Sports",
                    style = MaterialTheme.typography.headlineMedium,
                    color = SpotinTextPrimary,
                )
            }
            IconButton(onClick = onRefresh, enabled = !state.isRefreshing) {
                if (state.isRefreshing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        color = ElectricCyan,
                        strokeWidth = 2.dp,
                    )
                } else {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = "Refresh live scores",
                        tint = SpotinTextMuted,
                    )
                }
            }
        }

        TabRow(
            selectedTabIndex = selectedTab,
            containerColor = ObsidianSurface,
            contentColor = ElectricCyan,
            indicator = { tabPositions ->
                Surface(
                    modifier = Modifier
                        .tabIndicatorOffset(tabPositions[selectedTab])
                        .height(3.dp),
                    color = ElectricCyan,
                ) {}
            },
        ) {
            Tab(
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
                text = { Text("Live & Online") },
            )
            Tab(
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
                text = { Text("Nearby Events (${filteredLocalSports.size})") },
            )
        }

        PullToRefreshBox(
            isRefreshing = state.isRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize(),
        ) {
        if (selectedTab == 0) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (onlineHighlights.isEmpty()) {
                    item {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                            color = ObsidianSurface,
                            shape = RoundedCornerShape(18.dp),
                        ) {
                            Column(
                                modifier = Modifier.padding(18.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = "No live matches in progress right now",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = SpotinTextPrimary,
                                )
                                Text(
                                    text = "Check back for cricket, football, and Formula 1 fixtures — or browse Nearby Events to play locally.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SpotinTextMuted,
                                )
                                Button(
                                    onClick = { selectedTab = 1 },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = ElectricCyan,
                                        contentColor = Color.White,
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Text("Browse Nearby Sports Events")
                                }
                            }
                        }
                    }
                } else {
                    items(onlineHighlights, key = { it.id }) { highlight ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
                                .clickable { onOpenDetail(highlight.detail) },
                            color = ObsidianSurface,
                            shape = RoundedCornerShape(18.dp),
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        if (highlight.isLive) LivePulseDot()
                                        Text(
                                            text = highlight.badge,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = ElectricCyan,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                    IconButton(
                                        onClick = {
                                            Formatting.shareSpotinItem(
                                                context = context,
                                                id = highlight.id,
                                                title = highlight.title,
                                                subtitle = highlight.subtitle,
                                            )
                                        },
                                        modifier = Modifier.size(30.dp),
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Share,
                                            contentDescription = "Share match",
                                            tint = SpotinTextMuted,
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }
                                Text(
                                    text = highlight.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = SpotinTextPrimary,
                                )
                                Text(
                                    text = highlight.subtitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SpotinTextMuted,
                                )
                            }
                        }
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(cities) { city ->
                            val selected = selectedCity == city
                            FilterChip(
                                selected = selected,
                                onClick = { selectedCity = city },
                                label = { Text(city) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricCyan,
                                    selectedLabelColor = ObsidianBg,
                                    containerColor = ObsidianSurfaceElevated,
                                    labelColor = SpotinTextMuted,
                                ),
                            )
                        }
                    }
                }

                items(filteredLocalSports, key = { it.id }) { event ->
                    val isGoing = state.rsvpEventIds.contains(event.id)
                    val goingTotal = event.baseGoingCount + if (isGoing) 1 else 0

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, SpotinBorder, RoundedCornerShape(20.dp)),
                        color = ObsidianSurface,
                        shape = RoundedCornerShape(20.dp),
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Text(
                                        text = "${event.sportType} · ${event.city}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ElectricCyan,
                                        fontWeight = FontWeight.SemiBold,
                                    )
                                    if (event.isVerifiedHost) {
                                        Icon(
                                            imageVector = Icons.Rounded.Verified,
                                            contentDescription = "Verified Host",
                                            tint = SpotinSuccess,
                                            modifier = Modifier.size(14.dp),
                                        )
                                    }
                                }
                                VerificationBadgeChip(event.verificationStatus)
                            }

                            Text(
                                text = event.title,
                                style = MaterialTheme.typography.titleMedium,
                                color = SpotinTextPrimary,
                            )

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.LocationOn,
                                    contentDescription = null,
                                    tint = ElectricCyan,
                                    modifier = Modifier.size(15.dp),
                                )
                                Text(
                                    text = "${event.venue} · ${String.format("%.1f", event.distanceKm)} km",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SpotinTextMuted,
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = event.dateLabel,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SpotinTextPrimary,
                                )
                                Text(
                                    text = "${Formatting.formatLocalCurrency(event.entryFee, event.city)} · $goingTotal going",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                OutlinedButton(
                                    onClick = { onToggleRsvp(event.id) },
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    if (isGoing) {
                                        Icon(
                                            imageVector = Icons.Rounded.CheckCircle,
                                            contentDescription = null,
                                            tint = SpotinSuccess,
                                            modifier = Modifier.size(16.dp),
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                    }
                                    Text(
                                        text = if (isGoing) "Going" else "I'm Going",
                                        color = if (isGoing) SpotinSuccess else SpotinTextPrimary,
                                    )
                                }

                                Button(
                                    onClick = {
                                        Formatting.openMapsDirections(
                                            context = context,
                                            destinationQuery = "${event.venue}, ${event.address}",
                                        )
                                    },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = ElectricCyan,
                                        contentColor = Color.White,
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Directions,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp),
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Navigate")
                                }

                                IconButton(
                                    onClick = {
                                        Formatting.shareSpotinItem(
                                            context = context,
                                            id = event.id,
                                            title = event.title,
                                            subtitle = "${event.venue}, ${event.city}",
                                        )
                                    },
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Share,
                                        contentDescription = "Share event",
                                        tint = SpotinTextMuted,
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
