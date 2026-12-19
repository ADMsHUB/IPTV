package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.model.StreakConfig
import com.example.model.StreakUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextMuted

@Composable
fun AdminConsoleDialog(
    state: StreakUiState,
    todayUtcKey: String,
    onRefresh: () -> Unit,
    onSaveConfig: (StreakConfig) -> Unit,
    onRevokeReward: (targetUid: String, rewardId: String, reason: String) -> Unit,
    onMarkAdminNotifRead: (String) -> Unit,
    onDismiss: () -> Unit
) {
    var enabled by remember(state.config.enabled) { mutableStateOf(state.config.enabled) }
    var freezeEnabled by remember(state.config.freezeEnabled) { mutableStateOf(state.config.freezeEnabled) }
    var minSessionText by remember(state.config.minSessionSeconds) { mutableStateOf(state.config.minSessionSeconds.toString()) }
    var claimMode by remember(state.config.defaultClaimMode) { mutableStateOf(state.config.defaultClaimMode) }

    var revokeUid by remember { mutableStateOf("") }
    var revokeRewardId by remember { mutableStateOf("") }
    var revokeReason by remember { mutableStateOf("") }

    val activeStreaks = state.adminUsers.count { it.currentStreak > 0 }
    val checkInsToday = state.adminUsers.count { it.lastCheckInDate == todayUtcKey }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = ObsidianBg,
            shape = RoundedCornerShape(22.dp),
            border = BorderStroke(1.dp, NeonViolet.copy(alpha = 0.65f)),
            modifier = Modifier
                .fillMaxWidth(0.95f)
                .heightIn(max = 780.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(ElevatedSlate)
                        .padding(horizontal = 16.dp, vertical = 10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.AdminPanelSettings, contentDescription = null, tint = ElectricCyan)
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text("Developer Admin Console (/AB)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = Color.White)
                            Text("Verified Admin • Real Firestore Data", style = MaterialTheme.typography.labelSmall, color = LiveEmerald)
                        }
                    }
                    Row {
                        IconButton(onClick = onRefresh, modifier = Modifier.testTag("admin_refresh_button")) {
                            Icon(Icons.Default.Refresh, contentDescription = "Refresh admin data", tint = ElectricCyan)
                        }
                        IconButton(onClick = onDismiss, modifier = Modifier.testTag("admin_console_close")) {
                            Icon(Icons.Default.Close, contentDescription = "Close admin console", tint = Color.White)
                        }
                    }
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp)
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        AdminKpiCard("Users", "${state.adminUsers.size}", ElectricCyan, Modifier.weight(1f))
                        AdminKpiCard("Active", "$activeStreaks", AmberGold, Modifier.weight(1f))
                        AdminKpiCard("Today UTC", "$checkInsToday", LiveEmerald, Modifier.weight(1f))
                    }

                    // Rules
                    Surface(color = CardSlate, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, CardBorder)) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(14.dp)) {
                            Text("Streak Rules & Kill-Switch", color = ElectricCyan, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelLarge)
                            Row(horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                                Text("Enable Watch Streak System", color = Color.White, style = MaterialTheme.typography.bodyMedium)
                                Switch(checked = enabled, onCheckedChange = { enabled = it })
                            }
                            Row(horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                                Text("Weekly Streak Freeze", color = Color.White, style = MaterialTheme.typography.bodyMedium)
                                Switch(checked = freezeEnabled, onCheckedChange = { freezeEnabled = it })
                            }
                            OutlinedTextField(
                                value = minSessionText,
                                onValueChange = { minSessionText = it.filter(Char::isDigit) },
                                label = { Text("Min Session Seconds (30–3600)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(
                                    onClick = { claimMode = "auto" },
                                    border = BorderStroke(1.dp, if (claimMode == "auto") NeonViolet else CardBorder),
                                    modifier = Modifier.weight(1f).height(48.dp)
                                ) { Text("Default: Auto", color = if (claimMode == "auto") ElectricCyan else TextMuted) }
                                OutlinedButton(
                                    onClick = { claimMode = "manual" },
                                    border = BorderStroke(1.dp, if (claimMode == "manual") NeonViolet else CardBorder),
                                    modifier = Modifier.weight(1f).height(48.dp)
                                ) { Text("Default: Manual", color = if (claimMode == "manual") ElectricCyan else TextMuted) }
                            }
                            Button(
                                onClick = {
                                    val sec = (minSessionText.toIntOrNull() ?: 300).coerceIn(30, 3600)
                                    onSaveConfig(
                                        state.config.copy(
                                            enabled = enabled,
                                            freezeEnabled = freezeEnabled,
                                            minSessionSeconds = sec,
                                            defaultClaimMode = claimMode
                                        )
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White),
                                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_save_config_button")
                            ) { Text("Save Rules", fontWeight = FontWeight.Bold) }
                        }
                    }

                    // Revoke
                    Surface(color = CardSlate, shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, BroadcastCrimson.copy(alpha = 0.45f))) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(14.dp)) {
                            Text("Revoke Reward (Cloud Function)", color = BroadcastCrimson, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelLarge)
                            OutlinedTextField(value = revokeUid, onValueChange = { revokeUid = it }, label = { Text("Target UID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = revokeRewardId, onValueChange = { revokeRewardId = it }, label = { Text("Reward ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = revokeReason, onValueChange = { revokeReason = it }, label = { Text("Reason") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    onRevokeReward(revokeUid, revokeRewardId, revokeReason)
                                },
                                enabled = revokeUid.isNotBlank() && revokeRewardId.isNotBlank() && revokeReason.length >= 3,
                                colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson, contentColor = Color.White),
                                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("admin_revoke_reward_button")
                            ) { Text("Revoke Reward", fontWeight = FontWeight.Bold) }
                        }
                    }

                    // Admin Notifications
                    Text("Admin Notifications (${state.adminNotifications.count { !it.read }} unread)", color = ElectricCyan, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelLarge)
                    if (state.adminNotifications.isEmpty()) {
                        Text("No admin notifications recorded yet.", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                    } else {
                        state.adminNotifications.take(10).forEach { n ->
                            Surface(color = CardSlate, shape = RoundedCornerShape(12.dp), border = BorderStroke(1.dp, CardBorder)) {
                                Row(
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth().padding(12.dp)
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${n.title} ${if (n.telegramSent) "(TG Sent)" else ""}", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
                                        Text(n.message, color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (!n.read) {
                                        OutlinedButton(onClick = { onMarkAdminNotifRead(n.id) }, modifier = Modifier.height(48.dp)) {
                                            Text("Read", color = ElectricCyan)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminKpiCard(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
    Surface(color = CardSlate, shape = RoundedCornerShape(12.dp), border = BorderStroke(1.dp, CardBorder), modifier = modifier) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(10.dp)) {
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = color)
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextMuted)
        }
    }
}
