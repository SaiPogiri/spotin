package com.spotin.app.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.RateReview
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private data class SpotinFaqEntry(
    val id: String,
    val category: String,
    val question: String,
    val answer: String,
)

private val FAQ_CATEGORY_LIST = listOf(
    "All",
    "Getting Started",
    "Events & Live Updates",
    "Hosting & Group Chat",
    "Reviews & Feedback",
    "Privacy & Safety",
)

private val SPOTIN_FAQ_ENTRIES = listOf(
    SpotinFaqEntry(
        id = "what-is-spotin",
        category = "Getting Started",
        question = "What is Spotin?",
        answer = "Spotin is a free, India-first entertainment and local discovery app. Browse movies, TV series, anime, live sports scores, and real upcoming nearby events—plus rate titles, save watchlists, host public or private gatherings, and chat with approved attendees.",
    ),
    SpotinFaqEntry(
        id = "guest-vs-account",
        category = "Getting Started",
        question = "Do I need an account to use Spotin?",
        answer = "No. Tap Continue as Guest to browse everything, search live titles, check sports scores, and keep watchlists on your device. Sign in anytime on the web app to sync watchlists and publish public events live.",
    ),
    SpotinFaqEntry(
        id = "is-spotin-free",
        category = "Getting Started",
        question = "Is Spotin free on both Web and Android?",
        answer = "Yes. Both the Spotin web app and the native Android APK are completely free with no hidden paywalls or ads.",
    ),
    SpotinFaqEntry(
        id = "where-events-come-from",
        category = "Events & Live Updates",
        question = "Where do real nearby events come from?",
        answer = "Spotin pulls verified upcoming India events from open, keyless public sources—including AllEvents.in, Luma, and Techsnap—alongside community events posted on Spotin. Every listing includes a clickable Source button opening the real organizer or registration page.",
    ),
    SpotinFaqEntry(
        id = "ten-day-window",
        category = "Events & Live Updates",
        question = "Why do synced events only show today through the next 10 days?",
        answer = "We keep the events feed focused on what is happening soon (today to the next 10 days) so discovery stays fast, fresh, and easy to scan. User-hosted events remain visible until completed.",
    ),
    SpotinFaqEntry(
        id = "event-updates-cleanup",
        category = "Events & Live Updates",
        question = "How often do events update, and when are closed events removed?",
        answer = "Automated feeds sync every 2 hours during active India daytime (06:47–22:47 IST), and the app also refreshes live when reopened. Completed events (more than 2 hours past end time) and booking-closed, sold-out, or cancelled listings are removed automatically.",
    ),
    SpotinFaqEntry(
        id = "local-apps-instagram",
        category = "Events & Live Updates",
        question = "Can Spotin include events from niche local apps, clubs, or Instagram pages?",
        answer = "Yes, whenever an organizer publishes open, public event listings with structured dates and links, Spotin pulls them with direct credit back to the original page. Login-walled pages like Instagram are never scraped—post those events directly with their official link, or suggest a local community via Submit Review & Feedback.",
    ),
    SpotinFaqEntry(
        id = "city-not-showing",
        category = "Events & Live Updates",
        question = "What if my town or smaller city has few events?",
        answer = "Pick any city, town, or village from the Location Picker, or use Use My Location for GPS-based filtering. Online events across India are always visible, and you can post local meetups or watch parties yourself in seconds.",
    ),
    SpotinFaqEntry(
        id = "join-modes",
        category = "Hosting & Group Chat",
        question = "What is the difference between Direct Join and Approval Join?",
        answer = "Direct Join lets users tap Join Event and immediately enter the Event Group Chat. Approval Join sends a pending request to the host inside Profile → My Events, where the host approves or declines attendees before unlocking chat and private venue details.",
    ),
    SpotinFaqEntry(
        id = "private-events",
        category = "Hosting & Group Chat",
        question = "Are Private / Invite-Only events visible to the public?",
        answer = "No. Private events stay hidden from public feeds, maps, and search. Only people with your invite code or shareable link can open and join them.",
    ),
    SpotinFaqEntry(
        id = "event-chat-rules",
        category = "Hosting & Group Chat",
        question = "How does Event Group Chat work?",
        answer = "Each event includes a lightweight text-only chat (500-character limit per message, rate-limited) visible only to the host and approved members. Users can delete their own messages, and hosts can moderate any message in their event.",
    ),
    SpotinFaqEntry(
        id = "watch-party",
        category = "Hosting & Group Chat",
        question = "How do I plan a Watch Party for a movie, anime, or live match?",
        answer = "Open any movie, series, anime, or sports match detail sheet and tap Plan a Watch Party. Spotin pre-fills the event title, category, official source link, and your active city automatically.",
    ),
    SpotinFaqEntry(
        id = "how-to-review",
        category = "Reviews & Feedback",
        question = "How do I review a title, event, or the Spotin app itself?",
        answer = "Open any movie, series, anime, match, or event card to leave a 1–5 star rating and review. To rate Spotin overall, report a bug, or suggest a local app/Instagram page, tap the top-right two-line menu (=) and open Submit Review & Feedback.",
    ),
    SpotinFaqEntry(
        id = "location-privacy",
        category = "Privacy & Safety",
        question = "Does Spotin track my GPS location in the background?",
        answer = "Never. Spotin only checks location when you tap Use My Location. Reverse-geocoding uses OpenStreetMap Nominatim on demand, and exact GPS coordinates are never saved on our servers.",
    ),
    SpotinFaqEntry(
        id = "streaming-safety",
        category = "Privacy & Safety",
        question = "Does Spotin host or stream movies and live sports?",
        answer = "No. Spotin indexes official metadata, schedules, scores, news, and verified links from open sources (TVmaze, AniList, Jikan, Kitsu, OpenStreetMap, AllEvents.in, Luma, Techsnap, and linked publishers). We never host pirated streams.",
    ),
)

