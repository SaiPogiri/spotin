package com.spotin.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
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
import com.spotin.app.model.DetailContent
import com.spotin.app.model.EntertainmentItem
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinAccentBrush
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinWarning

@Composable
fun SpotinLogoMark(size: Dp = 32.dp) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.26f))
            .background(ObsidianSurface)
            .border(1.dp, SpotinBorder, RoundedCornerShape(size * 0.26f)),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.size(size * 0.72f)) {
            val w = this.size.width
            val h = this.size.height
            val pin = Path().apply {
                moveTo(w * 0.5f, h * 0.08f)
                cubicTo(w * 0.26f, h * 0.08f, w * 0.14f, h * 0.26f, w * 0.14f, h * 0.44f)
                cubicTo(w * 0.14f, h * 0.68f, w * 0.42f, h * 0.88f, w * 0.5f, h * 0.94f)
                cubicTo(w * 0.58f, h * 0.88f, w * 0.86f, h * 0.68f, w * 0.86f, h * 0.44f)
                cubicTo(w * 0.86f, h * 0.26f, w * 0.74f, h * 0.08f, w * 0.5f, h * 0.08f)
                close()
            }
            drawPath(path = pin, brush = Brush.linearGradient(listOf(ElectricCyan, ElectricIndigo)))

            val play = Path().apply {
                moveTo(w * 0.40f, h * 0.30f)
                lineTo(w * 0.67f, h * 0.44f)
                lineTo(w * 0.40f, h * 0.58f)
                close()
            }
            drawPath(path = play, color = ObsidianSurface)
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
                            colors = listOf(Color(0xFF161D2E), Color(0xFF0E3A47), Color(0xFF0F1420))
                        )
                    )
            ) {
                if (!item.posterUrl.isNullOrBlank()) {
                    AsyncImage(
                        model = item.posterUrl,
                        contentDescription = item.title,
                        contentScale = ContentScale.Crop,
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
                                colors = listOf(Color.Transparent, Color(0xCC07090F)),
                                startY = 120f,
                            )
                        )
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .align(Alignment.TopStart)
                        .padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        color = ObsidianBg.copy(alpha = 0.78f),
                        shape = RoundedCornerShape(50),
                    ) {
                        Text(
                            text = item.type.replaceFirstChar { it.uppercase() },
                            style = MaterialTheme.typography.labelSmall,
                            color = ElectricCyan,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        )
                    }
                    item.rating?.let { score ->
                        Surface(
                            color = ObsidianBg.copy(alpha = 0.78f),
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
                                    tint = ElectricCyan,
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
            .background(ElectricCyan)
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SpotinDetailBottomSheet(
    detail: DetailContent,
    isSaved: Boolean,
    onToggleSave: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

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
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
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
                                color = ObsidianBg,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            )
                        }
                        item.rating?.let { score ->
                            Text(
                                text = "★ ${String.format("%.1f", score)} / 10",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricCyan,
                            )
                        }
                    }

                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.headlineSmall,
                        color = SpotinTextPrimary,
                    )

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
                        Text(
                            text = item.synopsis,
                            style = MaterialTheme.typography.bodyMedium,
                            color = SpotinTextPrimary.copy(alpha = 0.88f),
                        )
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedButton(
                            onClick = { onToggleSave(item.id) },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Icon(
                                imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                                contentDescription = null,
                                tint = ElectricCyan,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isSaved) "Saved" else "Save", color = SpotinTextPrimary)
                        }

                        if (Formatting.isSafeHttpsUrl(item.officialUrl)) {
                            Button(
                                onClick = { Formatting.openSafeHttpsUrl(context, item.officialUrl) },
                                modifier = Modifier.weight(1.3f),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = ElectricCyan,
                                    contentColor = ObsidianBg,
                                ),
                                shape = RoundedCornerShape(14.dp),
                            ) {
                                Text("View Full Details", fontWeight = FontWeight.SemiBold)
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
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = ObsidianBg),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text("View Full Details on ${item.sourceName}", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                is DetailContent.NearbyDetail -> {
                    val item = detail.item
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        VerificationBadgeChip(item.verificationStatus)
                        Text(
                            text = "${item.city} · ${String.format("%.1f", item.distanceKm)} km away",
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextMuted,
                        )
                    }
                    Text(item.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    Text(
                        text = "${item.venueOrBrand} · ${item.dateLabel}",
                        style = MaterialTheme.typography.bodySmall,
                        color = ElectricCyan,
                    )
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
                    if (Formatting.isSafeHttpsUrl(item.sourceUrl)) {
                        Button(
                            onClick = { Formatting.openSafeHttpsUrl(context, item.sourceUrl) },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = ObsidianBg),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text("View Official Details", fontWeight = FontWeight.SemiBold)
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }

                is DetailContent.SportDetail -> {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (detail.isLive) LivePulseDot()
                        Text(detail.badge, style = MaterialTheme.typography.labelSmall, color = ElectricCyan, fontWeight = FontWeight.Bold)
                    }
                    Text(detail.title, style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    Text(detail.subtitle, style = MaterialTheme.typography.titleMedium, color = ElectricCyan)
                    Text(
                        text = "${detail.venue} · ${detail.sourceName}",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                    Button(
                        onClick = { Formatting.openSafeHttpsUrl(context, detail.sourceUrl) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = ObsidianBg),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Text("Open Match Center", fontWeight = FontWeight.SemiBold)
                        Spacer(modifier = Modifier.width(6.dp))
                        Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                    }
                }
            }
        }
    }
}
