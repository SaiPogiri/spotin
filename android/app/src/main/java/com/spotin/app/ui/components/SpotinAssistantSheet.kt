package com.spotin.app.ui.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Directions
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import com.spotin.app.data.AssistantActionType
import com.spotin.app.data.AssistantCard
import com.spotin.app.data.AssistantMessage
import com.spotin.app.data.Formatting
import com.spotin.app.data.RemoteSpotinAssistantAdapter
import com.spotin.app.data.SpotinAssistantAdapter
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.theme.AccentAnimeMagenta
import com.spotin.app.ui.theme.AccentCommunityViolet
import com.spotin.app.ui.theme.AccentEventsEmerald
import com.spotin.app.ui.theme.AccentLiveCoral
import com.spotin.app.ui.theme.AccentMoviesAmber
import com.spotin.app.ui.theme.AccentSeriesIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinAccentBrush
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private val STARTER_CHIPS = listOf(
    "🎬 Top Movies",
    "🍥 Airing Anime",
    "📍 Nearby Events",
    "🏏 Sports & Live",
    "🆓 Free Tonight",
    "➕ Host an Event",
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SpotinAssistantSheet(
    state: SpotinUiState,
    adapter: SpotinAssistantAdapter = remember { RemoteSpotinAssistantAdapter() },
    onOpenDetail: (DetailContent) -> Unit,
    onOpenHostEvent: () -> Unit,
    onOpenNearby: () -> Unit,
    onOpenSports: () -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val coroutineScope = rememberCoroutineScope()
    val listState = rememberLazyListState()
    var input by remember { mutableStateOf("") }
    var isThinking by remember { mutableStateOf(false) }
    val messages = remember {
        mutableStateListOf(
            AssistantMessage(
                id = "welcome",
                isUser = false,
                text = "Hi! Welcome to Spotin — Discover. Rate. Gather. Tap a quick option below or ask about movies, anime, nearby events, live sports, or hosting.",
            ),
        )
    }

    LaunchedEffect(messages.size, isThinking) {
        val total = messages.size + if (isThinking) 1 else 0
        if (total > 0) {
            listState.animateScrollToItem(total - 1)
        }
    }

    fun sendPrompt(text: String) {
        val cleaned = text.trim()
        if (cleaned.isEmpty() || isThinking) return
        messages.add(
            AssistantMessage(
                id = "u_${System.currentTimeMillis()}",
                isUser = true,
                text = cleaned,
            ),
        )
        input = ""
        isThinking = true
        coroutineScope.launch {
            try {
                val startedAt = System.currentTimeMillis()
                val reply = adapter.askAsync(cleaned, state)
                val elapsed = System.currentTimeMillis() - startedAt
                if (elapsed < 350L) delay(350L - elapsed)
                messages.add(reply)
            } finally {
                isThinking = false
            }
        }
    }

    fun handleCardClick(card: AssistantCard) {
        when (card.actionType) {
            AssistantActionType.OPEN_HOST_EVENT -> {
                onDismiss()
                onOpenHostEvent()
            }
            AssistantActionType.OPEN_NEARBY -> {
                onDismiss()
                onOpenNearby()
            }
            AssistantActionType.OPEN_SPORTS -> {
                onDismiss()
                onOpenSports()
            }
            AssistantActionType.NONE -> {
                card.detailContent?.let {
                    onDismiss()
                    onOpenDetail(it)
                }
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ObsidianSurface,
        contentColor = SpotinTextPrimary,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 380.dp, max = 600.dp)
                .padding(horizontal = 16.dp)
                .padding(bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(ObsidianBg)
                            .border(1.dp, Color(0x55C4B5FD), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        SpotinBotMascot(size = 30.dp, isThinking = isThinking)
                    }
                    Column {
                        Text(
                            text = "SpotinBot",
                            style = MaterialTheme.typography.titleMedium,
                            color = SpotinTextPrimary,
                        )
                        Text(
                            text = if (isThinking) "Thinking..." else "Ask Spotin · Ready",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isThinking) AccentMoviesAmber else AccentEventsEmerald,
                        )
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = "Close SpotinBot",
                        tint = SpotinTextMuted,
                    )
                }
            }

            // Messages
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(messages, key = { it.id }) { msg ->
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = if (msg.isUser) Alignment.End else Alignment.Start,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(16.dp))
                                .background(
                                    if (msg.isUser) SpotinAccentBrush
                                    else androidx.compose.ui.graphics.SolidColor(ObsidianSurfaceElevated),
                                )
                                .border(
                                    width = if (msg.isUser) 0.dp else 1.dp,
                                    color = if (msg.isUser) Color.Transparent else SpotinBorder,
                                    shape = RoundedCornerShape(16.dp),
                                )
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                        ) {
                            Text(
                                text = msg.text,
                                style = MaterialTheme.typography.bodySmall,
                                color = if (msg.isUser) Color.White else SpotinTextPrimary,
                                fontWeight = if (msg.isUser) FontWeight.SemiBold else FontWeight.Normal,
                            )
                        }

                        if (msg.cards.isNotEmpty()) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                msg.cards.forEach { card ->
                                    val accent = when (card.categoryKey) {
                                        "live" -> AccentLiveCoral
                                        "movie" -> AccentMoviesAmber
                                        "anime" -> AccentAnimeMagenta
                                        "series" -> AccentSeriesIndigo
                                        "event" -> AccentEventsEmerald
                                        else -> AccentCommunityViolet
                                    }
                                    Surface(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(14.dp))
                                            .border(1.dp, SpotinBorder, RoundedCornerShape(14.dp))
                                            .clickable { handleCardClick(card) },
                                        color = ObsidianBg,
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(12.dp),
                                            verticalArrangement = Arrangement.spacedBy(3.dp),
                                        ) {
                                            Text(
                                                text = card.badge.uppercase(),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = accent,
                                                fontWeight = FontWeight.Bold,
                                            )
                                            Text(
                                                text = card.title,
                                                style = MaterialTheme.typography.titleMedium,
                                                color = SpotinTextPrimary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                            Text(
                                                text = card.subtitle,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SpotinTextMuted,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                            val directions = card.directionsQuery
                                            if (directions != null) {
                                                Row(
                                                    modifier = Modifier
                                                        .padding(top = 4.dp)
                                                        .clickable {
                                                            Formatting.openMapsDirections(context, directions)
                                                        },
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                ) {
                                                    Icon(
                                                        imageVector = Icons.Rounded.Directions,
                                                        contentDescription = null,
                                                        tint = accent,
                                                        modifier = Modifier.size(14.dp),
                                                    )
                                                    Text(
                                                        text = "Get Directions",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = accent,
                                                        fontWeight = FontWeight.SemiBold,
                                                    )
                                                }
                                            }
                                            card.actionLabel?.let { label ->
                                                Text(
                                                    text = label,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = accent,
                                                    fontWeight = FontWeight.SemiBold,
                                                    modifier = Modifier.padding(top = 4.dp),
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if (isThinking) {
                    item(key = "typing_indicator") {
                        val pulse = rememberInfiniteTransition(label = "typing")
                        val dot1 by pulse.animateFloat(
                            initialValue = 0.35f,
                            targetValue = 1f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(420),
                                repeatMode = RepeatMode.Reverse,
                            ),
                            label = "dot1",
                        )
                        val dot2 by pulse.animateFloat(
                            initialValue = 0.35f,
                            targetValue = 1f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(420, delayMillis = 140),
                                repeatMode = RepeatMode.Reverse,
                            ),
                            label = "dot2",
                        )
                        val dot3 by pulse.animateFloat(
                            initialValue = 0.35f,
                            targetValue = 1f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(420, delayMillis = 280),
                                repeatMode = RepeatMode.Reverse,
                            ),
                            label = "dot3",
                        )
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(16.dp))
                                .background(ObsidianSurfaceElevated)
                                .border(1.dp, SpotinBorder, RoundedCornerShape(16.dp))
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .alpha(dot1)
                                    .clip(CircleShape)
                                    .background(AccentEventsEmerald),
                            )
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .alpha(dot2)
                                    .clip(CircleShape)
                                    .background(AccentEventsEmerald),
                            )
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .alpha(dot3)
                                    .clip(CircleShape)
                                    .background(AccentEventsEmerald),
                            )
                        }
                    }
                }
            }

            // Starter Chips
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(vertical = 2.dp),
            ) {
                items(STARTER_CHIPS) { chip ->
                    Surface(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .border(1.dp, SpotinBorder, RoundedCornerShape(50))
                            .alpha(if (isThinking) 0.5f else 1f)
                            .clickable(enabled = !isThinking) { sendPrompt(chip) },
                        color = ObsidianSurfaceElevated,
                    ) {
                        Text(
                            text = chip,
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextPrimary,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        )
                    }
                }
            }

            // Composer
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    placeholder = { Text("Ask about movies, anime, events...") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                )
                IconButton(
                    onClick = { sendPrompt(input) },
                    enabled = input.isNotBlank() && !isThinking,
                    modifier = Modifier
                        .size(46.dp)
                        .clip(CircleShape)
                        .background(SpotinAccentBrush),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Send,
                        contentDescription = "Send message",
                        tint = Color.White,
                    )
                }
            }
        }
    }
}
