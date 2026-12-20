package com.spotin.app.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.HelpOutline
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarOutline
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
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.spotin.app.data.Formatting
import com.spotin.app.model.AppFeedbackItem
import com.spotin.app.ui.theme.AccentMoviesAmber
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private val FEEDBACK_CATEGORY_LIST = listOf(
    "General Feedback",
    "Bug Report",
    "Feature Request",
    "Missing Local Event / Source",
    "Content / Info Correction",
)

private fun formatFeedbackBody(item: AppFeedbackItem): String = buildString {
    append("Spotin Review & Feedback\n")
    append("Rating: ${"★".repeat(item.rating)}${"☆".repeat(5 - item.rating)} (${item.rating}/5)\n")
    append("Category: ${item.category}\n")
    if (item.city.isNotBlank()) append("City / Area: ${item.city}\n")
    if (!item.sourceUrl.isNullOrBlank()) append("Suggested Link: ${item.sourceUrl}\n")
    append("Message: ${item.message}")
}

@Composable
fun FeedbackScreen(
    defaultCity: String,
    initialCategory: String = "General Feedback",
    history: List<AppFeedbackItem>,
    onSubmitFeedback: (rating: Int, category: String, city: String, sourceUrl: String?, message: String) -> AppFeedbackItem,
    onDeleteFeedback: (String) -> Unit,
    onOpenFaq: () -> Unit,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    var rating by remember { mutableIntStateOf(5) }
    var category by remember(initialCategory) { mutableStateOf(initialCategory) }
    var city by remember(defaultCity) { mutableStateOf(defaultCity) }
    var sourceUrl by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }
    var lastSubmitted by remember { mutableStateOf<AppFeedbackItem?>(null) }

    fun shareFeedback(item: AppFeedbackItem) {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "[Spotin Feedback] ${item.category} (${item.rating}/5)")
            putExtra(Intent.EXTRA_TEXT, formatFeedbackBody(item))
        }
        val chooser = Intent.createChooser(intent, "Share Spotin Feedback")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(chooser)
        } catch (_: Exception) {
            // Ignore if no share handler exists.
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 92.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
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
                        Text("Spotin App", style = MaterialTheme.typography.labelSmall, color = ElectricIndigo)
                        Text("Review & Feedback", style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    }
                }
                IconButton(onClick = onOpenFaq) {
                    Icon(Icons.Rounded.HelpOutline, contentDescription = "FAQs", tint = ElectricCyan)
                }
            }
        }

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
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Text(
                        text = "Rate Spotin, report bugs, or suggest local event apps, clubs & Instagram pages.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Your Rating", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            (1..5).forEach { star ->
                                val filled = star <= rating
                                IconButton(onClick = { rating = star }) {
                                    Icon(
                                        imageVector = if (filled) Icons.Rounded.Star else Icons.Rounded.StarOutline,
                                        contentDescription = "Rate $star stars",
                                        tint = if (filled) AccentMoviesAmber else SpotinTextMuted,
                                        modifier = Modifier.size(30.dp),
                                    )
                                }
                            }
                            Text(
                                text = "$rating / 5",
                                style = MaterialTheme.typography.labelLarge,
                                color = ElectricIndigo,
                            )
                        }
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Feedback Type", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(FEEDBACK_CATEGORY_LIST) { cat ->
                                FilterChip(
                                    selected = category == cat,
                                    onClick = { category = cat },
                                    label = { Text(cat) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        containerColor = ObsidianSurfaceElevated,
                                        labelColor = SpotinTextMuted,
                                        selectedContainerColor = ElectricCyan,
                                        selectedLabelColor = Color.White,
                                    ),
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = city,
                        onValueChange = { city = it.take(80) },
                        label = { Text("City / Town (Optional)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = SpotinBorder,
                            focusedTextColor = SpotinTextPrimary,
                            unfocusedTextColor = SpotinTextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )

                    OutlinedTextField(
                        value = sourceUrl,
                        onValueChange = { sourceUrl = it },
                        label = { Text("Local App / Instagram Link (Optional)") },
                        placeholder = { Text("https://example.org/events or Instagram page") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = SpotinBorder,
                            focusedTextColor = SpotinTextPrimary,
                            unfocusedTextColor = SpotinTextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )

                    OutlinedTextField(
                        value = message,
                        onValueChange = { message = it.take(1000) },
                        label = { Text("Your Review or Suggestion *") },
                        placeholder = {
                            Text(
                                if (category == "Missing Local Event / Source") {
                                    "Tell us which local app, club, or Instagram page we should add..."
                                } else {
                                    "Share what you love or what we should improve..."
                                }
                            )
                        },
                        supportingText = { Text("${message.length}/1000", color = SpotinTextMuted) },
                        minLines = 3,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = SpotinBorder,
                            focusedTextColor = SpotinTextPrimary,
                            unfocusedTextColor = SpotinTextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )

                    errorText?.let { msg ->
                        Text(msg, style = MaterialTheme.typography.bodySmall, color = Color(0xFFFB7185))
                    }

                    Button(
                        onClick = {
                            errorText = null
                            if (message.trim().length < 6) {
                                errorText = "Please write at least a short note (6+ characters)."
                                return@Button
                            }
                            val rawUrl = sourceUrl.trim()
                            val cleanUrl = if (rawUrl.isNotEmpty()) {
                                Formatting.sanitizeExternalUrl(rawUrl) ?: run {
                                    errorText = "Please enter a valid http(s) link or leave it blank."
                                    return@Button
                                }
                            } else {
                                null
                            }
                            val saved = onSubmitFeedback(rating, category, city.trim(), cleanUrl, message.trim())
                            lastSubmitted = saved
                            message = ""
                            sourceUrl = ""
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = ElectricCyan,
                            contentColor = Color.White,
                        ),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Submit Feedback", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        lastSubmitted?.let { item ->
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.dp, SpotinSuccess.copy(alpha = 0.45f), RoundedCornerShape(18.dp)),
                    color = SpotinSuccess.copy(alpha = 0.1f),
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = SpotinSuccess)
                            Text("Saved — thank you for your feedback!", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = { shareFeedback(item) },
                            border = BorderStroke(1.dp, SpotinBorder),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SpotinTextPrimary),
                        ) {
                            Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                            Text("  Share or Send Feedback")
                        }
                    }
                }
            }
        }

        if (history.isNotEmpty()) {
            item {
                Text(
                    text = "Your Saved Feedback (${history.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = SpotinTextPrimary,
                )
            }
            items(history, key = { it.id }) { item ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(16.dp)),
                    color = ObsidianSurface,
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top,
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = "${"★".repeat(item.rating)}${"☆".repeat(5 - item.rating)} · ${item.category}",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricIndigo,
                            )
                            Text(item.message, style = MaterialTheme.typography.bodyMedium, color = SpotinTextPrimary)
                            if (item.city.isNotBlank()) {
                                Text(item.city, style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                            }
                            if (!item.sourceUrl.isNullOrBlank()) {
                                Text(
                                    text = item.sourceUrl,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = ElectricCyan,
                                    modifier = Modifier.padding(top = 2.dp),
                                )
                            }
                            Text(item.createdAtLabel, style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                        }
                        Row {
                            IconButton(onClick = { shareFeedback(item) }) {
                                Icon(Icons.Rounded.Share, contentDescription = "Share", tint = ElectricIndigo, modifier = Modifier.size(18.dp))
                            }
                            IconButton(onClick = { onDeleteFeedback(item.id) }) {
                                Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete", tint = Color(0xFFFB7185), modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
