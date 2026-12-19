package com.spotin.app.ui.components

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.spotin.app.data.ActiveLocation
import com.spotin.app.data.IndiaLocations
import com.spotin.app.ui.theme.AccentViolet
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinChipInactiveBg
import com.spotin.app.ui.theme.SpotinChipInactiveText
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinViolet
import kotlinx.coroutines.launch

@SuppressLint("MissingPermission")
private fun readBestLastKnownLocation(context: Context): Pair<Double, Double>? {
    return try {
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER,
        )
        var best: android.location.Location? = null
        for (provider in providers) {
            if (!runCatching { manager.isProviderEnabled(provider) }.getOrDefault(false)) continue
            val candidate = runCatching { manager.getLastKnownLocation(provider) }.getOrNull() ?: continue
            if (best == null || candidate.time > best.time) {
                best = candidate
            }
        }
        best?.let { it.latitude to it.longitude }
    } catch (_: Exception) {
        null
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LocationPickerSheet(
    activeLocation: ActiveLocation?,
    onSelectLocation: (ActiveLocation) -> Unit,
    onClearLocation: () -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var searchQuery by remember { mutableStateOf("") }
    var customPlace by remember { mutableStateOf("") }
    var customState by remember { mutableStateOf("") }
    var isLocating by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }

    fun detectLocationNow() {
        isLocating = true
        feedback = null
        scope.launch {
            val coords = readBestLastKnownLocation(context)
            if (coords == null) {
                isLocating = false
                feedback = "Could not read a GPS fix right now. Select a town below or enter your village manually."
                return@launch
            }
            val detected = IndiaLocations.reverseGeocodeLocation(coords.first, coords.second)
            isLocating = false
            onSelectLocation(detected)
            feedback = "Detected: ${detected.label}"
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions(),
    ) { result ->
        val granted = result[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            result[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            detectLocationNow()
        } else {
            feedback = "Location permission declined. Pick any city below or type your town manually."
        }
    }

    val filteredGroups = remember(searchQuery) {
        val norm = searchQuery.trim().lowercase()
        if (norm.isEmpty()) {
            IndiaLocations.groups
        } else {
            IndiaLocations.groups
                .map { g -> g.copy(cities = g.cities.filter { it.lowercase().contains(norm) }) }
                .filter { it.cities.isNotEmpty() }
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
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(Icons.Rounded.LocationOn, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(15.dp))
                        Text("India", style = MaterialTheme.typography.labelSmall, color = AccentViolet)
                    }
                    Text("Choose Your Location", style = MaterialTheme.typography.headlineSmall, color = SpotinTextPrimary)
                    Text(
                        "Detect your area on request, pick from India presets, or enter any town or village.",
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextMuted,
                    )
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Rounded.Close, contentDescription = "Close", tint = SpotinTextMuted)
                }
            }

            Button(
                onClick = {
                    val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    if (hasFine || hasCoarse) {
                        detectLocationNow()
                    } else {
                        permissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_COARSE_LOCATION,
                                Manifest.permission.ACCESS_FINE_LOCATION,
                            )
                        )
                    }
                },
                enabled = !isLocating,
                colors = ButtonDefaults.buttonColors(
                    containerColor = SpotinViolet,
                    contentColor = Color.White,
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(Icons.Rounded.MyLocation, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (isLocating) "Detecting your location..." else "Use My Location",
                    fontWeight = FontWeight.SemiBold,
                )
            }

            feedback?.let { msg ->
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = ObsidianSurfaceElevated,
                    border = BorderStroke(1.dp, SpotinBorder),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = msg,
                        style = MaterialTheme.typography.bodySmall,
                        color = SpotinTextPrimary,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            // Highlighted Current / Detected Location Row
            if (activeLocation != null) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = SpotinViolet.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, SpotinViolet.copy(alpha = 0.55f)),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Icon(Icons.Rounded.MyLocation, contentDescription = null, tint = AccentViolet, modifier = Modifier.size(20.dp))
                            Column {
                                Text(
                                    text = if (activeLocation.isDetected) "Current Location (Detected)" else "Selected Location",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = AccentViolet,
                                )
                                Text(
                                    text = activeLocation.label,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = SpotinTextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }
                        OutlinedButton(
                            onClick = {
                                onClearLocation()
                                feedback = null
                            },
                            border = BorderStroke(1.dp, SpotinBorder),
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Text("Reset", color = SpotinTextPrimary, style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            }

            // Enter any city, town, or village
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = ObsidianSurfaceElevated,
                border = BorderStroke(1.dp, SpotinBorder),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "Enter any city, town, or village",
                        style = MaterialTheme.typography.labelLarge,
                        color = SpotinTextPrimary,
                    )
                    OutlinedTextField(
                        value = customPlace,
                        onValueChange = { customPlace = it },
                        placeholder = { Text("e.g. Madhurawada, Palasa, Ooty...", color = SpotinTextMuted) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = SpotinViolet,
                            unfocusedBorderColor = SpotinBorder,
                            focusedTextColor = SpotinTextPrimary,
                            unfocusedTextColor = SpotinTextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = customState,
                        onValueChange = { customState = it },
                        placeholder = { Text("State (optional, e.g. Andhra Pradesh)", color = SpotinTextMuted) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = SpotinViolet,
                            unfocusedBorderColor = SpotinBorder,
                            focusedTextColor = SpotinTextPrimary,
                            unfocusedTextColor = SpotinTextPrimary,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedButton(
                        onClick = {
                            val clean = customPlace.trim()
                            if (clean.isEmpty()) {
                                feedback = "Enter a city, town, or village name first."
                                return@OutlinedButton
                            }
                            val st = customState.trim().takeIf { it.isNotEmpty() }
                            val label = if (st != null) "$clean, $st" else clean
                            onSelectLocation(ActiveLocation(label = label, city = clean, state = st, isDetected = false))
                            onDismiss()
                        },
                        border = BorderStroke(1.dp, AccentViolet.copy(alpha = 0.55f)),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Use this location", color = SpotinTextPrimary, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            // Search grouped India cities
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search cities & towns across India...", color = SpotinTextMuted) },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = AccentViolet) },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = SpotinViolet,
                    unfocusedBorderColor = SpotinBorder,
                    focusedTextColor = SpotinTextPrimary,
                    unfocusedTextColor = SpotinTextPrimary,
                ),
                modifier = Modifier.fillMaxWidth(),
            )

            filteredGroups.forEach { group ->
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = group.label.uppercase(),
                        style = MaterialTheme.typography.labelSmall,
                        color = SpotinTextMuted,
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        group.cities.forEach { city ->
                            val selected = activeLocation?.city.equals(city, ignoreCase = true)
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    onSelectLocation(ActiveLocation(label = city, city = city, isDetected = false))
                                    onDismiss()
                                },
                                leadingIcon = if (selected) {
                                    { Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(14.dp), tint = Color.White) }
                                } else null,
                                label = { Text(city) },
                                shape = RoundedCornerShape(50),
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = SpotinChipInactiveBg,
                                    labelColor = SpotinChipInactiveText,
                                    selectedContainerColor = SpotinViolet,
                                    selectedLabelColor = Color.White,
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = selected,
                                    borderColor = SpotinBorder,
                                    selectedBorderColor = SpotinViolet,
                                ),
                            )
                        }
                    }
                }
            }

            if (filteredGroups.isEmpty()) {
                Text(
                    text = "No preset matched \"$searchQuery\". Use the box above to enter any village or town.",
                    style = MaterialTheme.typography.bodySmall,
                    color = SpotinTextMuted,
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
        }
    }
}
