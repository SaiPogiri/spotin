package com.spotin.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.spotin.app.data.EventForwardParser
import com.spotin.app.data.Formatting
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.WatchPartyPrefill
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

private val OrganizerTypes = listOf(
    "Friend Group",
    "Apartment / Society",
    "Club / Community",
    "College Group",
    "Independent Host",
)

private val GatheringCategories = listOf(
    "Movie Night",
    "Picnic / Outing",
    "Potluck / Dinner",
    "Game Night",
    "Sports / Turf",
    "Music / Jam",
    "Workshop",
    "Festival / Celebration",
    "Meetup",
    "Other",
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubmitEventSheet(
    defaultCity: String = "Visakhapatnam",
    prefill: WatchPartyPrefill? = null,
    onCreateEvent: suspend (
        title: String,
        category: String,
        city: String,
        state: String?,
        venue: String,
        dateLabel: String,
        organizerType: String,
        organizerName: String,
        isPrivate: Boolean,
        joinMode: String,
        isFree: Boolean,
        entryFee: Double,
        maxGuests: Int?,
        whatToBring: String?,
        sourceUrl: String?,
    ) -> NearbyItem,
    onOpenEventDetail: (NearbyItem) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var isPrivate by remember { mutableStateOf(false) }
    var joinMode by remember { mutableStateOf("direct") }
    var organizerType by remember { mutableStateOf(OrganizerTypes.first()) }
    var category by remember(prefill) {
        mutableStateOf(
            prefill?.category?.takeIf { GatheringCategories.contains(it) }
                ?: GatheringCategories.first()
        )
    }
    var title by remember(prefill) { mutableStateOf(prefill?.title.orEmpty()) }
    var city by remember(prefill, defaultCity) {
        mutableStateOf(prefill?.city?.takeIf { it.isNotBlank() } ?: defaultCity.ifBlank { "Visakhapatnam" })
    }
    var stateName by remember { mutableStateOf("") }
    var venue by remember { mutableStateOf("") }
    var organizerName by remember { mutableStateOf("") }
    var dateLabel by remember { mutableStateOf("") }
    var isFree by remember { mutableStateOf(true) }
    var entryFeeText by remember { mutableStateOf("0") }
    var maxGuestsText by remember { mutableStateOf("") }
    var whatToBring by remember(prefill) { mutableStateOf(prefill?.note.orEmpty()) }
    var sourceUrl by remember(prefill) { mutableStateOf(prefill?.sourceUrl.orEmpty()) }
    var errorText by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    val coroutineScope = rememberCoroutineScope()
    var createdEvent by remember { mutableStateOf<NearbyItem?>(null) }
    var showForwardParser by remember { mutableStateOf(false) }
    var forwardText by remember { mutableStateOf("") }
    var parseFeedback by remember { mutableStateOf<String?>(null) }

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
        val finished = createdEvent
        if (finished != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                val isPriv = finished.visibility == "private" && !finished.inviteCode.isNullOrBlank()
                Icon(
                    imageVector = if (isPriv) Icons.Rounded.Lock else Icons.Rounded.CheckCircle,
                    contentDescription = null,
                    tint = if (isPriv) ElectricCyan else SpotinSuccess,
                    modifier = Modifier.size(48.dp),
                )
                Text(
                    text = if (isPriv) "Private Invite Ready!" else "Event Published Live!",
                    style = MaterialTheme.typography.headlineSmall,
                    color = SpotinTextPrimary,
                )
                Text(
                    text = if (isPriv) {
                        "Hidden from public feeds and search. Share this invite code or link with your group."
                    } else {
                        "Your event is now live immediately as a community listing."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )

                if (isPriv) {
                    val code = finished.inviteCode.orEmpty()
                    Surface(
                        color = ObsidianSurfaceElevated,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, ElectricCyan.copy(alpha = 0.35f), RoundedCornerShape(16.dp)),
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text("INVITE CODE", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                            Text(
                                text = code,
                                style = MaterialTheme.typography.headlineMedium,
                                color = ElectricCyan,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = Formatting.buildInviteUrl(code),
                                style = MaterialTheme.typography.labelSmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }

                    Button(
                        onClick = {
                            Formatting.shareInviteLink(
                                context = context,
                                inviteCode = code,
                                title = finished.title,
                                subtitle = "${finished.venueOrBrand}, ${finished.city}",
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Share Invite Link", fontWeight = FontWeight.SemiBold)
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedButton(
                        onClick = {
                            onDismiss()
                            onOpenEventDetail(finished)
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Text("Open Details", color = SpotinTextPrimary)
                    }
                    Button(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = ObsidianSurfaceElevated, contentColor = ElectricCyan),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Text("Done")
                    }
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text("Apartments · Friends · Clubs · Any Host", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                Text("Host an Event", style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)

                // Quick Plans & WhatsApp Forward Auto-Fill Parser
                Surface(
                    color = ObsidianSurfaceElevated,
                    shape = RoundedCornerShape(16.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, SpotinBorder),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(16.dp))
                                Text("Quick Plan / Forward", style = MaterialTheme.typography.labelLarge, color = ElectricCyan)
                            }
                            OutlinedButton(
                                onClick = { showForwardParser = !showForwardParser },
                                shape = RoundedCornerShape(50),
                            ) {
                                Text(
                                    text = if (showForwardParser) "Hide" else "Paste Text",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinTextPrimary,
                                )
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            EventForwardParser.quickPresets.forEach { preset ->
                                FilterChip(
                                    selected = title == preset.title,
                                    onClick = {
                                        title = preset.title
                                        category = preset.category
                                        maxGuestsText = preset.maxGuests
                                        whatToBring = preset.whatToBring
                                        isFree = preset.isFree
                                        if (preset.isFree) entryFeeText = "0"
                                        parseFeedback = "Preset applied: ${preset.label}"
                                    },
                                    label = { Text(preset.label, style = MaterialTheme.typography.labelSmall) },
                                    shape = RoundedCornerShape(50),
                                    colors = FilterChipDefaults.filterChipColors(
                                        containerColor = ObsidianBg,
                                        labelColor = SpotinTextMuted,
                                        selectedContainerColor = ElectricCyan.copy(alpha = 0.22f),
                                        selectedLabelColor = SpotinTextPrimary,
                                    ),
                                )
                            }
                        }

                        if (showForwardParser) {
                            OutlinedTextField(
                                value = forwardText,
                                onValueChange = { forwardText = it },
                                placeholder = { Text("Paste WhatsApp/IG forward (e.g. 'Box Cricket tomorrow 7pm @ Rush Arena Vizag, ₹250, need 6 players')") },
                                modifier = Modifier.fillMaxWidth(),
                                minLines = 2,
                                maxLines = 4,
                            )
                            Button(
                                onClick = {
                                    val parsed = EventForwardParser.parse(forwardText)
                                    if (parsed.matchedFields.isEmpty()) {
                                        parseFeedback = "No event details detected — add venue, city, or time."
                                    } else {
                                        parsed.title?.let { title = it }
                                        parsed.city?.let { city = it }
                                        parsed.venue?.let { venue = it }
                                        parsed.dateLabel?.let { dateLabel = it }
                                        parsed.isFree?.let { isFree = it }
                                        parsed.entryFee?.let { entryFeeText = it }
                                        parsed.maxGuests?.let { maxGuestsText = it }
                                        parsed.category?.let { cat ->
                                            if (GatheringCategories.contains(cat)) category = cat
                                        }
                                        parsed.sourceUrl?.let { sourceUrl = it }
                                        parsed.whatToBring?.let { whatToBring = it }
                                        parseFeedback = "Auto-filled: ${parsed.matchedFields.joinToString(", ")}"
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                shape = RoundedCornerShape(50),
                            ) {
                                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Auto-Fill Details", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
                            }
                        }

                        parseFeedback?.let {
                            Text(it, style = MaterialTheme.typography.labelSmall, color = SpotinSuccess)
                        }
                    }
                }

                // Visibility Toggle
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .border(
                                1.dp,
                                if (!isPrivate) ElectricCyan else SpotinBorder,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { isPrivate = false },
                        color = if (!isPrivate) ElectricCyan.copy(alpha = 0.12f) else ObsidianSurfaceElevated,
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.Public, contentDescription = null, tint = if (!isPrivate) ElectricCyan else SpotinTextMuted, modifier = Modifier.size(18.dp))
                            Column {
                                Text("Public Event", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                                Text("Listed on Nearby", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                            }
                        }
                    }

                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .border(
                                1.dp,
                                if (isPrivate) ElectricIndigo else SpotinBorder,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { isPrivate = true },
                        color = if (isPrivate) ElectricIndigo.copy(alpha = 0.14f) else ObsidianSurfaceElevated,
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.Lock, contentDescription = null, tint = if (isPrivate) ElectricIndigo else SpotinTextMuted, modifier = Modifier.size(18.dp))
                            Column {
                                Text("Invite-Only", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                                Text("Link or code only", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                            }
                        }
                    }
                }

                // Join Mode Toggle (Direct Join vs Approval Join)
                Text("How can people join & chat?", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    val isDirect = joinMode == "direct"
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .border(
                                1.dp,
                                if (isDirect) SpotinSuccess else SpotinBorder,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { joinMode = "direct" },
                        color = if (isDirect) SpotinSuccess.copy(alpha = 0.14f) else ObsidianSurfaceElevated,
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.Groups, contentDescription = null, tint = if (isDirect) SpotinSuccess else SpotinTextMuted, modifier = Modifier.size(18.dp))
                            Column {
                                Text("Direct Join", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                                Text("Instant chat access", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                            }
                        }
                    }

                    val isApproval = joinMode == "approval"
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .border(
                                1.dp,
                                if (isApproval) Color(0xFFFBBF24) else SpotinBorder,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { joinMode = "approval" },
                        color = if (isApproval) Color(0xFFFBBF24).copy(alpha = 0.14f) else ObsidianSurfaceElevated,
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = if (isApproval) Color(0xFFFBBF24) else SpotinTextMuted, modifier = Modifier.size(18.dp))
                            Column {
                                Text("Approval", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                                Text("Host approves first", style = MaterialTheme.typography.labelSmall, color = SpotinTextMuted)
                            }
                        }
                    }
                }

                // Organizer Type Chips
                Text("Organizer Type", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (type in OrganizerTypes) {
                        val active = organizerType == type
                        FilterChip(
                            selected = active,
                            onClick = { organizerType = type },
                            label = { Text(type) },
                            shape = RoundedCornerShape(50),
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = ObsidianSurfaceElevated,
                                labelColor = SpotinTextMuted,
                                selectedContainerColor = ElectricCyan,
                                selectedLabelColor = Color.White,
                            ),
                        )
                    }
                }

                // Category Chips
                Text("Category", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (cat in GatheringCategories) {
                        val active = category == cat
                        FilterChip(
                            selected = active,
                            onClick = { category = cat },
                            label = { Text(cat) },
                            shape = RoundedCornerShape(50),
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = ObsidianSurfaceElevated,
                                labelColor = SpotinTextMuted,
                                selectedContainerColor = ElectricIndigo,
                                selectedLabelColor = SpotinTextPrimary,
                            ),
                        )
                    }
                }

                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text(if (isPrivate) "Gathering Title *" else "Event Title *") },
                    placeholder = { Text("Terrace Movie Night, Sunday Picnic...") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = city,
                        onValueChange = { city = it },
                        label = { Text("Town / City / Area *") },
                        placeholder = { Text("Any city, town, or village") },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    OutlinedTextField(
                        value = stateName,
                        onValueChange = { stateName = it },
                        label = { Text("State (optional)") },
                        placeholder = { Text("Andhra Pradesh...") },
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                }

                OutlinedTextField(
                    value = dateLabel,
                    onValueChange = { dateLabel = it },
                    label = { Text("Date / Time") },
                    placeholder = { Text("Sun, 7 PM") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                OutlinedTextField(
                    value = venue,
                    onValueChange = { venue = it },
                    label = { Text(if (isPrivate) "Spot / Clubhouse / Landmark *" else "Venue / Ground / Landmark *") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                OutlinedTextField(
                    value = organizerName,
                    onValueChange = { organizerName = it },
                    label = { Text("Host / Group Name (optional)") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = maxGuestsText,
                        onValueChange = { maxGuestsText = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Max Guests") },
                        placeholder = { Text("Optional") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                        singleLine = true,
                    )
                    if (!isFree) {
                        OutlinedTextField(
                            value = entryFeeText,
                            onValueChange = { entryFeeText = it.filter { ch -> ch.isDigit() || ch == '.' } },
                            label = { Text("Entry Fee") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.weight(1f),
                            singleLine = true,
                        )
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(
                        checked = isFree,
                        onCheckedChange = { isFree = it },
                        colors = CheckboxDefaults.colors(checkedColor = ElectricCyan, checkmarkColor = Color.White),
                    )
                    Text("Free gathering", style = MaterialTheme.typography.bodySmall, color = SpotinTextPrimary)
                }

                OutlinedTextField(
                    value = whatToBring,
                    onValueChange = { whatToBring = it.take(200) },
                    label = { Text("What to Bring (optional)") },
                    placeholder = { Text("Snacks, mat, racket, board game...") },
                    modifier = Modifier.fillMaxWidth(),
                    maxLines = 2,
                )

                errorText?.let { err ->
                    Text(err, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                }

                Spacer(modifier = Modifier.height(4.dp))
                Button(
                    onClick = {
                        val cleanTitle = title.trim()
                        val cleanCity = city.trim()
                        val cleanVenue = venue.trim()
                        if (cleanTitle.length < 3) {
                            errorText = "Please enter an event title (at least 3 characters)."
                            return@Button
                        }
                        if (cleanCity.isEmpty() || cleanVenue.isEmpty()) {
                            errorText = "Please enter both city and venue."
                            return@Button
                        }
                        errorText = null
                        val maxGuests = maxGuestsText.toIntOrNull()?.takeIf { it > 0 }
                        val fee = if (isFree) 0.0 else (entryFeeText.toDoubleOrNull() ?: 0.0)
                        isSubmitting = true
                        coroutineScope.launch {
                            try {
                                createdEvent = onCreateEvent(
                                    cleanTitle,
                                    category,
                                    cleanCity,
                                    stateName.trim().takeIf { it.isNotEmpty() },
                                    cleanVenue,
                                    dateLabel,
                                    organizerType,
                                    organizerName,
                                    isPrivate,
                                    joinMode,
                                    isFree,
                                    fee,
                                    maxGuests,
                                    whatToBring,
                                    sourceUrl.trim().takeIf { it.isNotEmpty() },
                                )
                            } catch (e: Exception) {
                                android.util.Log.e("SpotinCreateEvent", "Event publish failed", e)
                                errorText = e.message?.takeIf { it.isNotBlank() }
                                    ?: "Could not publish event. Please try again."
                            } finally {
                                isSubmitting = false
                            }
                        }
                    },
                    enabled = !isSubmitting,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    if (isPrivate && !isSubmitting) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                    }
                    Text(
                        text = when {
                            isSubmitting -> if (isPrivate) "Creating..." else "Publishing..."
                            isPrivate -> "Create Private Invite"
                            else -> "Publish Event Live"
                        },
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}
