package com.spotin.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddCircleOutline
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.RateReview
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.BuildConfig
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinIconPillBg
import com.spotin.app.ui.theme.SpotinIconPillBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

/**
 * Reusable 38.dp circular frosted-glass icon pill for the edge-to-edge top bar.
 */
@Composable
fun GlassTopBarIconButton(
    onClick: () -> Unit,
    enabled: Boolean = true,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.size(38.dp),
        shape = CircleShape,
        color = SpotinIconPillBg,
        border = BorderStroke(1.dp, com.spotin.app.ui.theme.LocalSpotinTabAccent.current.borderTint.copy(alpha = 0.72f)),
    ) {
        Box(contentAlignment = Alignment.Center) {
            content()
        }
    }
}

/**
 * Sleek circular frosted-glass two-line menu (=) icon pill matching Spotin Web's top-right menu.
 */
@Composable
fun TwoLineMenuButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlassTopBarIconButton(
        onClick = onClick,
        modifier = modifier,
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(4.5.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(
                modifier = Modifier
                    .width(15.dp)
                    .height(1.8.dp)
                    .clip(RoundedCornerShape(1.dp))
                    .background(SpotinTextPrimary),
            )
            Box(
                modifier = Modifier
                    .width(15.dp)
                    .height(1.8.dp)
                    .clip(RoundedCornerShape(1.dp))
                    .background(ElectricIndigo),
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SpotinMenuSheet(
    isGuest: Boolean,
    feedbackCount: Int,
    onOpenFaq: () -> Unit,
    onOpenFeedback: () -> Unit,
    onOpenCalendar: () -> Unit,
    onOpenHostEvent: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenLegal: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ObsidianSurface,
        contentColor = SpotinTextPrimary,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 6.dp)
                .padding(bottom = 26.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            // Profile / Guest summary header
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp))
                    .clickable {
                        onDismiss()
                        onOpenProfile()
                    },
                color = ObsidianSurfaceElevated,
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        SpotinLogoMark(size = 36.dp)
                        Column {
                            Text(
                                text = if (isGuest) "Guest Mode" else "Signed In",
                                style = MaterialTheme.typography.titleMedium,
                                color = SpotinTextPrimary,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = if (isGuest) "Saved locally on this device" else "Account synced",
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }
                    Icon(
                        imageVector = Icons.Rounded.PersonOutline,
                        contentDescription = null,
                        tint = ElectricIndigo,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }

            MenuRowItem(
                icon = Icons.Rounded.HelpOutline,
                title = "FAQs & Help",
                subtitle = "Events, 10-day window, local apps & privacy",
                onClick = {
                    onDismiss()
                    onOpenFaq()
                },
            )
            MenuRowItem(
                icon = Icons.Rounded.RateReview,
                title = "Submit Review & Feedback",
                subtitle = if (feedbackCount > 0) "$feedbackCount saved note(s) · suggest apps or report bugs" else "Rate Spotin or suggest local event sources",
                onClick = {
                    onDismiss()
                    onOpenFeedback()
                },
            )
            MenuRowItem(
                icon = Icons.Rounded.CalendarMonth,
                title = "Release Calendar",
                subtitle = "Upcoming movies, series & anime dates",
                onClick = {
                    onDismiss()
                    onOpenCalendar()
                },
            )
            MenuRowItem(
                icon = Icons.Rounded.AddCircleOutline,
                title = "Host an Event",
                subtitle = "Create public or private gatherings",
                onClick = {
                    onDismiss()
                    onOpenHostEvent()
                },
            )

            HorizontalDivider(color = SpotinBorder, modifier = Modifier.padding(vertical = 4.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf(
                    "terms" to "Terms",
                    "privacy" to "Privacy",
                    "sources" to "Sources",
                ).forEach { (section, label) ->
                    Surface(
                        onClick = {
                            onDismiss()
                            onOpenLegal(section)
                        },
                        shape = RoundedCornerShape(12.dp),
                        color = ObsidianSurfaceElevated,
                        border = BorderStroke(1.dp, SpotinBorder),
                        modifier = Modifier.weight(1f),
                    ) {
                        Row(
                            modifier = Modifier.padding(vertical = 10.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Shield,
                                contentDescription = null,
                                tint = ElectricIndigo,
                                modifier = Modifier.size(14.dp),
                            )
                            Text(
                                text = " $label",
                                style = MaterialTheme.typography.labelMedium,
                                color = SpotinTextPrimary,
                            )
                        }
                    }
                }
            }

            Text(
                text = "Discover. Rate. Gather. · © 2026 Spotin · v${BuildConfig.VERSION_NAME}",
                style = MaterialTheme.typography.labelSmall,
                color = SpotinTextMuted,
                modifier = Modifier.padding(top = 6.dp, start = 4.dp),
            )
        }
    }
}

@Composable
private fun MenuRowItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = Color.Transparent,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 6.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(ElectricCyan.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = ElectricIndigo,
                    modifier = Modifier.size(20.dp),
                )
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    color = SpotinTextPrimary,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
            }
            Icon(
                imageVector = Icons.Rounded.ChevronRight,
                contentDescription = null,
                tint = SpotinTextMuted,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}
