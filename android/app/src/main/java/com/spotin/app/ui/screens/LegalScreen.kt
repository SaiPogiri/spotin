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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.data.Formatting
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

enum class LegalSection(val id: String, val label: String) {
    TERMS("terms", "Terms & Conditions"),
    PRIVACY("privacy", "Privacy Policy"),
    SOURCES("sources", "Sources & Acknowledgements"),
}

private data class SourceAttribution(
    val name: String,
    val note: String,
    val url: String,
)

private val SPOTIN_SOURCES = listOf(
    SourceAttribution(
        name = "OpenStreetMap contributors",
        note = "Open map data powering local venue pins.",
        url = "https://www.openstreetmap.org/copyright",
    ),
    SourceAttribution(
        name = "OpenFreeMap",
        note = "Open-source map styling and tile ecosystem.",
        url = "https://openfreemap.org/",
    ),
    SourceAttribution(
        name = "TVmaze",
        note = "TV series metadata and episode schedules (CC BY-SA).",
        url = "https://www.tvmaze.com",
    ),
    SourceAttribution(
        name = "AniList",
        note = "Anime catalog and airing schedules.",
        url = "https://anilist.co",
    ),
    SourceAttribution(
        name = "Jikan",
        note = "Public anime and manga discovery catalog.",
        url = "https://jikan.moe",
    ),
    SourceAttribution(
        name = "Kitsu",
        note = "Community anime and manga metadata.",
        url = "https://kitsu.io",
    ),
)

