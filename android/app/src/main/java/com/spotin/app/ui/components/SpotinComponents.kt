package com.spotin.app.ui.components

import android.util.Log
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Directions
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.spotin.app.data.Formatting
import com.spotin.app.model.CommunityReview
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.model.EpisodeComment
import com.spotin.app.model.REVIEW_TAGS
import com.spotin.app.ui.theme.AccentAnimeMagenta
import com.spotin.app.ui.theme.AccentLiveCoral
import com.spotin.app.ui.theme.AccentMoviesAmber
import com.spotin.app.ui.theme.AccentSeriesIndigo
import com.spotin.app.ui.theme.AccentViolet
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinCardBorder
import com.spotin.app.ui.theme.SpotinChipInactiveBg
import com.spotin.app.ui.theme.SpotinChipInactiveText
import com.spotin.app.ui.theme.LocalSpotinTabAccent
import com.spotin.app.ui.theme.SpotinGlassCardFill
import com.spotin.app.ui.theme.SpotinGlassInnerHighlight
import com.spotin.app.ui.theme.SpotinGlassSolid
import com.spotin.app.ui.theme.SpotinGlassSurface
import com.spotin.app.ui.theme.SpotinSecondaryButtonBg
import com.spotin.app.ui.theme.SpotinSecondaryButtonBorder
import com.spotin.app.ui.theme.SpotinSecondaryButtonText
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinWarning

@Composable
fun SpotinGlassCard(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = RoundedCornerShape(18.dp),
    containerColor: Color = SpotinGlassCardFill,
    borderColor: Color = LocalSpotinTabAccent.current.borderTint,
    onClick: (() -> Unit)? = null,
    content: @Composable androidx.compose.foundation.layout.BoxScope.() -> Unit,
) {
    val clickModifier = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
    Surface(
        modifier = modifier
            .clip(shape)
            .border(1.dp, borderColor, shape)
            .then(clickModifier),
        color = containerColor,
        shape = shape,
    ) {
        Box {
            content()
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .align(Alignment.TopCenter)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                Color.Transparent,
                                SpotinGlassInnerHighlight,
                                Color.Transparent,
                            )
                        )
                    ),
            )
        }
    }
}

@Composable
fun SpotinLogoMark(size: Dp = 32.dp) {
    val shape = RoundedCornerShape(size * 0.28f)
    Box(
        modifier = Modifier
            .size(size)
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(Color(0xFF15131E), Color(0xFF0E0D14), Color(0xFF000000))
                )
            )
            .border(1.dp, Color(0x38FFFFFF), shape),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.size(size * 0.72f)) {
            val w = this.size.width
            val h = this.size.height
            val pin = Path().apply {
                moveTo(w * 0.5f, h * 0.08f)
                cubicTo(w * 0.25f, h * 0.08f, w * 0.13f, h * 0.25f, w * 0.13f, h * 0.43f)
                cubicTo(w * 0.13f, h * 0.68f, w * 0.42f, h * 0.89f, w * 0.5f, h * 0.95f)
                cubicTo(w * 0.58f, h * 0.89f, w * 0.87f, h * 0.68f, w * 0.87f, h * 0.43f)
                cubicTo(w * 0.87f, h * 0.25f, w * 0.75f, h * 0.08f, w * 0.5f, h * 0.08f)
                close()
            }
            drawPath(
                path = pin,
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFFC4B5FD), Color(0xFFA78BFA), Color(0xFF7C3AED))
                )
            )

            val play = Path().apply {
                moveTo(w * 0.40f, h * 0.29f)
                lineTo(w * 0.67f, h * 0.43f)
                lineTo(w * 0.40f, h * 0.57f)
                close()
            }
            drawPath(path = play, color = Color(0xFF140E24))

            drawCircle(
                color = Color(0xE6F5F3FF),
                radius = w * 0.055f,
                center = androidx.compose.ui.geometry.Offset(w * 0.69f, h * 0.27f),
            )
        }
    }
}

