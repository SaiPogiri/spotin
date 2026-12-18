package com.spotin.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.VerificationBadgeChip
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private val Cities = listOf("All", "Visakhapatnam", "Hyderabad", "Bengaluru")

@Composable
fun NearbyScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
) {
    var selectedCity by remember { mutableStateOf("All") }
    var radiusKm by remember { mutableFloatStateOf(25f) }

    val filtered = remember(state.nearbyItems, selectedCity, radiusKm) {
        state.nearbyItems.filter { item ->
            val cityMatch = selectedCity == "All" || item.city.equals(selectedCity, ignoreCase = true)
            val distMatch = item.distanceKm <= radiusKm
            cityMatch && distMatch
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text("Local Discovery", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                Text("Explore Nearby", style = MaterialTheme.typography.displaySmall, color = SpotinTextPrimary)
                Text(
                    "Choose a city to browse local events, dining offers, and neighborhood perks.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
            }
        }

        item {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(Cities) { city ->
                    val active = selectedCity == city
                    FilterChip(
                        selected = active,
                        onClick = { selectedCity = city },
                        label = { Text(city) },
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
        }

        item {
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                color = ObsidianSurface,
            ) {
                Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Search Radius", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                        Text(
                            text = "${radiusKm.toInt()} km",
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                        )
                    }
                    Slider(
                        value = radiusKm,
                        onValueChange = { radiusKm = it },
                        valueRange = 2f..50f,
                        colors = SliderDefaults.colors(
                            thumbColor = ElectricCyan,
                            activeTrackColor = ElectricCyan,
                            inactiveTrackColor = SpotinBorder,
                        ),
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .padding(horizontal = 16.dp)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                    color = ObsidianSurface,
                ) {
                    Text(
                        text = "No listings within ${radiusKm.toInt()} km for $selectedCity. Try expanding your radius.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SpotinTextMuted,
                        modifier = Modifier.padding(20.dp),
                    )
                }
            }
        }

        items(filtered, key = { it.id }) { item ->
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(20.dp))
                    .clickable { onOpenDetail(DetailContent.NearbyDetail(item)) },
                color = ObsidianSurface,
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
                        VerificationBadgeChip(item.verificationStatus)
                        Text(
                            text = "${String.format("%.1f", item.distanceKm)} km away",
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextMuted,
                        )
                    }

                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.titleLarge,
                        color = SpotinTextPrimary,
                    )
                    Text(
                        text = item.subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.LocationOn,
                                contentDescription = null,
                                tint = ElectricIndigo,
                                modifier = Modifier.size(15.dp),
                            )
                            Text(
                                text = "${item.city} · ${item.dateLabel}",
                                style = MaterialTheme.typography.labelSmall,
                                color = SpotinTextMuted,
                            )
                        }

                        Text(
                            text = if (item.isOffer) {
                                Formatting.formatLocalCurrency(item.minBill, item.city)
                            } else if ((item.minBill ?: 0.0) <= 0.0) {
                                "Free"
                            } else {
                                Formatting.formatLocalCurrency(item.minBill, item.city)
                            },
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
    }
}
