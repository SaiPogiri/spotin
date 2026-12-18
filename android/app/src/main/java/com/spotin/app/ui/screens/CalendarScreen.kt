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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.spotin.app.data.CalendarBucket
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

@Composable
fun CalendarScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
) {
    val grouped = remember(state.entertainment) {
        state.entertainment
            .sortedBy { it.releaseDate ?: "9999-12-31" }
            .groupBy { Formatting.formatRelativeDayBucket(it.releaseDate) }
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
                Text("Release Guide", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                Text("Calendar", style = MaterialTheme.typography.displaySmall, color = SpotinTextPrimary)
                Text(
                    "Upcoming premieres and episode schedules grouped in your local time.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
            }
        }

        CalendarBucket.entries.forEach { bucket ->
            val rows = grouped[bucket].orEmpty()
            if (rows.isNotEmpty()) {
                item(key = "header_${bucket.name}") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = null,
                            tint = if (bucket == CalendarBucket.TODAY) ElectricCyan else ElectricIndigo,
                            modifier = Modifier.size(18.dp),
                        )
                        Text(
                            text = bucket.label,
                            style = MaterialTheme.typography.titleMedium,
                            color = SpotinTextPrimary,
                        )
                        Text(
                            text = "(${rows.size})",
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextMuted,
                        )
                    }
                }

                items(rows, key = { "${bucket.name}_${it.id}" }) { item ->
                    Surface(
                        modifier = Modifier
                            .padding(horizontal = 16.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
                            .clickable { onOpenDetail(DetailContent.TitleDetail(item)) },
                        color = ObsidianSurface,
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    text = "${item.type.replaceFirstChar { it.uppercase() }} · ${Formatting.friendlySourceName(item.source)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                )
                                Text(
                                    text = item.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = SpotinTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            Surface(
                                color = ElectricIndigo.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(10.dp),
                            ) {
                                Text(
                                    text = Formatting.formatShortDate(item.releaseDate),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinTextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