@Composable
fun LegalScreen(
    initialSection: String = "terms",
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    var selectedSection by remember(initialSection) {
        mutableStateOf(
            LegalSection.entries.firstOrNull { it.id == initialSection } ?: LegalSection.TERMS
        )
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = "Back",
                        tint = SpotinTextPrimary,
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Discover. Rate. Gather.",
                        style = MaterialTheme.typography.labelSmall,
                        color = ElectricCyan,
                    )
                    Text(
                        text = "Terms, Privacy & Sources",
                        style = MaterialTheme.typography.headlineSmall,
                        color = SpotinTextPrimary,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "© 2026 Spotin. All rights reserved. Last updated: December 2026.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(LegalSection.entries) { section ->
                        val active = section == selectedSection
                        Surface(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .border(
                                    width = 1.dp,
                                    color = if (active) ElectricCyan else SpotinBorder,
                                    shape = RoundedCornerShape(12.dp),
                                )
                                .clickable { selectedSection = section },
                            color = if (active) ElectricCyan.copy(alpha = 0.14f) else ObsidianSurface,
                        ) {
                            Text(
                                text = section.label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) ElectricCyan else SpotinTextMuted,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            )
                        }
                    }
                }
            }
        }

        when (selectedSection) {
            LegalSection.TERMS -> {
                item {
                    LegalClauseCard(
                        title = "About Spotin",
                        body = "Spotin is an independent discovery, ratings, reviews, and community event platform for audiences across India and beyond. Spotin does not host or stream full movies and does not sell event tickets directly.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Listings & Accuracy",
                        body = "Event dates, venues, prices, offers, and release schedules come from public sources and organiser or community submissions and may change or be cancelled. Always verify details on the official source or with the venue before attending or paying.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "User Content & Conduct",
                        body = "You retain ownership of your reviews, comments, saved lists, and submitted events while granting Spotin permission to display them inside the app. No spam, hate speech, harassment, illegal content, unauthorized stream links, or fake and misleading event listings.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Private & Group Events",
                        body = "Organisers of invite-only events (apartments, gated societies, friend groups, families, or clubs) are responsible for whom they share invite links or codes with and for venue safety.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Moderation & Takedown",
                        body = "Spotin may review submissions, update listing statuses (verification pending, date changed, or cancelled), or remove reported or policy-violating listings, reviews, and comments.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "External Links & Liability",
                        body = "Links to official booking sites, trailers, articles, and Google Maps directions are governed by those third-party sites. Spotin is provided \"as is\" without warranties on third-party venues, pricing, or events.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Changes & Contact",
                        body = "Last updated: December 2026. To report an inaccurate listing, request a takedown, or reach Spotin, use the Report Issue option inside any listing or on Spotin Web.",
                    )
                }
            }

            LegalSection.PRIVACY -> {
                item {
                    LegalClauseCard(
                        title = "Location Data",
                        body = "Spotin does not continuously track GPS in the background. Location is requested only when you explicitly tap \"Use My Location\" to discover nearby events and distances. Manual city selection is always available.",
                        accent = SpotinSuccess,
                    )
                }
                item {
                    LegalClauseCard(
                        title = "What We Store",
                        body = "Guests can browse without creating an account. When signed in or interacting with features, Spotin stores account/profile details, saved watchlists and lists, RSVPs (Interested / Going), ratings, reviews, comments, submitted events, and your chosen city and interests.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Private Invite-Only Events",
                        body = "Private invite-only events are excluded from public feeds, public maps, and public search results—accessible only via their invite link or code.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Cookies & Local Storage",
                        body = "Lightweight device storage and caching are used for theme preference, selected city, guest watchlists, and faster loading. Spotin uses no invasive ad tracking and does not sell personal information.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Notifications",
                        body = "Reminders and updates are strictly opt-in. You can turn them off anytime.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Your Controls",
                        body = "You can edit or delete your own reviews, comments, saved lists, and preferences anytime, or request removal of submitted data through the in-app Report / Contact option.",
                    )
                }
                item {
                    LegalClauseCard(
                        title = "Third-Party Services",
                        body = "Opening external links such as Google Maps or official booking and source pages subjects you to those sites' privacy policies. Last updated: December 2026.",
                    )
                }
            }

            LegalSection.SOURCES -> {
                item {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .border(1.dp, ElectricCyan.copy(alpha = 0.4f), RoundedCornerShape(20.dp)),
                        color = ElectricCyan.copy(alpha = 0.1f),
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = "Spotin — Discover. Rate. Gather.",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = SpotinTextPrimary,
                            )
                            Text(
                                text = "Spotin is independently designed, built, and owned. © 2026 Spotin. All rights reserved.",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }
                }
                item {
                    Text(
                        text = "Public catalogs and open-source map data acknowledged below do not own, build, or endorse Spotin.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                }
                items(SPOTIN_SOURCES, key = { it.name }) { source ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .border(1.dp, SpotinBorder, RoundedCornerShape(16.dp))
                            .clickable { Formatting.openSafeHttpsUrl(context, source.url) },
                        color = ObsidianSurface,
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                Text(
                                    text = source.name,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = SpotinTextPrimary,
                                )
                                Text(
                                    text = source.note,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SpotinTextMuted,
                                )
                            }
                            Spacer(modifier = Modifier.size(8.dp))
                            Icon(
                                imageVector = Icons.Rounded.OpenInNew,
                                contentDescription = null,
                                tint = ElectricIndigo,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }
                }
                item {
                    Text(
                        text = "Movie, series, and anime news headlines link directly to their original publishers, including Variety, Deadline, The Hollywood Reporter, IndieWire, FirstShowing, Collider, Screen Rant, Anime News Network, and MyAnimeList.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(4.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .clickable {
                        Formatting.openSafeHttpsUrl(
                            context,
                            "https://spotin.spotinmyapps.workers.dev/?view=legal#${selectedSection.id}",
                        )
                    }
                    .padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "View on Spotin Web",
                    style = MaterialTheme.typography.labelLarge,
                    color = ElectricCyan,
                )
                Spacer(modifier = Modifier.size(6.dp))
                Icon(
                    imageVector = Icons.Rounded.OpenInNew,
                    contentDescription = null,
                    tint = ElectricCyan,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

@Composable
private fun LegalClauseCard(
    title: String,
    body: String,
    accent: androidx.compose.ui.graphics.Color = ElectricCyan,
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
        color = ObsidianSurface,
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = accent,
            )
            Text(
                text = body,
                style = MaterialTheme.typography.bodyMedium,
                color = SpotinTextMuted,
            )
        }
    }
}
