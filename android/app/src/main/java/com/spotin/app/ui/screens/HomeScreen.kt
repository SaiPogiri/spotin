package com.spotin.app.ui.screens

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Newspaper
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.LivePulseDot
import com.spotin.app.ui.components.PosterCard
import com.spotin.app.ui.components.SpotinTopWordmark
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

@Composable
fun HomeScreen(
    state: SpotinUiState,
    onRefresh: () -> Unit,
    onOpenDetail: (DetailContent) -> Unit,
    onExploreEntertainment: () -> Unit,
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(22.dp),
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SpotinTopWordmark()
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
                            contentDescription = "Refresh updates",
                            tint = SpotinTextMuted,
                        )
                    }
                }
            }
        }

        // Live & Happening Now Strip
        if (state.liveHighlights.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        LivePulseDot()
                        Text(
                            text = "Live & Happening Now",
                            style = MaterialTheme.typography.titleMedium,
                            color = SpotinTextPrimary,
                        )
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
                                    .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
                                    .clickable { onOpenDetail(highlight.detail) },
                                color = ObsidianSurface,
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
                                            color = ElectricCyan,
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

        // Featured Hero Card
        state.entertainment.firstOrNull()?.let { hero ->
            item {
                Box(
                    modifier = Modifier
                        .padding(horizontal = 16.dp)
                        .fillMaxWidth()
                        .height(250.dp)
                        .clip(RoundedCornerShape(24.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(24.dp))
                        .background(
                            Brush.linearGradient(
                                colors = listOf(Color(0xFF161D2E), Color(0xFF0E3A47), Color(0xFF0F1420))
                            )
                        )
                        .clickable { onOpenDetail(DetailContent.TitleDetail(hero)) }
                ) {
                    if (!hero.posterUrl.isNullOrBlank()) {
                        AsyncImage(
                            model = hero.posterUrl,
                            contentDescription = hero.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    colors = listOf(Color(0x3307090F), Color(0xE807090F))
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
                                .background(ElectricCyan)
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = null,
                                tint = ObsidianBg,
                                modifier = Modifier.size(13.dp),
                            )
                            Text(
                                text = "Featured Pick",
                                style = MaterialTheme.typography.labelSmall,
                                color = ObsidianBg,
                                fontWeight = FontWeight.Bold,
                            )
                        }

                        Text(
                            text = hero.title,
                            style = MaterialTheme.typography.displaySmall,
                            color = Color.White,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (hero.synopsis.isNotBlank()) {
                            Text(
                                text = hero.synopsis,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFFD5E1F0),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        Button(
                            onClick = { onOpenDetail(DetailContent.TitleDetail(hero)) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = ElectricCyan,
                                contentColor = ObsidianBg,
                            ),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                        ) {
                            Text("Explore", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        // Trending Carousel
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

        // Latest Updates
        item {
            Text(
                text = "Latest Updates",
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
                    .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
                    .clickable { onOpenDetail(DetailContent.NewsDetail(update)) },
                color = ObsidianSurface,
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
                        if (!update.imageUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = update.imageUrl,
                                contentDescription = update.title,
                                contentScale = ContentScale.Crop,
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
                        Text(
                            text = "${update.sourceName} · ${Formatting.formatShortDate(update.publishedAt)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = ElectricCyan,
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
    }
}