@Composable
fun PosterCard(
    item: EntertainmentItem,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val tabAccent = LocalSpotinTabAccent.current
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick),
        color = SpotinGlassCardFill,
        shape = RoundedCornerShape(18.dp),
    ) {
        Box {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(185.dp)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(Color(0xFF15131E), Color(0xFF211A3A), Color(0xFF0E0D14))
                        )
                    )
            ) {
                val resolvedPosterUrl = remember(item.posterUrl) {
                    Formatting.resolveImageUrl(item.posterUrl)
                }
                var imageFailed by remember(resolvedPosterUrl) { mutableStateOf(false) }

                if (resolvedPosterUrl != null && !imageFailed) {
                    AsyncImage(
                        model = resolvedPosterUrl,
                        contentDescription = item.title,
                        contentScale = ContentScale.Crop,
                        onError = { error ->
                            imageFailed = true
                            Log.w(
                                "SpotinImage",
                                "Poster failed: $resolvedPosterUrl (${error.result.throwable.message})"
                            )
                        },
                        modifier = Modifier.fillMaxSize(),
                    )
                } else {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center,
                    ) {
                        SpotinLogoMark(size = 42.dp)
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(Color.Transparent, Color(0xCC0B0714)),
                                startY = 120f,
                            )
                        )
                )

                val categoryAccent = when {
                    item.type.equals("movie", ignoreCase = true) -> AccentMoviesAmber
                    item.type.equals("anime", ignoreCase = true) -> AccentAnimeMagenta
                    else -> AccentSeriesIndigo
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.TopStart)
                        .padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        color = SpotinGlassSurface,
                        border = BorderStroke(1.dp, SpotinCardBorder),
                        shape = RoundedCornerShape(50),
                    ) {
                        Text(
                            text = item.type.replaceFirstChar { it.uppercase() },
                            style = MaterialTheme.typography.labelSmall,
                            color = categoryAccent,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        )
                    }
                    item.rating?.let { score ->
                        Surface(
                            color = SpotinGlassSurface,
                            border = BorderStroke(1.dp, SpotinCardBorder),
                            shape = RoundedCornerShape(50),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(3.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Star,
                                    contentDescription = null,
                                    tint = categoryAccent,
                                    modifier = Modifier.size(12.dp),
                                )
                                Text(
                                    text = String.format("%.1f", score),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinTextPrimary,
                                )
                            }
                        }
                    }
                }
            }

            Column(modifier = Modifier.padding(12.dp)) {
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = SpotinTextPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = buildString {
                        item.language?.takeIf { it.isNotBlank() && !it.equals("Global", ignoreCase = true) }?.let {
                            append(it)
                            append(" · ")
                        }
                        append(Formatting.friendlySourceName(item.source))
                        item.releaseDate?.let {
                            append(" · ")
                            append(Formatting.formatShortDate(it))
                        }
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .align(Alignment.TopCenter)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                Color.Transparent,
                                SpotinGlassInnerHighlight,
                                Color.Transparent,
                            )
                        )
                    ),
            )
        }
    }
}

