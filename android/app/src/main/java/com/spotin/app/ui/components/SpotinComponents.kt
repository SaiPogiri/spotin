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
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Directions
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Verified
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
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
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
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinAccentBrush
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinChipInactiveBg
import com.spotin.app.ui.theme.SpotinChipInactiveText
import com.spotin.app.ui.theme.SpotinSecondaryButtonBg
import com.spotin.app.ui.theme.SpotinSecondaryButtonBorder
import com.spotin.app.ui.theme.SpotinSecondaryButtonText
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinWarning

@Composable
fun SpotinLogoMark(size: Dp = 32.dp) {
    val shape = RoundedCornerShape(size * 0.28f)
    Box(
        modifier = Modifier
            .size(size)
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(Color(0xFF1C1433), Color(0xFF140E24), Color(0xFF0B0714))
                )
            )
            .border(1.dp, Color(0x66A78BFA), shape),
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
fun SpotinTopWordmark() {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        SpotinLogoMark(size = 32.dp)
        Text(
            text = buildAnnotatedString {
                withStyle(SpanStyle(color = SpotinTextPrimary, fontWeight = FontWeight.Bold)) {
                    append("Spot")
                }
                withStyle(SpanStyle(brush = SpotinAccentBrush, fontWeight = FontWeight.Bold)) {
                    append("in")
                }
            },
            style = MaterialTheme.typography.titleLarge,
        )
    }
}

@Composable
fun PosterCard(
    item: EntertainmentItem,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(18.dp))
            .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick),
        color = ObsidianSurface,
        shape = RoundedCornerShape(18.dp),
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(185.dp)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(Color(0xFF1C1433), Color(0xFF2E1E59), Color(0xFF140E24))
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
                        color = ObsidianBg.copy(alpha = 0.82f),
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
                            color = ObsidianBg.copy(alpha = 0.82f),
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
    onToggleSave: (String) -> Unit,
    onToggleRsvp: (String) -> Unit,
    onToggleReminder: (String) -> Unit,
    onSetWatchStatus: (String, String) -> Unit = { _, _ -> },
    onMarkEpisodeWatched: (String, Int) -> Unit,
    onAddReview: (String, Int, String, String?) -> Unit,
    onAddComment: (String, String, Int?) -> Unit,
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
    val averageRating = if (reviews.isNotEmpty()) reviews.map { it.rating }.average() else null

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ObsidianSurface,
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
                    Text(
                        text = buildString {
                            append("Source: ")
                            append(Formatting.friendlySourceName(item.source))
                            item.releaseDate?.let {
                                append(" · ")
                                append(Formatting.formatShortDate(it))
                            }
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )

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
                            shape = RoundedCornerShape(14.dp),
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
                        if (Formatting.isSafeHttpsUrl(item.officialUrl)) {
                            Button(
                                onClick = { Formatting.openSafeHttpsUrl(context, item.officialUrl) },
                                modifier = Modifier.weight(1.3f),
                                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                shape = RoundedCornerShape(14.dp),
                            ) {
                                Text("Official Source", fontWeight = FontWeight.SemiBold)
                                Spacer(modifier = Modifier.width(6.dp))
                                Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }

                is DetailContent.NewsDetail -> {
                    val item = detail.item
                    Surface(color = ElectricIndigo.copy(alpha = 0.2f), shape = RoundedCornerShape(50)) {
                        Text(
                            text = item.sourceName,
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
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text("Read on ${item.sourceName}", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    } else {
                        Text("Details from Spotin feed", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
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
                    }
                    if (item.details.isNotBlank()) {
                        Text(item.details, style = MaterialTheme.typography.bodyMedium, color = SpotinTextPrimary.copy(alpha = 0.88f))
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
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (!item.isOffer) {
                            OutlinedButton(
                                onClick = { onToggleRsvp(item.id) },
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(14.dp),
                            ) {
                                if (isGoing) {
                                    Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = SpotinSuccess, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                }
                                Text(if (isGoing) "Going" else "I'm Going", color = if (isGoing) SpotinSuccess else SpotinTextPrimary)
                            }
                        }
                        Button(
                            onClick = { Formatting.openMapsDirections(context, "${item.venueOrBrand}, ${item.city}") },
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Icon(Icons.Rounded.Directions, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Navigate")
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
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text("Open Match Center", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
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
