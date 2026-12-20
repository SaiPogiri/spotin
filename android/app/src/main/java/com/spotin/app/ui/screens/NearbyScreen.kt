package com.spotin.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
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
import androidx.core.content.ContextCompat
import com.spotin.app.data.Formatting
import com.spotin.app.model.DetailContent
import com.spotin.app.model.SpotinUiState
import com.spotin.app.ui.components.VerificationBadgeChip
import com.spotin.app.ui.theme.AccentLiveCoral
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ElectricIndigo
import com.spotin.app.ui.theme.ObsidianBg
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary

import com.spotin.app.model.NearbyItem

private val Cities = listOf(
    "All",
    "Hyderabad",
    "Bengaluru",
    "Mumbai",
    "Delhi NCR",
    "Chennai",
    "Pune",
    "Visakhapatnam",
    "Vijayawada",
    "Kolkata",
    "Kochi",
    "Ahmedabad",
    "Jaipur",
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NearbyScreen(
    state: SpotinUiState,
    onOpenDetail: (DetailContent) -> Unit,
    onOpenHostEvent: () -> Unit = {},
    onOpenLocationPicker: () -> Unit = {},
    onRefresh: () -> Unit = {},
    onLookupInviteCode: (String) -> NearbyItem? = { null },
) {
    val context = LocalContext.current
    var selectedCity by remember { mutableStateOf("All") }
    var radiusKm by remember { mutableFloatStateOf(25f) }
    var showInviteDialog by remember { mutableStateOf(false) }
    var inviteInput by remember { mutableStateOf("") }
    var inviteError by remember { mutableStateOf<String?>(null) }
    var showLocationRationale by remember { mutableStateOf(false) }
    var locationNotice by remember { mutableStateOf<String?>(null) }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions(),
    ) { permissions ->
        val granted = permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            permissions[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        locationNotice = if (granted) {
            "Location enabled for this session. Showing listings within ${radiusKm.toInt()} km."
        } else {
            "Location permission declined. Choose your city manually below."
        }
    }

    fun requestUserLocation() {
        val hasFine = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        if (hasFine || hasCoarse) {
            locationNotice = "Location active for this session. Adjust radius or pick any city below."
        } else {
            showLocationRationale = true
        }
    }

    androidx.compose.runtime.LaunchedEffect(state.activeLocation?.city) {
        val activeCity = state.activeLocation?.city?.trim().orEmpty()
        selectedCity = if (activeCity.isNotEmpty()) activeCity else "All"
    }

    val filtered = remember(state.nearbyItems, selectedCity, radiusKm, state.activeLocation?.isDetected) {
        val useRadiusFilter = state.activeLocation?.isDetected == true
        state.nearbyItems.filter { item ->
            val cityMatch = selectedCity == "All" ||
                item.city.contains(selectedCity, ignoreCase = true) ||
                item.venueOrBrand.contains(selectedCity, ignoreCase = true) ||
                (item.city.equals("Online", ignoreCase = true) && selectedCity == "All")
            val distMatch = !useRadiusFilter || item.distanceKm <= radiusKm
            cityMatch && distMatch
        }
    }

    PullToRefreshBox(
        isRefreshing = state.isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
    ) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (state.loadError != null) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = ObsidianSurfaceElevated,
                    border = androidx.compose.foundation.BorderStroke(1.dp, AccentLiveCoral.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 6.dp)
                        .clickable { onRefresh() },
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = state.loadError,
                            style = MaterialTheme.typography.bodySmall,
                            color = SpotinTextPrimary,
                            modifier = Modifier.weight(1f),
                        )
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "Retry",
                            tint = ElectricCyan,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
            }
        }
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text("Local Discovery", style = MaterialTheme.typography.labelSmall, color = ElectricCyan)
                Text("Explore Nearby", style = MaterialTheme.typography.displaySmall, color = SpotinTextPrimary)
                Text(
                    "Choose a city to browse local events, dining offers, and neighborhood perks.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Button(
                        onClick = onOpenHostEvent,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Host Event", fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = {
                            inviteError = null
                            showInviteDialog = true
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, tint = ElectricIndigo, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Invite Code", color = SpotinTextPrimary)
                    }
                }
                OutlinedButton(
                    onClick = onOpenLocationPicker,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Icons.Rounded.MyLocation, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = state.activeLocation?.let {
                            if (it.isDetected) "Detected: ${it.label}" else "Location: ${it.label}"
                        } ?: "Use My Location / Pick Any Town (India)",
                        color = SpotinTextPrimary,
                        fontWeight = FontWeight.Medium,
                    )
                }
                locationNotice?.let { note ->
                    Text(
                        text = note,
                        style = MaterialTheme.typography.bodySmall,
                        color = ElectricCyan,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }
        }

        item {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(Cities) { city ->
                    val active = selectedCity == city
                    FilterChip(
                        selected = active,
                        onClick = { selectedCity = city },
                        label = { Text(city) },
                        shape = RoundedCornerShape(50),
                        colors = FilterChipDefaults.filterChipColors(
                            containerColor = ObsidianSurface,
                            labelColor = SpotinTextMuted,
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
        }

        item {
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                color = ObsidianSurface,
            ) {
                Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Search Radius", style = MaterialTheme.typography.labelLarge, color = SpotinTextPrimary)
                        Text(
                            text = "${radiusKm.toInt()} km",
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                        )
                    }
                    Slider(
                        value = radiusKm,
                        onValueChange = { radiusKm = it },
                        valueRange = 2f..50f,
                        colors = SliderDefaults.colors(
                            thumbColor = ElectricCyan,
                            activeTrackColor = ElectricCyan,
                            inactiveTrackColor = SpotinBorder,
                        ),
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .padding(horizontal = 16.dp)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.dp, SpotinBorder, RoundedCornerShape(18.dp)),
                    color = ObsidianSurface,
                ) {
                    Text(
                        text = "No listings within ${radiusKm.toInt()} km for $selectedCity. Try expanding your radius.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SpotinTextMuted,
                        modifier = Modifier.padding(20.dp),
                    )
                }
            }
        }

        items(filtered, key = { it.id }) { item ->
            Surface(
                modifier = Modifier
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .border(1.dp, SpotinBorder, RoundedCornerShape(20.dp))
                    .clickable { onOpenDetail(DetailContent.NearbyDetail(item)) },
                color = ObsidianSurface,
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        VerificationBadgeChip(item.verificationStatus)
                        Text(
                            text = "${String.format("%.1f", item.distanceKm)} km away",
                            style = MaterialTheme.typography.labelSmall,
                            color = SpotinTextMuted,
                        )
                    }

                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.titleLarge,
                        color = SpotinTextPrimary,
                    )
                    Text(
                        text = item.subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.LocationOn,
                                contentDescription = null,
                                tint = ElectricIndigo,
                                modifier = Modifier.size(15.dp),
                            )
                            Text(
                                text = "${item.city} · ${item.dateLabel}",
                                style = MaterialTheme.typography.labelSmall,
                                color = SpotinTextMuted,
                            )
                        }

                        Text(
                            text = if (item.isOffer) {
                                Formatting.formatLocalCurrency(item.minBill, item.city)
                            } else if ((item.minBill ?: 0.0) <= 0.0) {
                                "Free"
                            } else {
                                Formatting.formatLocalCurrency(item.minBill, item.city)
                            },
                            style = MaterialTheme.typography.labelLarge,
                            color = ElectricCyan,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
    }
    }

    if (showInviteDialog) {
        AlertDialog(
            onDismissRequest = { showInviteDialog = false },
            containerColor = ObsidianSurface,
            title = { Text("Enter Invite Code", color = SpotinTextPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "Paste the code shared by your apartment, friend group, or organizer.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                    OutlinedTextField(
                        value = inviteInput,
                        onValueChange = { inviteInput = it.uppercase() },
                        placeholder = { Text("ABCD-2345") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    inviteError?.let { err ->
                        Text(err, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val found = onLookupInviteCode(inviteInput)
                        if (found != null) {
                            showInviteDialog = false
                            inviteInput = ""
                            inviteError = null
                            onOpenDetail(DetailContent.NearbyDetail(found))
                        } else {
                            inviteError = "No private invite matches that code on this device."
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                ) {
                    Text("Open Invite")
                }
            },
            dismissButton = {
                TextButton(onClick = { showInviteDialog = false }) {
                    Text("Cancel", color = SpotinTextMuted)
                }
            },
        )
    }

    if (showLocationRationale) {
        AlertDialog(
            onDismissRequest = { showLocationRationale = false },
            containerColor = ObsidianSurface,
            title = { Text("Find Events Near You", color = SpotinTextPrimary) },
            text = {
                Text(
                    "Allow location to find events, movies, and meetups near you. Background tracking stays off, and you can always pick a city manually.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showLocationRationale = false
                        locationPermissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_COARSE_LOCATION,
                                Manifest.permission.ACCESS_FINE_LOCATION,
                            ),
                        )
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                ) {
                    Text("Allow Location")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        showLocationRationale = false
                        locationNotice = "Manual city selection active. Choose a city below."
                    },
                ) {
                    Text("Not Now", color = SpotinTextMuted)
                }
            },
        )
    }
}