@Composable
fun VerificationBadgeChip(status: String) {
    val label = Formatting.verificationLabel(status)
    val tint = when (status.lowercase()) {
        "officially_confirmed", "verified" -> ElectricCyan
        "community_confirmed" -> SpotinSuccess
        "community_reported", "pending" -> SpotinWarning
        else -> SpotinTextMuted
    }
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(tint.copy(alpha = 0.14f))
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(
            imageVector = Icons.Rounded.Verified,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(13.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = tint,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
fun LivePulseDot() {
    Box(
        modifier = Modifier
            .size(8.dp)
            .clip(CircleShape)
            .background(AccentLiveCoral)
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SpotinDetailBottomSheet(
    detail: DetailContent,
    isSaved: Boolean,
    isGoing: Boolean,
    isReminded: Boolean,
    watchStatus: String? = null,
    watchedEpisode: Int,
    reviews: List<CommunityReview>,
    comments: List<EpisodeComment>,
    eventMembers: List<com.spotin.app.model.EventMember> = emptyList(),
    eventMessages: List<com.spotin.app.model.EventMessage> = emptyList(),
    currentUserId: String = "local_user",
    isGuest: Boolean = true,
    eventSocialError: String? = null,
    onToggleSave: (String) -> Unit,
    onToggleRsvp: (String) -> Unit,
    onToggleReminder: (String) -> Unit,
    onSetWatchStatus: (String, String) -> Unit = { _, _ -> },
    onMarkEpisodeWatched: (String, Int) -> Unit,
    onAddReview: (String, Int, String, String?) -> Unit,
    onAddComment: (String, String, Int?) -> Unit,
    onJoinOrRequestEvent: (com.spotin.app.model.NearbyItem) -> Unit = {},
    onSendEventMessage: (com.spotin.app.model.NearbyItem, String) -> Unit = { _, _ -> },
    onDeleteEventMessage: (com.spotin.app.model.NearbyItem, String) -> Unit = { _, _ -> },
    onPlanWatchParty: (com.spotin.app.model.WatchPartyPrefill) -> Unit = {},
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val targetId = when (detail) {
        is DetailContent.TitleDetail -> detail.item.id
        is DetailContent.NewsDetail -> detail.item.id
        is DetailContent.NearbyDetail -> detail.item.id
        is DetailContent.SportDetail -> detail.id
    }
    val shareTitle = when (detail) {
        is DetailContent.TitleDetail -> detail.item.title
        is DetailContent.NewsDetail -> detail.item.title
        is DetailContent.NearbyDetail -> detail.item.title
        is DetailContent.SportDetail -> detail.title
    }
    val isEpisodic = detail is DetailContent.TitleDetail &&
        (detail.item.type.equals("series", ignoreCase = true) ||
            detail.item.type.equals("anime", ignoreCase = true))

    var selectedStars by remember(targetId) { mutableIntStateOf(5) }
    var selectedTag by remember(targetId) { mutableStateOf<String?>(null) }
    var reviewText by remember(targetId) { mutableStateOf("") }
    var commentText by remember(targetId) { mutableStateOf("") }
    var eventDetailTab by remember(targetId) { mutableStateOf("details") }
    var chatDraft by remember(targetId) { mutableStateOf("") }
    var guestNotice by remember(targetId) { mutableStateOf(false) }
    val averageRating = if (reviews.isNotEmpty()) reviews.map { it.rating }.average() else null

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SpotinGlassSolid,
        contentColor = SpotinTextPrimary,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 8.dp)
                    .width(42.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(SpotinBorder)
            )
        },
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Top Utility Actions: Share + Remind Me
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedButton(
                    onClick = { onToggleReminder(targetId) },
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = SpotinSecondaryButtonBg,
                        contentColor = SpotinSecondaryButtonText,
                    ),
                    border = BorderStroke(1.dp, SpotinSecondaryButtonBorder),
                ) {
                    Icon(
                        imageVector = if (isReminded) Icons.Rounded.NotificationsActive else Icons.Rounded.Notifications,
                        contentDescription = null,
                        tint = if (isReminded) AccentViolet else SpotinSecondaryButtonText,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (isReminded) "Reminded" else "Remind Me",
                        color = SpotinSecondaryButtonText,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                IconButton(
                    onClick = {
                        if (detail is DetailContent.NearbyDetail &&
                            detail.item.visibility == "private" &&
                            !detail.item.inviteCode.isNullOrBlank()
                        ) {
                            Formatting.shareInviteLink(
                                context = context,
                                inviteCode = detail.item.inviteCode,
                                title = detail.item.title,
                                subtitle = "${detail.item.venueOrBrand}, ${detail.item.city}",
                            )
                        } else {
                            Formatting.shareSpotinItem(context, targetId, shareTitle)
                        }
                    },
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Share,
                        contentDescription = "Share",
                        tint = ElectricCyan,
                    )
                }
            }

            when (detail) {
                is DetailContent.TitleDetail -> {
                    val item = detail.item
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(color = ElectricCyan, shape = RoundedCornerShape(50)) {
                            Text(
                                text = item.type.replaceFirstChar { it.uppercase() },
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            )
                        }
                        item.language?.takeIf { it.isNotBlank() && !it.equals("Global", true) }?.let { lang ->
                            Surface(color = SpotinChipInactiveBg, shape = RoundedCornerShape(50)) {
                                Text(
                                    text = lang,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinChipInactiveText,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                )
                            }
                        }
                        item.rating?.let { score ->
                            Text(
                                text = "★ ${String.format("%.1f", score)} / 10",
                                style = MaterialTheme.typography.labelSmall,
                                color = AccentMoviesAmber,
                            )
                        }
                    }

                    Text(item.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    val srcLabel = Formatting.resolveFriendlySourceLabel(item.source, item.officialUrl)
                    val hasSourceUrl = Formatting.isSafeHttpsUrl(item.officialUrl)
                    if (item.releaseDate != null) {
                        Text(
                            text = "Release · ${Formatting.formatShortDate(item.releaseDate)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextMuted,
                        )
                    }

                    if (item.synopsis.isNotBlank()) {
                        Text(item.synopsis, style = MaterialTheme.typography.bodyMedium, color = SpotinTextPrimary.copy(alpha = 0.88f))
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        val statuses = listOf("watched" to "Watched", "watching" to "Watching", "interested" to "Interested")
                        statuses.forEach { (key, label) ->
                            val active = watchStatus == key
                            FilterChip(
                                selected = active,
                                onClick = { onSetWatchStatus(item.id, key) },
                                label = { Text(label, style = MaterialTheme.typography.labelSmall) },
                                shape = RoundedCornerShape(50),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = SpotinChipInactiveBg,
                                    labelColor = SpotinChipInactiveText,
                                    selectedContainerColor = ElectricCyan,
                                    selectedLabelColor = Color.White,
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

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(
                            onClick = { onToggleSave(item.id) },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(50),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = SpotinSecondaryButtonBg,
                                contentColor = SpotinSecondaryButtonText,
                            ),
                            border = BorderStroke(1.dp, SpotinSecondaryButtonBorder),
                        ) {
                            Icon(
                                imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                                contentDescription = null,
                                tint = AccentViolet,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isSaved) "Saved" else "Save", color = SpotinSecondaryButtonText)
                        }
                        if (hasSourceUrl) {
                            Button(
                                onClick = { Formatting.openSafeHttpsUrl(context, item.officialUrl) },
                                modifier = Modifier.weight(1.3f),
                                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                shape = RoundedCornerShape(50),
                            ) {
                                Text("View on $srcLabel", fontWeight = FontWeight.SemiBold)
                                Spacer(modifier = Modifier.width(6.dp))
                                Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = {
                            onPlanWatchParty(
                                com.spotin.app.model.WatchPartyPrefill(
                                    title = "${item.title} Watch Party",
                                    category = if (item.type.equals("anime", true)) "Anime & Manga" else "Movie Night",
                                    sourceUrl = item.officialUrl,
                                    note = "Watching ${item.title} together — bring snacks!",
                                )
                            )
                            onDismiss()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(50),
                        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.55f)),
                    ) {
                        Icon(Icons.Rounded.Groups, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Plan a Watch Party", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                    }
                }

                is DetailContent.NewsDetail -> {
                    val item = detail.item
                    val srcLabel = Formatting.resolveFriendlySourceLabel(item.sourceName, item.sourceUrl)
                    Surface(color = ElectricIndigo.copy(alpha = 0.2f), shape = RoundedCornerShape(50)) {
                        Text(
                            text = srcLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = ElectricIndigo,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                    Text(item.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    if (item.summary.isNotBlank()) {
                        Text(item.summary, style = MaterialTheme.typography.bodyMedium, color = SpotinTextPrimary.copy(alpha = 0.88f))
                    }
                    if (Formatting.isSafeHttpsUrl(item.sourceUrl)) {
                        Button(
                            onClick = { Formatting.openSafeHttpsUrl(context, item.sourceUrl) },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                            shape = RoundedCornerShape(50),
                        ) {
                            Text("Open Article", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    } else {
                        Text("Community Hosted on Spotin", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                    }
                }

                is DetailContent.NearbyDetail -> {
                    val item = detail.item
                    val isPriv = item.visibility == "private"
                    val goingCount = item.baseGoingCount + (if (isGoing) 1 else 0)
                    val spotsLeft = item.maxGuests?.let { (it - goingCount).coerceAtLeast(0) }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (isPriv) {
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(ElectricIndigo.copy(alpha = 0.22f))
                                    .padding(horizontal = 9.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Lock,
                                    contentDescription = null,
                                    tint = ElectricIndigo,
                                    modifier = Modifier.size(13.dp),
                                )
                                Text(
                                    text = "Invite-Only",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinTextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        } else {
                            VerificationBadgeChip(item.verificationStatus)
                        }
                        if (item.isVerifiedHost) {
                            Icon(Icons.Rounded.Verified, contentDescription = "Verified Host", tint = SpotinSuccess, modifier = Modifier.size(16.dp))
                        }
                        Text(
                            text = if (isPriv) item.city else "${item.city} · ${String.format("%.1f", item.distanceKm)} km",
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextMuted,
                        )
                    }
                    Text(item.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    Text(
                        text = buildString {
                            append(item.venueOrBrand)
                            append(" · ")
                            append(item.dateLabel)
                            if (!item.organizerType.isNullOrBlank()) {
                                append(" · ")
                                append(item.organizerType)
                            }
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = ElectricCyan,
                    )
                    if (!item.isOffer) {
                        val capacityLabel = when {
                            spotsLeft == null -> "$goingCount going"
                            spotsLeft == 0 -> "$goingCount going · Full"
                            else -> "$goingCount going · $spotsLeft spot${if (spotsLeft == 1) "" else "s"} left"
                        }
                        Text(capacityLabel, style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                    }
                    if (item.isOffer) {
                        Text(
                            text = "Minimum spend: ${Formatting.formatLocalCurrency(item.minBill, item.city)}",
                            style = MaterialTheme.typography.titleMedium,
                            color = SpotinTextPrimary,
                        )
                    } else if (item.minBill != null) {
                        Text(
                            text = if (item.minBill <= 0.0) {
                                "Entry fee: Free"
                            } else {
                                "Entry fee: ${Formatting.formatLocalCurrency(item.minBill, item.city)}"
                            },
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    if (item.details.isNotBlank()) {
                        Text(item.details, style = MaterialTheme.typography.bodyMedium, color = SpotinTextPrimary.copy(alpha = 0.88f))
                    }
                    if (!item.isOffer) {
                        EventExtrasSection(item = item)
                    }
                    if (!item.whatToBring.isNullOrBlank()) {
                        Surface(
                            color = ObsidianSurfaceElevated,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("WHAT TO BRING", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                                Text(item.whatToBring, style = MaterialTheme.typography.bodySmall, color = SpotinTextPrimary)
                            }
                        }
                    }
                    if (isPriv && !item.inviteCode.isNullOrBlank()) {
                        Surface(
                            color = ObsidianSurfaceElevated,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column {
                                    Text("INVITE CODE", style = MaterialTheme.typography.labelSmall, color = ElectricIndigo)
                                    Text(
                                        text = item.inviteCode,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = SpotinTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                                OutlinedButton(
                                    onClick = {
                                        Formatting.shareInviteLink(
                                            context = context,
                                            inviteCode = item.inviteCode,
                                            title = item.title,
                                            subtitle = "${item.venueOrBrand}, ${item.city}",
                                        )
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Share", color = ElectricCyan)
                                }
                            }
                        }
                    }
                    val isHost = item.createdBy == currentUserId
                    val isApproval = item.joinMode.equals("approval", ignoreCase = true)
                    val myMember = eventMembers.firstOrNull { it.userId == currentUserId }
                    val canChat = isHost || myMember?.status == "approved"
                    val approvedCount = eventMembers.count { it.status == "approved" }
                    val totalGoing = goingCount + approvedCount

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            color = if (isApproval) Color(0xFFFBBF24).copy(alpha = 0.16f) else SpotinSuccess.copy(alpha = 0.16f),
                            shape = RoundedCornerShape(50),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = if (isApproval) Icons.Rounded.VerifiedUser else Icons.Rounded.Groups,
                                    contentDescription = null,
                                    tint = if (isApproval) Color(0xFFFBBF24) else SpotinSuccess,
                                    modifier = Modifier.size(13.dp),
                                )
                                Text(
                                    text = if (isApproval) "Approval" else "Direct Join",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (isApproval) Color(0xFFFBBF24) else SpotinSuccess,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                        if (!item.isOffer) {
                            Text("$totalGoing going", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                        }
                    }

                    // Details / Event Chat Switcher
                    if (!item.isOffer) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = eventDetailTab == "details",
                                onClick = { eventDetailTab = "details" },
                                label = { Text("Details") },
                                shape = RoundedCornerShape(50),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = SpotinChipInactiveBg,
                                    labelColor = SpotinChipInactiveText,
                                    selectedContainerColor = ElectricIndigo,
                                    selectedLabelColor = SpotinTextPrimary,
                                ),
                            )
                            FilterChip(
                                selected = eventDetailTab == "chat",
                                onClick = { eventDetailTab = "chat" },
                                label = { Text(if (canChat) "Event Chat" else "Chat (Locked)") },
                                leadingIcon = {
                                    Icon(
                                        imageVector = if (canChat) Icons.Rounded.ChatBubbleOutline else Icons.Rounded.Lock,
                                        contentDescription = null,
                                        modifier = Modifier.size(15.dp),
                                    )
                                },
                                shape = RoundedCornerShape(50),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = SpotinChipInactiveBg,
                                    labelColor = SpotinChipInactiveText,
                                    selectedContainerColor = ElectricIndigo,
                                    selectedLabelColor = SpotinTextPrimary,
                                ),
                            )
                        }
                    }

                    if (!item.isOffer && eventDetailTab == "chat") {
                        if (!canChat) {
                            Surface(
                                color = ObsidianSurfaceElevated,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Column(
                                    modifier = Modifier.padding(16.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(28.dp))
                                    Text(
                                        text = when {
                                            myMember?.status == "pending" -> "Waiting for host approval"
                                            isApproval -> "Request to join to unlock Event Chat"
                                            else -> "Join Event to unlock Group Chat"
                                        },
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SpotinTextPrimary,
                                    )
                                    Text(
                                        text = "Text-only chat (max 500 chars) reserved for the host and approved attendees.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = SpotinTextMuted,
                                    )
                                    if (myMember?.status != "pending") {
                                        Button(
                                            onClick = {
                                                if (isGuest && !isPriv) {
                                                    guestNotice = true
                                                }
                                                onJoinOrRequestEvent(item)
                                            },
                                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                            shape = RoundedCornerShape(50),
                                        ) {
                                            Text(if (isApproval) "Request to Join" else "Join Event", fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }
                        } else {
                            Surface(
                                color = ObsidianSurfaceElevated,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text("Event Group Chat · text-only", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                                    if (eventMessages.isEmpty()) {
                                        Text("No messages yet. Say hi to the group!", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                                    } else {
                                        eventMessages.forEach { msg ->
                                            val canDelete = isHost || msg.userId == currentUserId
                                            Surface(
                                                color = if (msg.userId == currentUserId) ElectricCyan.copy(alpha = 0.16f) else ObsidianSurface,
                                                shape = RoundedCornerShape(12.dp),
                                                modifier = Modifier.fillMaxWidth(),
                                            ) {
                                                Row(
                                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                                                    verticalAlignment = Alignment.Top,
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                ) {
                                                    Column(modifier = Modifier.weight(1f)) {
                                                        Text(
                                                            "${if (msg.userId == currentUserId) "You" else msg.displayName} · ${msg.createdLabel}",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = AccentViolet,
                                                        )
                                                        Text(msg.text, style = MaterialTheme.typography.bodySmall, color = SpotinTextPrimary)
                                                    }
                                                    if (canDelete) {
                                                        IconButton(
                                                            onClick = { onDeleteEventMessage(item, msg.id) },
                                                            modifier = Modifier.size(24.dp),
                                                        ) {
                                                            Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete", tint = SpotinTextMuted, modifier = Modifier.size(16.dp))
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedTextField(
                                            value = chatDraft,
                                            onValueChange = { if (it.length <= 500) chatDraft = it },
                                            placeholder = { Text("Message (${chatDraft.length}/500)") },
                                            modifier = Modifier.weight(1f),
                                            maxLines = 2,
                                        )
                                        IconButton(
                                            onClick = {
                                                val clean = chatDraft.trim()
                                                if (clean.isNotEmpty()) {
                                                    onSendEventMessage(item, clean)
                                                    chatDraft = ""
                                                }
                                            },
                                        ) {
                                            Icon(Icons.Rounded.Send, contentDescription = "Send", tint = ElectricCyan)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (guestNotice && isGuest) {
                        Surface(
                            color = ElectricIndigo.copy(alpha = 0.16f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "Guest mode — saved locally on this device. Sign in from Profile to sync across devices.",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextPrimary,
                                modifier = Modifier.padding(10.dp),
                            )
                        }
                    }

                    if (!eventSocialError.isNullOrBlank()) {
                        Surface(
                            color = MaterialTheme.colorScheme.error.copy(alpha = 0.14f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = eventSocialError,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.error,
                                modifier = Modifier.padding(10.dp),
                            )
                        }
                    }

                    // One-Tap Action Bar + Source Attribution
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (!item.isOffer && !isHost) {
                            Button(
                                onClick = {
                                    if (isGuest && !isPriv) guestNotice = true
                                    onJoinOrRequestEvent(item)
                                },
                                modifier = Modifier.weight(1f),
                                enabled = myMember?.status != "pending",
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (myMember?.status == "approved") SpotinSuccess else ElectricCyan,
                                    contentColor = Color.White,
                                ),
                                shape = RoundedCornerShape(50),
                            ) {
                                Text(
                                    text = when (myMember?.status) {
                                        "approved" -> "Joined ✓"
                                        "pending" -> "Pending"
                                        else -> if (isApproval) "Request Join" else "Join Event"
                                    },
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                        if (!item.isOffer) {
                            OutlinedButton(
                                onClick = { onToggleRsvp(item.id) },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(50),
                            ) {
                                if (isGoing) {
                                    Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = SpotinSuccess, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                }
                                Text(if (isGoing) "Saved RSVP" else "RSVP", color = if (isGoing) SpotinSuccess else SpotinTextPrimary)
                            }
                        }
                    }

                    val evtSourceUrl = Formatting.sanitizeExternalUrl(item.sourceUrl)
                        ?: if (!isPriv) Formatting.resolveVenueMapUrl(item.venueOrBrand, item.city) else null
                    val evtSourceLabel = when {
                        Formatting.isSafeHttpsUrl(item.sourceUrl) -> "Official Site"
                        !isPriv -> "Venue Map"
                        else -> "Community Hosted on Spotin"
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { Formatting.openMapsDirections(context, "${item.venueOrBrand}, ${item.city}") },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(50),
                        ) {
                            Icon(Icons.Rounded.Directions, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Directions", color = SpotinTextPrimary)
                        }
                        if (evtSourceUrl != null) {
                            OutlinedButton(
                                onClick = { Formatting.openSafeHttpsUrl(context, evtSourceUrl) },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(50),
                            ) {
                                Text(evtSourceLabel, color = AccentViolet)
                                Spacer(modifier = Modifier.width(4.dp))
                                Icon(Icons.Rounded.OpenInNew, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(15.dp))
                            }
                        }
                    }
                    if (!item.isOffer) {
                        OutlinedButton(
                            onClick = {
                                Formatting.openGoogleCalendar(
                                    context = context,
                                    title = item.title,
                                    startIso = null,
                                    details = "${item.dateLabel} · ${item.details}".trim(),
                                    location = "${item.venueOrBrand}, ${item.city}",
                                )
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(50),
                            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.45f)),
                        ) {
                            Icon(Icons.Rounded.CalendarMonth, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Add to Calendar", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                is DetailContent.SportDetail -> {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (detail.isLive) LivePulseDot()
                        Text(detail.badge, style = MaterialTheme.typography.labelSmall, color = AccentViolet, fontWeight = FontWeight.Bold)
                    }
                    Text(detail.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    Text(detail.subtitle, style = MaterialTheme.typography.titleMedium, color = AccentViolet)
                    Text("${detail.venue} · ${detail.sourceName}", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                    if (Formatting.isSafeHttpsUrl(detail.sourceUrl)) {
                        Button(
                            onClick = { Formatting.openSafeHttpsUrl(context, detail.sourceUrl) },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                            shape = RoundedCornerShape(50),
                        ) {
                            Text("Open ${detail.sourceName}", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                    OutlinedButton(
                        onClick = {
                            onPlanWatchParty(
                                com.spotin.app.model.WatchPartyPrefill(
                                    title = "${detail.title} Screening",
                                    category = "Sports / Turf",
                                    sourceUrl = detail.sourceUrl,
                                    note = "Watching ${detail.title} live together!",
                                )
                            )
                            onDismiss()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(50),
                        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.55f)),
                    ) {
                        Icon(Icons.Rounded.Groups, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Plan a Watch Party", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            // Episode Check-In for Series / Anime
            if (isEpisodic) {
                HorizontalDivider(color = SpotinBorder)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Episode Check-In", style = MaterialTheme.typography.titleSmall, color = SpotinTextPrimary)
                        Text(
                            text = if (watchedEpisode > 0) "Watched through Episode $watchedEpisode" else "Track your progress",
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextMuted,
                        )
                    }
                    Button(
                        onClick = { onMarkEpisodeWatched(targetId, watchedEpisode + 1) },
                        colors = ButtonDefaults.buttonColors(containerColor = ObsidianSurfaceElevated, contentColor = ElectricCyan),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text("Mark Ep ${watchedEpisode + 1} Watched")
                    }
                }
            }

            // Community Ratings & Reviews
            HorizontalDivider(color = SpotinBorder)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Ratings & Reviews (${reviews.size})", style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                if (averageRating != null) {
                    Text(
                        text = "★ ${String.format("%.1f", averageRating)} / 5",
                        style = MaterialTheme.typography.labelLarge,
                        color = AccentMoviesAmber,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                for (star in 1..5) {
                    Icon(
                        imageVector = Icons.Rounded.Star,
                        contentDescription = "$star stars",
                        tint = if (star <= selectedStars) AccentMoviesAmber else SpotinBorder,
                        modifier = Modifier
                            .size(28.dp)
                            .clickable { selectedStars = star },
                    )
                }
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                REVIEW_TAGS.forEach { tag ->
                    val active = selectedTag == tag
                    FilterChip(
                        selected = active,
                        onClick = { selectedTag = if (active) null else tag },
                        label = { Text(tag, style = MaterialTheme.typography.labelSmall) },
                        shape = RoundedCornerShape(50),
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = SpotinChipInactiveBg,
                            labelColor = SpotinChipInactiveText,
                            selectedContainerColor = ElectricCyan,
                            selectedLabelColor = Color.White,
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
            OutlinedTextField(
                value = reviewText,
                onValueChange = { reviewText = it },
                placeholder = { Text("Add an optional review or tap Save Rating...") },
                modifier = Modifier.fillMaxWidth(),
                maxLines = 3,
            )
            Button(
                onClick = {
                    val clean = reviewText.trim()
                    onAddReview(targetId, selectedStars, clean, selectedTag)
                    reviewText = ""
                    selectedTag = null
                },
                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                shape = RoundedCornerShape(12.dp),
            ) {
                Text(if (reviewText.isBlank()) "Save Rating" else "Post Review", fontWeight = FontWeight.SemiBold)
            }
            for (review in reviews.take(4)) {
                Surface(
                    color = ObsidianSurfaceElevated,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("${review.authorName} · ★ ${review.rating}/5", style = MaterialTheme.typography.labelSmall, color = AccentMoviesAmber)
                            review.tag?.takeIf { it.isNotBlank() }?.let { tag ->
                                Surface(color = SpotinSecondaryButtonBg, shape = RoundedCornerShape(50)) {
                                    Text(
                                        text = tag,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SpotinSecondaryButtonText,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    )
                                }
                            }
                        }
                        if (review.body.isNotBlank()) {
                            Text(review.body, style = MaterialTheme.typography.bodySmall, color = SpotinTextPrimary)
                        }
                    }
                }
            }

            // Quick Discussion Comments
            HorizontalDivider(color = SpotinBorder)
            Text("Discussion (${comments.size})", style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
            OutlinedTextField(
                value = commentText,
                onValueChange = { commentText = it },
                placeholder = {
                    Text(
                        if (isEpisodic && watchedEpisode > 0) "Comment on Episode $watchedEpisode..."
                        else "Add a comment..."
                    )
                },
                modifier = Modifier.fillMaxWidth(),
                maxLines = 2,
            )
            OutlinedButton(
                onClick = {
                    val clean = commentText.trim()
                    if (clean.isNotEmpty()) {
                        onAddComment(targetId, clean, if (isEpisodic && watchedEpisode > 0) watchedEpisode else null)
                        commentText = ""
                    }
                },
                enabled = commentText.isNotBlank(),
                shape = RoundedCornerShape(12.dp),
            ) {
                Text("Post Comment", color = ElectricCyan)
            }
            for (comment in comments.take(4)) {
                Surface(
                    color = ObsidianSurfaceElevated,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        val tag = comment.episodeNumber?.let { " · Ep $it" } ?: ""
                        Text("${comment.authorName}$tag", style = MaterialTheme.typography.labelSmall, color = ElectricIndigo)
                        Text(comment.body, style = MaterialTheme.typography.bodySmall, color = SpotinTextPrimary)
                    }
                }
            }
        }
    }
}
