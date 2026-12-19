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
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.BuildConfig
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.SpotinLogoMark
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

@Composable
fun ProfileScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
    onOpenLegal: (String) -> Unit,
    onContinueAsGuest: () -> Unit = {},
) {
    val context = LocalContext.current
    val savedItems = state.entertainment.filter { state.savedIds.contains(it.id) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("Account & Watchlist", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                Text("Profile", style = MaterialTheme.typography.displaySmall, color = SpotinTextPrimary)
            }
        }

        // Guest Notice Card
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(22.dp)),
                color = ObsidianSurface,
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        SpotinLogoMark(size = 44.dp)
                        Column {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = "Browsing as Guest",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = SpotinTextPrimary,
                                )
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = ElectricCyan.copy(alpha = 0.18f),
                                ) {
                                    Text(
                                        text = "Guest",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ElectricIndigo,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    )
                                }
                            }
                            Text(
                                text = "Saved titles, ratings & location stay on this device.",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }

                    Text(
                        text = "Sign in or create an account anytime to sync your watchlist, followed teams, and discussions across devices.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SpotinTextMuted,
                    )

                    Button(
                        onClick = { Formatting.openSafeHttpsUrl(context, "https://spotin.spotinmyapps.workers.dev/?auth=signin") },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = ElectricCyan,
                            contentColor = Color.White,
                        ),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Rounded.PersonOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text(
                            text = "  Sign In / Create Account",
                            fontWeight = FontWeight.SemiBold,
                        )
                    }

                    androidx.compose.material3.OutlinedButton(
                        onClick = onContinueAsGuest,
                        border = androidx.compose.foundation.BorderStroke(1.dp, SpotinBorder),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = SpotinTextPrimary,
                        ),
                    ) {
                        Text(
                            text = "Continue as Guest",
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
        }

        // Watchlist Section
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(Icons.Rounded.Bookmark, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(18.dp))
                Text(
                    text = "Saved Watchlist (${savedItems.size})",
                    style = MaterialTheme.typography.titleLarge,
                    color = SpotinTextPrimary,
                )
            }
        }

        if (savedItems.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                    color = ObsidianSurface,
                ) {
                    Text(
                        text = "No saved titles yet. Tap any movie, series, or anime and press Save to build your watchlist.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SpotinTextMuted,
                        modifier = Modifier.padding(16.dp),
                    )
                }
            }
        } else {
            items(savedItems, key = { it.id }) { item ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(16.dp))
                        .clickable { onOpenDetail(DetailContent.TitleDetail(item)) },
                    color = ObsidianSurface,
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(item.title, style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                            Text(
                                "${item.type.replaceFirstChar { it.uppercase() }} · ${Formatting.friendlySourceName(item.source)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                        Text(
                            text = "Open",
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                        )
                    }
                }
            }
        }

        // Legal, Privacy & Version Info
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(20.dp)),
                color = ObsidianSurface,
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Icons.Rounded.Shield, contentDescription = null, tint = SpotinSuccess, modifier = Modifier.size(18.dp))
                        Text("Legal, Privacy & About", style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                    }
                    Text(
                        text = "Discover. Rate. Gather. · © 2026 Spotin. All rights reserved. Spotin never hosts or streams full movies, and your location is never tracked in the background.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        listOf(
                            "terms" to "Terms & Conditions",
                            "privacy" to "Privacy Policy",
                            "sources" to "Sources & Acknowledgements",
                        ).forEach { (sectionId, label) ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable { onOpenLegal(sectionId) }
                                    .padding(vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = ElectricCyan,
                                )
                                Icon(Icons.Rounded.OpenInNew, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(16.dp))
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text("App Version", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                        Text(
                            text = "v${BuildConfig.VERSION_NAME}",
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricIndigo,
                        )
                    }
                }
            }
        }
    }
}
