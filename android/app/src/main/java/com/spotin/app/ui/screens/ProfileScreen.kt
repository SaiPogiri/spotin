package com.spotin.app.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import com.spotin.app.BuildConfig
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.NearbyItem
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.SpotinLogoMark
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.LocalSpotinTabAccent
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinGlassCardFill
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

@Composable
fun ProfileScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
    onOpenLegal: (String) -> Unit,
    onOpenFaq: () -> Unit = {},
    onOpenFeedback: () -> Unit = {},
    onContinueAsGuest: () -> Unit = {},
    onSignIn: (email: String, password: String) -> Unit = { _, _ -> },
    onSignUp: (name: String, email: String, password: String) -> Unit = { _, _, _ -> },
    onSignOut: () -> Unit = {},
    onClearAuthError: () -> Unit = {},
    onOpenHostEvent: () -> Unit = {},
    onUpdateEvent: (id: String, title: String, city: String, venue: String, dateLabel: String, joinMode: String) -> Unit = { _, _, _, _, _, _ -> },
    onDeleteEvent: (id: String) -> Unit = {},
    onToggleRsvp: (id: String) -> Unit = {},
    onUpdateMemberStatus: (eventId: String, memberId: String, status: String) -> Unit = { _, _, _ -> },
) {
    val context = LocalContext.current
    val savedItems = state.entertainment.filter { state.savedIds.contains(it.id) }

    var authMode by remember { mutableStateOf("signin") }
    var authName by remember { mutableStateOf("") }
    var authEmail by remember { mutableStateOf("") }
    var authPassword by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    var myEventsTab by remember { mutableStateOf("hosted") }
    var editingEventId by remember { mutableStateOf<String?>(null) }
    var editTitle by remember { mutableStateOf("") }
    var editCity by remember { mutableStateOf("") }
    var editVenue by remember { mutableStateOf("") }
    var editDate by remember { mutableStateOf("") }
    var editJoinMode by remember { mutableStateOf("direct") }
    var confirmDeleteId by remember { mutableStateOf<String?>(null) }

    val hostedEvents = remember(state.nearbyItems, state.privateEvents, state.currentUserId) {
        (state.privateEvents + state.nearbyItems.filter {
            it.createdBy == state.currentUserId || it.createdBy == "local_user"
        }).distinctBy { it.id }
    }
    val pendingRequests = remember(hostedEvents, state.eventMembersByEvent) {
        hostedEvents.flatMap { ev ->
            state.eventMembersByEvent[ev.id].orEmpty()
                .filter { it.status == "pending" }
                .map { ev to it }
        }
    }
    val rsvpedNearby = remember(state.nearbyItems, state.privateEvents, state.rsvpEventIds) {
        (state.nearbyItems + state.privateEvents)
            .distinctBy { it.id }
            .filter { state.rsvpEventIds.contains(it.id) }
    }
    val rsvpedSports = remember(state.localSportsEvents, state.rsvpEventIds) {
        state.localSportsEvents.filter { state.rsvpEventIds.contains(it.id) }
    }

    val tabAccent = LocalSpotinTabAccent.current

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Text(
                text = "Account, Events & Watchlist",
                style = MaterialTheme.typography.labelMedium,
                color = SpotinTextMuted,
            )
        }

        // Account / Native Sign-In Card
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(22.dp))
                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(22.dp)),
                color = SpotinGlassCardFill,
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
                                    text = if (state.isGuest) "Browsing as Guest" else state.currentUserName,
                                    style = MaterialTheme.typography.titleLarge,
                                    color = SpotinTextPrimary,
                                )
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (state.isGuest) ElectricCyan.copy(alpha = 0.18f) else SpotinSuccess.copy(alpha = 0.18f),
                                ) {
                                    Text(
                                        text = if (state.isGuest) "Guest" else "Synced",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (state.isGuest) ElectricIndigo else SpotinSuccess,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    )
                                }
                            }
                            Text(
                                text = if (state.isGuest) {
                                    "Saved titles, ratings & location stay on this device."
                                } else {
                                    state.currentUserEmail ?: "Connected to Spotin Cloud."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }

                    if (!state.isGuest) {
                        Text(
                            text = "You're signed in. Public events you host, join requests, and Event Group Chats sync live between Web and Android.",
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextMuted,
                        )
                        OutlinedButton(
                            onClick = onSignOut,
                            border = BorderStroke(1.dp, SpotinBorder),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = SpotinTextPrimary),
                        ) {
                            Text("Sign Out", fontWeight = FontWeight.SemiBold)
                        }
                    } else {
                        Text(
                            text = "Sign in with your Spotin account to publish live events and join group chats across Web and Android.",
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextMuted,
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = authMode == "signin",
                                onClick = {
                                    authMode = "signin"
                                    onClearAuthError()
                                },
                                label = { Text("Sign In") },
                                shape = RoundedCornerShape(50),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = authMode == "signin",
                                    borderColor = Color(0x24FFFFFF),
                                    selectedBorderColor = tabAccent.activeBorder,
                                ),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = Color(0x0FFFFFFF),
                                    labelColor = SpotinTextMuted,
                                    selectedContainerColor = tabAccent.activePillBg,
                                    selectedLabelColor = Color.White,
                                ),
                            )
                            FilterChip(
                                selected = authMode == "signup",
                                onClick = {
                                    authMode = "signup"
                                    onClearAuthError()
                                },
                                label = { Text("Create Account") },
                                shape = RoundedCornerShape(50),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = authMode == "signup",
                                    borderColor = Color(0x24FFFFFF),
                                    selectedBorderColor = tabAccent.activeBorder,
                                ),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = Color(0x0FFFFFFF),
                                    labelColor = SpotinTextMuted,
                                    selectedContainerColor = tabAccent.activePillBg,
                                    selectedLabelColor = Color.White,
                                ),
                            )
                        }

                        if (authMode == "signup") {
                            OutlinedTextField(
                                value = authName,
                                onValueChange = { authName = it.take(80) },
                                label = { Text("Display Name") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                            )
                        }

                        OutlinedTextField(
                            value = authEmail,
                            onValueChange = { authEmail = it },
                            label = { Text("Email") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        )

                        OutlinedTextField(
                            value = authPassword,
                            onValueChange = { authPassword = it },
                            label = { Text("Password") },
                            singleLine = true,
                            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                            trailingIcon = {
                                IconButton(onClick = { showPassword = !showPassword }) {
                                    Icon(
                                        imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                        contentDescription = if (showPassword) "Hide password" else "Show password",
                                        tint = SpotinTextMuted,
                                    )
                                }
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        )

                        state.authError?.let { err ->
                            Surface(
                                color = MaterialTheme.colorScheme.error.copy(alpha = 0.14f),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = err,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.error,
                                    modifier = Modifier.padding(10.dp),
                                )
                            }
                        }

                        Button(
                            onClick = {
                                if (authMode == "signup") {
                                    onSignUp(authName, authEmail, authPassword)
                                } else {
                                    onSignIn(authEmail, authPassword)
                                }
                            },
                            enabled = !state.authLoading,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = ElectricCyan,
                                contentColor = Color.White,
                            ),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            if (state.authLoading) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    color = Color.White,
                                    strokeWidth = 2.dp,
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                            } else {
                                Icon(Icons.Rounded.PersonOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                            }
                            Text(
                                text = when {
                                    state.authLoading -> "Please wait..."
                                    authMode == "signup" -> "Create Account"
                                    else -> "Sign In"
                                },
                                fontWeight = FontWeight.SemiBold,
                            )
                        }

                        OutlinedButton(
                            onClick = onContinueAsGuest,
                            border = BorderStroke(1.dp, SpotinBorder),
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

                        TextButton(
                            onClick = { Formatting.openSafeHttpsUrl(context, "https://spotin.spotinmyapps.workers.dev/?auth=signin") },
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                        ) {
                            Text(
                                text = "Open Web Sign In ↗",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricIndigo,
                            )
                        }
                    }
                }
            }
        }

        // My Events Section (Hosted by Me + RSVP'd)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Rounded.CalendarMonth, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(18.dp))
                    Text(
                        text = "My Events",
                        style = MaterialTheme.typography.titleLarge,
                        color = SpotinTextPrimary,
                    )
                }
                TextButton(onClick = onOpenHostEvent) {
                    Text("+ Host Event", color = ElectricIndigo, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = myEventsTab == "hosted",
                    onClick = { myEventsTab = "hosted" },
                    label = { Text("Hosted by Me (${hostedEvents.size})") },
                    shape = RoundedCornerShape(50),
                    border = FilterChipDefaults.filterChipBorder(
                        enabled = true,
                        selected = myEventsTab == "hosted",
                        borderColor = Color(0x24FFFFFF),
                        selectedBorderColor = tabAccent.activeBorder,
                    ),
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = Color(0x0FFFFFFF),
                        labelColor = SpotinTextMuted,
                        selectedContainerColor = tabAccent.activePillBg,
                        selectedLabelColor = Color.White,
                    ),
                )
                FilterChip(
                    selected = myEventsTab == "rsvped",
                    onClick = { myEventsTab = "rsvped" },
                    label = { Text("RSVP'd (${rsvpedNearby.size + rsvpedSports.size})") },
                    shape = RoundedCornerShape(50),
                    border = FilterChipDefaults.filterChipBorder(
                        enabled = true,
                        selected = myEventsTab == "rsvped",
                        borderColor = Color(0x24FFFFFF),
                        selectedBorderColor = tabAccent.activeBorder,
                    ),
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = Color(0x0FFFFFFF),
                        labelColor = SpotinTextMuted,
                        selectedContainerColor = tabAccent.activePillBg,
                        selectedLabelColor = Color.White,
                    ),
                )
            }
        }

        if (myEventsTab == "hosted") {
            if (pendingRequests.isNotEmpty()) {
                item(key = "pending_requests_card") {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .border(1.dp, Color(0xFFFBBF24).copy(alpha = 0.4f), RoundedCornerShape(18.dp)),
                        color = Color(0xFFFBBF24).copy(alpha = 0.08f),
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                text = "Pending Join Requests (${pendingRequests.size})",
                                style = MaterialTheme.typography.titleSmall,
                                color = Color(0xFFFBBF24),
                                fontWeight = FontWeight.SemiBold,
                            )
                            pendingRequests.forEach { (ev, mem) ->
                                Surface(
                                    color = SpotinGlassCardFill,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(mem.displayName, style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                                            Text(ev.title, style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                                        }
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            TextButton(onClick = { onUpdateMemberStatus(ev.id, mem.id, "approved") }) {
                                                Text("Approve", color = SpotinSuccess, fontWeight = FontWeight.SemiBold)
                                            }
                                            TextButton(onClick = { onUpdateMemberStatus(ev.id, mem.id, "declined") }) {
                                                Text("Decline", color = MaterialTheme.colorScheme.error)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            if (hostedEvents.isEmpty()) {
                item {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp)),
                        color = SpotinGlassCardFill,
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = "No hosted events yet.",
                                style = MaterialTheme.typography.titleMedium,
                                color = SpotinTextPrimary,
                            )
                            Text(
                                text = if (state.isGuest) {
                                    "Sign in to sync public events across Web & Android, or host a private invite-only gathering locally."
                                } else {
                                    "Tap Host Event above to publish a public event live or create a private invite."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }
                }
            } else {
                items(hostedEvents, key = { "hosted_${it.id}" }) { event ->
                    val isPrivate = event.visibility == "private"
                    val isEditing = editingEventId == event.id
                    val isConfirmingDelete = confirmDeleteId == event.id

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp)),
                        color = SpotinGlassCardFill,
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                                ) {
                                    Icon(
                                        imageVector = if (isPrivate) Icons.Rounded.Lock else Icons.Rounded.Public,
                                        contentDescription = null,
                                        tint = if (isPrivate) Color(0xFFFBBF24) else SpotinSuccess,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Text(
                                        text = if (isPrivate) "Private" else "Public · Live",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isPrivate) Color(0xFFFBBF24) else SpotinSuccess,
                                    )
                                    Text(
                                        text = if (event.joinMode == "approval") "· Approval" else "· Direct Join",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (event.joinMode == "approval") Color(0xFFFBBF24) else ElectricIndigo,
                                    )
                                }
                                Text(event.category, style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                            }

                            if (isEditing) {
                                OutlinedTextField(
                                    value = editTitle,
                                    onValueChange = { editTitle = it },
                                    label = { Text("Title") },
                                    modifier = Modifier.fillMaxWidth(),
                                    singleLine = true,
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(
                                        value = editCity,
                                        onValueChange = { editCity = it },
                                        label = { Text("City") },
                                        modifier = Modifier.weight(1f),
                                        singleLine = true,
                                    )
                                    OutlinedTextField(
                                        value = editVenue,
                                        onValueChange = { editVenue = it },
                                        label = { Text("Venue") },
                                        modifier = Modifier.weight(1f),
                                        singleLine = true,
                                    )
                                }
                                OutlinedTextField(
                                    value = editDate,
                                    onValueChange = { editDate = it },
                                    label = { Text("Date / Time") },
                                    modifier = Modifier.fillMaxWidth(),
                                    singleLine = true,
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FilterChip(
                                        selected = editJoinMode == "direct",
                                        onClick = { editJoinMode = "direct" },
                                        label = { Text("Direct Join") },
                                        shape = RoundedCornerShape(50),
                                        border = FilterChipDefaults.filterChipBorder(
                                            enabled = true,
                                            selected = editJoinMode == "direct",
                                            borderColor = Color(0x24FFFFFF),
                                            selectedBorderColor = tabAccent.activeBorder,
                                        ),
                                        colors = FilterChipDefaults.filterChipColors(
                                            containerColor = Color(0x0FFFFFFF),
                                            labelColor = SpotinTextMuted,
                                            selectedContainerColor = tabAccent.activePillBg,
                                            selectedLabelColor = Color.White,
                                        ),
                                    )
                                    FilterChip(
                                        selected = editJoinMode == "approval",
                                        onClick = { editJoinMode = "approval" },
                                        label = { Text("Approval") },
                                        shape = RoundedCornerShape(50),
                                        border = FilterChipDefaults.filterChipBorder(
                                            enabled = true,
                                            selected = editJoinMode == "approval",
                                            borderColor = Color(0x24FFFFFF),
                                            selectedBorderColor = tabAccent.activeBorder,
                                        ),
                                        colors = FilterChipDefaults.filterChipColors(
                                            containerColor = Color(0x0FFFFFFF),
                                            labelColor = SpotinTextMuted,
                                            selectedContainerColor = tabAccent.activePillBg,
                                            selectedLabelColor = Color.White,
                                        ),
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        onClick = {
                                            if (editTitle.trim().length >= 3 && editCity.isNotBlank() && editVenue.isNotBlank()) {
                                                onUpdateEvent(event.id, editTitle, editCity, editVenue, editDate, editJoinMode)
                                                editingEventId = null
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                        shape = RoundedCornerShape(10.dp),
                                    ) {
                                        Text("Save")
                                    }
                                    TextButton(onClick = { editingEventId = null }) {
                                        Text("Cancel", color = SpotinTextMuted)
                                    }
                                }
                            } else {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onOpenDetail(DetailContent.NearbyDetail(event)) },
                                    verticalArrangement = Arrangement.spacedBy(2.dp),
                                ) {
                                    Text(event.title, style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                                    Text("${event.venueOrBrand}, ${event.city} · ${event.dateLabel}", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                                }

                                if (isPrivate && !event.inviteCode.isNullOrBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = ObsidianSurfaceElevated,
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Text(
                                            text = "Invite Code: ${event.inviteCode}",
                                            style = MaterialTheme.typography.labelLarge,
                                            color = ElectricIndigo,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        )
                                    }
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    OutlinedButton(
                                        onClick = {
                                            editingEventId = event.id
                                            editTitle = event.title
                                            editCity = event.city
                                            editVenue = event.venueOrBrand
                                            editDate = event.dateLabel
                                            editJoinMode = event.joinMode
                                            confirmDeleteId = null
                                        },
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        border = BorderStroke(1.dp, SpotinBorder),
                                        shape = RoundedCornerShape(10.dp),
                                    ) {
                                        Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(14.dp), tint = SpotinTextPrimary)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Edit", style = MaterialTheme.typography.labelSmall, color = SpotinTextPrimary)
                                    }

                                    OutlinedButton(
                                        onClick = {
                                            if (isPrivate && !event.inviteCode.isNullOrBlank()) {
                                                Formatting.shareInviteLink(
                                                    context = context,
                                                    inviteCode = event.inviteCode,
                                                    title = event.title,
                                                    subtitle = "${event.venueOrBrand}, ${event.city}",
                                                )
                                            } else {
                                                Formatting.shareSpotinItem(
                                                    context = context,
                                                    id = event.id,
                                                    title = event.title,
                                                    subtitle = "${event.venueOrBrand}, ${event.city}",
                                                )
                                            }
                                        },
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        border = BorderStroke(1.dp, SpotinBorder),
                                        shape = RoundedCornerShape(10.dp),
                                    ) {
                                        Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(14.dp), tint = ElectricIndigo)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(if (isPrivate) "Invite" else "Share", style = MaterialTheme.typography.labelSmall, color = ElectricIndigo)
                                    }

                                    Spacer(modifier = Modifier.weight(1f))

                                    if (isConfirmingDelete) {
                                        TextButton(
                                            onClick = {
                                                onDeleteEvent(event.id)
                                                confirmDeleteId = null
                                            },
                                        ) {
                                            Text("Confirm", color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.labelSmall)
                                        }
                                        TextButton(onClick = { confirmDeleteId = null }) {
                                            Text("Keep", color = SpotinTextMuted, style = MaterialTheme.typography.labelSmall)
                                        }
                                    } else {
                                        TextButton(onClick = { confirmDeleteId = event.id }) {
                                            Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete", tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            if (rsvpedNearby.isEmpty() && rsvpedSports.isEmpty()) {
                item {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp)),
                        color = SpotinGlassCardFill,
                    ) {
                        Text(
                            text = "No RSVP'd events yet. Tap Going or Interested on any event or local sports match to save it here.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = SpotinTextMuted,
                            modifier = Modifier.padding(16.dp),
                        )
                    }
                }
            } else {
                items(rsvpedNearby, key = { "rsvp_evt_${it.id}" }) { event ->
                    RsvpEventCard(
                        item = event,
                        onOpen = { onOpenDetail(DetailContent.NearbyDetail(event)) },
                        onShare = {
                            Formatting.shareSpotinItem(
                                context = context,
                                id = event.id,
                                title = event.title,
                                subtitle = "${event.venueOrBrand}, ${event.city}",
                            )
                        },
                        onRemove = { onToggleRsvp(event.id) },
                    )
                }
                items(rsvpedSports, key = { "rsvp_spt_${it.id}" }) { match ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .border(1.dp, tabAccent.borderTint, RoundedCornerShape(16.dp))
                            .clickable {
                                onOpenDetail(
                                    DetailContent.SportDetail(
                                        id = match.id,
                                        badge = match.sportType,
                                        title = match.title,
                                        subtitle = match.dateLabel,
                                        venue = "${match.venue}, ${match.city}",
                                        sourceName = match.organizerName,
                                        sourceUrl = match.sourceUrl ?: "https://spotin.spotinmyapps.workers.dev/sports",
                                        isLive = false,
                                    )
                                )
                            },
                        color = SpotinGlassCardFill,
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Going · ${match.sportType}", style = MaterialTheme.typography.labelSmall, color = SpotinSuccess)
                                Text(match.title, style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                                Text("${match.venue}, ${match.city} · ${match.dateLabel}", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
                            }
                            TextButton(onClick = { onToggleRsvp(match.id) }) {
                                Text("Remove", color = SpotinTextMuted, style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
        }

        // Watchlist Section
        item {
            Spacer(modifier = Modifier.height(2.dp))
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
                        .border(1.dp, tabAccent.borderTint, RoundedCornerShape(18.dp)),
                    color = SpotinGlassCardFill,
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
                        .border(1.dp, tabAccent.borderTint, RoundedCornerShape(16.dp))
                        .clickable { onOpenDetail(DetailContent.TitleDetail(item)) },
                    color = SpotinGlassCardFill,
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
                    .border(1.dp, tabAccent.borderTint, RoundedCornerShape(20.dp)),
                color = SpotinGlassCardFill,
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
                            "FAQs & Help" to onOpenFaq,
                            "Submit Review & Feedback" to onOpenFeedback,
                            "Terms & Conditions" to { onOpenLegal("terms") },
                            "Privacy Policy" to { onOpenLegal("privacy") },
                            "Sources & Acknowledgements" to { onOpenLegal("sources") },
                        ).forEach { (label, action) ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable { action() }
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

@Composable
private fun RsvpEventCard(
    item: NearbyItem,
    onOpen: () -> Unit,
    onShare: () -> Unit,
    onRemove: () -> Unit,
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .border(1.dp, LocalSpotinTabAccent.current.borderTint, RoundedCornerShape(16.dp))
            .clickable { onOpen() },
        color = SpotinGlassCardFill,
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("Going · ${item.category}", style = MaterialTheme.typography.labelSmall, color = SpotinSuccess)
                Text(item.title, style = MaterialTheme.typography.titleMedium, color = SpotinTextPrimary)
                Text("${item.venueOrBrand}, ${item.city} · ${item.dateLabel}", style = MaterialTheme.typography.bodySmall, color = SpotinTextMuted)
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onShare) {
                    Icon(Icons.Rounded.Share, contentDescription = "Share", tint = ElectricIndigo, modifier = Modifier.size(16.dp))
                }
                TextButton(onClick = onRemove) {
                    Text("Remove", color = SpotinTextMuted, style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}
