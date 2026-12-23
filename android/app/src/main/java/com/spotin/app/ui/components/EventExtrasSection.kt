package com.spotin.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudQueue
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.WbSunny
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.spotin.app.data.EventWeatherBadge
import com.spotin.app.data.SplitMember
import com.spotin.app.data.UpiSplitHelper
import com.spotin.app.data.UpiSplitState
import com.spotin.app.data.WeatherHelper
import com.spotin.app.model.NearbyItem
import com.spotin.app.ui.theme.ElectricCyan
import com.spotin.app.ui.theme.ObsidianSurface
import com.spotin.app.ui.theme.ObsidianSurfaceElevated
import com.spotin.app.ui.theme.SpotinBorder
import com.spotin.app.ui.theme.SpotinSuccess
import com.spotin.app.ui.theme.SpotinTextMuted
import com.spotin.app.ui.theme.SpotinTextPrimary
import com.spotin.app.ui.theme.SpotinWarning

@Composable
fun EventExtrasSection(item: NearbyItem) {
    val context = LocalContext.current
    var weather by remember(item.id, item.city) { mutableStateOf<EventWeatherBadge?>(null) }
    var showRainBackup by remember(item.id) { mutableStateOf(false) }
    var backupVenue by remember(item.id) { mutableStateOf("") }

    LaunchedEffect(item.id, item.city, item.category) {
        if (WeatherHelper.isOutdoorCategory(item.category)) {
            weather = WeatherHelper.fetchForecast(item.city)
        }
    }

    var splitOpen by remember(item.id) { mutableStateOf(false) }
    var splitState by remember(item.id) {
        mutableStateOf(UpiSplitHelper.load(context, item.id, item.minBill))
    }
    var totalDraft by remember(item.id) {
        mutableStateOf(if (splitState.totalAmount > 0.0) splitState.totalAmount.toInt().toString() else "")
    }
    var headcountDraft by remember(item.id) {
        mutableStateOf(splitState.headcount.coerceAtLeast(1).toString())
    }
    var newMemberDraft by remember(item.id) { mutableStateOf("") }
    var feedback by remember(item.id) { mutableStateOf<String?>(null) }

    fun updateSplit(next: UpiSplitState) {
        splitState = next
        UpiSplitHelper.save(context, item.id, next)
    }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Weather & Rain-Backup Card
        weather?.let { w ->
            val warnTint = if (w.rainBackupRecommended) SpotinWarning else SpotinSuccess
            Surface(
                color = if (w.rainBackupRecommended) SpotinWarning.copy(alpha = 0.12f) else ObsidianSurfaceElevated,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, if (w.rainBackupRecommended) SpotinWarning.copy(alpha = 0.4f) else SpotinBorder),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(
                                imageVector = if (w.rainBackupRecommended) Icons.Rounded.CloudQueue else Icons.Rounded.WbSunny,
                                contentDescription = null,
                                tint = warnTint,
                                modifier = Modifier.size(18.dp),
                            )
                            Column {
                                Text(
                                    text = "${w.label} · ${w.tempMaxC}°C · ${w.rainProb}% rain",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = SpotinTextPrimary,
                                )
                                Text(
                                    text = "Outdoor forecast for ${item.city} (${w.date})",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = SpotinTextMuted,
                                )
                            }
                        }
                        if (w.rainBackupRecommended) {
                            OutlinedButton(
                                onClick = { showRainBackup = !showRainBackup },
                                shape = RoundedCornerShape(50),
                                border = BorderStroke(1.dp, SpotinWarning.copy(alpha = 0.55f)),
                            ) {
                                Text("Rain Backup", style = MaterialTheme.typography.labelSmall, color = SpotinWarning)
                            }
                        }
                    }

                    AnimatedVisibility(visible = showRainBackup) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = backupVenue,
                                onValueChange = { backupVenue = it },
                                placeholder = { Text("Backup indoor venue (e.g. Covered Turf / Cafe)") },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        val msg = WeatherHelper.buildRainBackupAlert(
                                            title = item.title,
                                            originalVenue = "${item.venueOrBrand}, ${item.city}",
                                            backupVenue = backupVenue,
                                            rainProb = w.rainProb,
                                        )
                                        UpiSplitHelper.shareToWhatsAppOrChooser(context, msg, "Rain Backup: ${item.title}")
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = SpotinSuccess, contentColor = Color.White),
                                    shape = RoundedCornerShape(50),
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("WhatsApp Alert", style = MaterialTheme.typography.labelSmall)
                                }
                                OutlinedButton(
                                    onClick = {
                                        val msg = WeatherHelper.buildRainBackupAlert(
                                            title = item.title,
                                            originalVenue = "${item.venueOrBrand}, ${item.city}",
                                            backupVenue = backupVenue,
                                            rainProb = w.rainProb,
                                        )
                                        UpiSplitHelper.copyText(context, "Rain backup", msg)
                                        feedback = "Rain backup alert copied."
                                    },
                                    shape = RoundedCornerShape(50),
                                ) {
                                    Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp), tint = SpotinTextPrimary)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Copy", style = MaterialTheme.typography.labelSmall, color = SpotinTextPrimary)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Zero-Fee UPI Split & Paid/Pending Checklist
        val paidCount = splitState.members.count { it.paid }
        val shareAmount = UpiSplitHelper.equalShare(splitState.totalAmount, splitState.headcount)
        Surface(
            color = ObsidianSurfaceElevated,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, SpotinBorder),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { splitOpen = !splitOpen },
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Icon(Icons.Rounded.CurrencyRupee, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(18.dp))
                        Column {
                            Text(
                                text = if (splitState.members.isNotEmpty()) {
                                    "UPI Split & Checklist · $paidCount/${splitState.members.size} paid"
                                } else {
                                    "UPI Split & Paid Checklist"
                                },
                                style = MaterialTheme.typography.labelLarge,
                                color = SpotinTextPrimary,
                            )
                            Text(
                                text = "Zero-fee turf, dinner, or group split · saved locally",
                                style = MaterialTheme.typography.labelSmall,
                                color = SpotinTextMuted,
                            )
                        }
                    }
                    Icon(
                        imageVector = if (splitOpen) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = null,
                        tint = SpotinTextMuted,
                    )
                }

                AnimatedVisibility(visible = splitOpen) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = splitState.upiId,
                            onValueChange = { updateSplit(splitState.copy(upiId = it)) },
                            label = { Text("Host UPI ID") },
                            placeholder = { Text("name@okaxis / 98xxxx@ybl") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        OutlinedTextField(
                            value = splitState.payeeName,
                            onValueChange = { updateSplit(splitState.copy(payeeName = it)) },
                            label = { Text("Payee Name") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            OutlinedTextField(
                                value = totalDraft,
                                onValueChange = { raw ->
                                    totalDraft = raw
                                    val t = raw.toDoubleOrNull() ?: 0.0
                                    val perHead = UpiSplitHelper.equalShare(t, splitState.headcount)
                                    updateSplit(
                                        splitState.copy(
                                            totalAmount = t,
                                            members = splitState.members.map { it.copy(amount = perHead) },
                                        )
                                    )
                                },
                                label = { Text("Total (₹)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                            OutlinedTextField(
                                value = headcountDraft,
                                onValueChange = { raw ->
                                    headcountDraft = raw
                                    val c = raw.toIntOrNull()?.coerceAtLeast(1) ?: 1
                                    val perHead = UpiSplitHelper.equalShare(splitState.totalAmount, c)
                                    updateSplit(
                                        splitState.copy(
                                            headcount = c,
                                            members = splitState.members.map { it.copy(amount = perHead) },
                                        )
                                    )
                                },
                                label = { Text("People") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                        }

                        if (splitState.totalAmount > 0.0) {
                            Surface(
                                color = ElectricCyan.copy(alpha = 0.12f),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = "Per person: ₹${shareAmount.toInt()}",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SpotinTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    val upiUri = UpiSplitHelper.buildUpiUri(
                                        upiId = splitState.upiId,
                                        payeeName = splitState.payeeName,
                                        amount = shareAmount,
                                        note = "${item.title} split",
                                    )
                                    if (upiUri != null) {
                                        Button(
                                            onClick = {
                                                val ok = UpiSplitHelper.openUpiApp(context, upiUri)
                                                if (!ok) {
                                                    UpiSplitHelper.copyText(context, "UPI ID", splitState.upiId.trim())
                                                    feedback = "No UPI app found — UPI ID copied."
                                                }
                                            },
                                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color.White),
                                            shape = RoundedCornerShape(50),
                                        ) {
                                            Text("Pay ₹${shareAmount.toInt()}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            OutlinedTextField(
                                value = newMemberDraft,
                                onValueChange = { newMemberDraft = it },
                                placeholder = { Text("Add friend name...") },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                            IconButton(
                                onClick = {
                                    val name = newMemberDraft.trim()
                                    if (name.isNotEmpty()) {
                                        val nextList = splitState.members + SplitMember(
                                            id = "m_${System.currentTimeMillis()}",
                                            name = name.take(40),
                                            amount = shareAmount,
                                            paid = false,
                                        )
                                        val nextCount = maxOf(splitState.headcount, nextList.size)
                                        headcountDraft = nextCount.toString()
                                        newMemberDraft = ""
                                        updateSplit(splitState.copy(members = nextList, headcount = nextCount))
                                    }
                                },
                            ) {
                                Icon(Icons.Rounded.Add, contentDescription = "Add member", tint = ElectricCyan)
                            }
                        }

                        splitState.members.forEach { member ->
                            Surface(
                                color = ObsidianSurface,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable {
                                            updateSplit(
                                                splitState.copy(
                                                    members = splitState.members.map {
                                                        if (it.id == member.id) it.copy(paid = !it.paid) else it
                                                    }
                                                )
                                            )
                                        }
                                        .padding(horizontal = 10.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.CheckCircle,
                                        contentDescription = null,
                                        tint = if (member.paid) SpotinSuccess else SpotinTextMuted.copy(alpha = 0.5f),
                                        modifier = Modifier.size(18.dp),
                                    )
                                    Text(
                                        text = member.name,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (member.paid) SpotinTextMuted else SpotinTextPrimary,
                                        textDecoration = if (member.paid) TextDecoration.LineThrough else null,
                                        modifier = Modifier.weight(1f),
                                    )
                                    Text(
                                        text = "₹${member.amount.toInt()} · ${if (member.paid) "Paid" else "Pending"}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (member.paid) SpotinSuccess else SpotinWarning,
                                    )
                                    IconButton(
                                        onClick = {
                                            updateSplit(
                                                splitState.copy(
                                                    members = splitState.members.filterNot { it.id == member.id }
                                                )
                                            )
                                        },
                                        modifier = Modifier.size(24.dp),
                                    ) {
                                        Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove", tint = SpotinTextMuted, modifier = Modifier.size(15.dp))
                                    }
                                }
                            }
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            Button(
                                onClick = {
                                    val msg = UpiSplitHelper.buildSummary(item.title, splitState)
                                    UpiSplitHelper.shareToWhatsAppOrChooser(context, msg, "${item.title} Split")
                                },
                                enabled = UpiSplitHelper.isValidUpiId(splitState.upiId) || splitState.totalAmount > 0.0,
                                colors = ButtonDefaults.buttonColors(containerColor = SpotinSuccess, contentColor = Color.White),
                                shape = RoundedCornerShape(50),
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Share Split", style = MaterialTheme.typography.labelSmall)
                            }
                            OutlinedButton(
                                onClick = {
                                    val msg = UpiSplitHelper.buildSummary(item.title, splitState)
                                    UpiSplitHelper.copyText(context, "UPI split", msg)
                                    feedback = "UPI split summary copied."
                                },
                                enabled = UpiSplitHelper.isValidUpiId(splitState.upiId) || splitState.totalAmount > 0.0,
                                shape = RoundedCornerShape(50),
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp), tint = SpotinTextPrimary)
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Copy", style = MaterialTheme.typography.labelSmall, color = SpotinTextPrimary)
                            }
                        }

                        feedback?.let {
                            Text(it, style = MaterialTheme.typography.labelSmall, color = SpotinSuccess)
                        }
                    }
                }
            }
        }
    }
}