@Composable
fun FaqScreen(
    onBack: () -> Unit,
    onOpenFeedback: (String) -> Unit,
    onOpenHostEvent: () -> Unit,
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("All") }
    var expandedId by remember { mutableStateOf<String?>(SPOTIN_FAQ_ENTRIES.first().id) }

    val filtered = remember(searchQuery, selectedCategory) {
        val q = searchQuery.trim().lowercase()
        SPOTIN_FAQ_ENTRIES.filter { entry ->
            val matchesCategory = selectedCategory == "All" || entry.category == selectedCategory
            val matchesQuery = q.isEmpty() ||
                entry.question.lowercase().contains(q) ||
                entry.answer.lowercase().contains(q) ||
                entry.category.lowercase().contains(q)
            matchesCategory && matchesQuery
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 92.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = "Back",
                            tint = SpotinTextPrimary,
                        )
                    }
                    Column {
                        Text("Help Center", style = MaterialTheme.typography.labelSmall, color = ElectricIndigo)
                        Text("FAQs", style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    }
                }
                IconButton(onClick = { onOpenFeedback("General Feedback") }) {
                    Icon(
                        imageVector = Icons.Rounded.RateReview,
                        contentDescription = "Submit Review & Feedback",
                        tint = ElectricCyan,
                    )
                }
            }
        }

        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search FAQs (events, clubs, chat, privacy...)") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = SpotinTextMuted) },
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
                    focusedBorderColor = ElectricCyan,
                    unfocusedBorderColor = SpotinBorder,
                    focusedTextColor = SpotinTextPrimary,
                    unfocusedTextColor = SpotinTextPrimary,
                ),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(FAQ_CATEGORY_LIST) { cat ->
                    val active = selectedCategory == cat
                    FilterChip(
                        selected = active,
                        onClick = { selectedCategory = cat },
                        label = { Text(cat) },
                        shape = RoundedCornerShape(50),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = active,
                            borderColor = Color(0x1FFFFFFF),
                            selectedBorderColor = Color(0x73A78BFA),
                        ),
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = Color(0x0FFFFFFF),
                            labelColor = SpotinTextMuted,
                            selectedContainerColor = Color(0x478B5CF6),
                            selectedLabelColor = Color.White,
                        ),
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                    color = ObsidianSurface,
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text("No FAQs matched \"$searchQuery\"", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                        Button(
                            onClick = { onOpenFeedback("General Feedback") },
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            Text("Send Feedback")
                        }
                    }
                }
            }
        } else {
            items(filtered, key = { it.id }) { entry ->
                val isOpen = expandedId == entry.id
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(
                            1.dp,
                            if (isOpen) ElectricCyan.copy(alpha = 0.55f) else SpotinBorder,
                            RoundedCornerShape(18.dp),
                        )
                        .clickable { expandedId = if (isOpen) null else entry.id },
                    color = if (isOpen) ObsidianSurfaceElevated else ObsidianSurface,
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .padding(end = 8.dp),
                                verticalArrangement = Arrangement.spacedBy(3.dp),
                            ) {
                                Text(
                                    text = entry.category.uppercase(),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricIndigo,
                                )
                                Text(
                                    text = entry.question,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = SpotinTextPrimary,
                                )
                            }
                            Icon(
                                imageVector = if (isOpen) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = if (isOpen) "Collapse" else "Expand",
                                tint = if (isOpen) ElectricIndigo else SpotinTextMuted,
                            )
                        }
                        AnimatedVisibility(visible = isOpen) {
                            Text(
                                text = entry.answer,
                                style = MaterialTheme.typography.bodyMedium,
                                color = SpotinTextMuted,
                                modifier = Modifier.padding(top = 10.dp),
                            )
                        }
                    }
                }
            }
        }

        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(20.dp)),
                color = ObsidianSurface,
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "Know a local club, app, or Instagram page?",
                        style = MaterialTheme.typography.titleMedium,
                        color = SpotinTextPrimary,
                    )
                    Text(
                        text = "Suggest local event apps, clubs, or Instagram community pages—or post your event directly with its official link.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { onOpenFeedback("Missing Local Event / Source") },
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Suggest Source")
                        }
                        OutlinedButton(
                            onClick = onOpenHostEvent,
                            border = BorderStroke(1.dp, SpotinBorder),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SpotinTextPrimary),
                            modifier = Modifier.weight(1f),
                        ) {
                            Text("Host Event")
                        }
                    }
                }
            }
        }
    }
}
