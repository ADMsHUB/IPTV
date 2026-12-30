package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.foundation.horizontalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.model.ReferralUiState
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
import com.example.ui.theme.StarGold
import com.example.ui.theme.TextMuted
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

private fun formatSecMmSs(totalSec: Int): String {
    val s = totalSec.coerceAtLeast(0)
    return "%d:%02d".format(s / 60, s % 60)
}

private fun formatBonusMinutes(min: Int): String = when {
    min >= 60 && min % 60 == 0 -> "${min / 60}h"
    min >= 60 -> "${min / 60}h ${min % 60}m"
    else -> "${min}m"
}

@Composable
fun GuestStreakPromptDialog(
    onSignInClick: () -> Unit,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(20.dp),
            border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.55f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(20.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.LocalFireDepartment,
                            contentDescription = "Streak ready",
                            tint = AmberGold,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Claim Your Streak",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.testTag("guest_streak_dismiss_icon")
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted)
                    }
                }
                Text(
                    text = "You completed 5 minutes of active watching today! Sign in with Google to save your Daily Watch Streak, unlock Ad-Free milestone passes, and sync across all your devices.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextMuted,
                    textAlign = TextAlign.Center
                )
                Button(
                    onClick = onSignInClick,
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("guest_streak_signin_button")
                ) {
                    Text("Sign In / Create Account", fontWeight = FontWeight.Bold)
                }
                OutlinedButton(
                    onClick = onDismiss,
                    border = BorderStroke(1.dp, CardBorder),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("guest_streak_later_button")
                ) {
                    Text("Maybe Later", color = Color.White)
                }
            }
        }
    }
}

@Composable
fun WatchStreakModal(
    state: StreakUiState,
    referralState: ReferralUiState = ReferralUiState(),
    initialTab: String = "refer",
    todayUtcKey: String,
    onSignInClick: () -> Unit,
    onVerifyCheckIn: () -> Unit,
    onClaimReward: (String) -> Unit,
    onChangeClaimMode: (String) -> Unit,
    onMarkNotificationRead: (String) -> Unit,
    onClaimDailyReward: () -> Unit = {},
    onApplyReferralCode: (String) -> Unit = {},
    onClaimReferralMilestone: (Int) -> Unit = {},
    onSelectLeaderboardPeriod: (String) -> Unit = {},
    onToggleLeaderboardOptOut: (Boolean) -> Unit = {},
    onRedeemStoreItem: (String) -> Unit = {},
    onToastMessage: (String) -> Unit = {},
    onOpenAdminConsole: () -> Unit,
    onDismiss: () -> Unit
) {
    var selectedTab by remember(initialTab) { mutableStateOf(initialTab) }
    var isBn by remember { mutableStateOf(false) }

    val streakNum = state.streak?.currentStreak ?: 0
    val longest = state.streak?.longestStreak ?: 0
    val totalDays = state.streak?.totalActiveDays ?: 0
    val freezeAvail = state.streak?.freezeAvailable ?: state.config.weeklyFreezeLimit
    val claimMode = state.streak?.preferredClaimMode ?: state.config.defaultClaimMode
    val checkedToday = state.streak?.lastCheckInDate == todayUtcKey
    val reqSec = state.config.minSessionSeconds.coerceAtLeast(30)
    val progress = if (checkedToday) 1f else (state.localActiveSeconds.toFloat() / reqSec.toFloat()).coerceIn(0f, 1f)
    val historyByDate = state.history.associateBy { it.date }
    val adFreeActive = state.entitlement.active && state.entitlement.expiresAtMs > System.currentTimeMillis()
    val adFreeRemainSec = ((state.entitlement.expiresAtMs - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = ObsidianBg,
            shape = RoundedCornerShape(22.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier
                .fillMaxWidth(0.95f)
                .heightIn(max = 760.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(ElevatedSlate)
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.LocalFireDepartment, contentDescription = null, tint = AmberGold)
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = if (isBn) "রিওয়ার্ড ও গ্রোথ হাব" else "Rewards & Growth Hub",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                            Text(
                                text = if (isBn) "স্ট্রিক • রেফার অ্যান্ড আর্ন • স্টোর" else "Streak • Refer & Earn • Wallet",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted
                            )
                        }
                    }
                    TextButton(
                        onClick = { isBn = !isBn },
                        modifier = Modifier.heightIn(min = 48.dp).testTag("rewards_lang_toggle")
                    ) {
                        Text(if (isBn) "EN" else "বাং", color = ElectricCyan, fontWeight = FontWeight.ExtraBold)
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.testTag("streak_modal_close")) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White)
                    }
                }

                val subTabs = listOf(
                    "daily" to if (isBn) "🎁 ডেইলি" else "🎁 Daily",
                    "streak" to if (isBn) "🔥 স্ট্রিক" else "🔥 Streak",
                    "refer" to if (isBn) "🚀 রেফার" else "🚀 Refer",
                    "leaders" to if (isBn) "🏆 লিডার" else "🏆 Leaders",
                    "wallet" to if (isBn) "💎 ওয়ালেট" else "💎 Wallet"
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(ElevatedSlate.copy(alpha = 0.7f))
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    subTabs.forEach { (id, label) ->
                        FilterChip(
                            selected = selectedTab == id,
                            onClick = { selectedTab = id },
                            label = { Text(label, fontWeight = FontWeight.Bold) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = ElectricCyan.copy(alpha = 0.22f),
                                selectedLabelColor = ElectricCyan
                            ),
                            modifier = Modifier.heightIn(min = 48.dp).testTag("rewards_tab_$id")
                        )
                    }
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp)
                ) {
                    when (selectedTab) {
                        "daily" -> DailyRewardsTabContent(
                            state = referralState,
                            isSignedIn = state.isSignedIn,
                            isBn = isBn,
                            onSignInClick = onSignInClick,
                            onClaimDaily = onClaimDailyReward
                        )
                        "refer" -> ReferAndEarnTabContent(
                            state = referralState,
                            isSignedIn = state.isSignedIn,
                            isBn = isBn,
                            onSignInClick = onSignInClick,
                            onApplyCode = onApplyReferralCode,
                            onClaimMilestone = onClaimReferralMilestone,
                            onToastMessage = onToastMessage
                        )
                        "leaders" -> ReferralLeaderboardTabContent(
                            state = referralState,
                            isSignedIn = state.isSignedIn,
                            isBn = isBn,
                            onSelectPeriod = onSelectLeaderboardPeriod,
                            onToggleOptOut = onToggleLeaderboardOptOut
                        )
                        "wallet" -> MyRewardsWalletTabContent(
                            state = referralState,
                            isSignedIn = state.isSignedIn,
                            isBn = isBn,
                            onRedeemItem = onRedeemStoreItem
                        )
                        else -> {
                            // Existing Watch Streak Content preserved inside "streak" tab
                    if (!state.statusMessage.isNullOrBlank()) {
                        Surface(
                            color = ElectricCyan.copy(alpha = 0.12f),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.4f))
                        ) {
                            Text(
                                text = state.statusMessage,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color.White,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }

                    // Flame Hero
                    Surface(
                        color = CardSlate,
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.45f))
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp)
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(66.dp)
                                    .clip(CircleShape)
                                    .background(AmberGold.copy(alpha = 0.16f))
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("$streakNum", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = StarGold)
                                    Text("DAYS", style = MaterialTheme.typography.labelSmall, color = AmberGold)
                                }
                            }
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(
                                    text = if (checkedToday) "Verified Today (UTC)" else "Active Session Progress",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold
                                )
                                LinearProgressIndicator(
                                    progress = { progress },
                                    color = if (checkedToday) LiveEmerald else ElectricCyan,
                                    trackColor = ObsidianBg,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(8.dp)
                                        .clip(RoundedCornerShape(99.dp))
                                )
                                Text(
                                    text = if (checkedToday) "Freeze available: $freezeAvail/${state.config.weeklyFreezeLimit} wk"
                                    else "${formatSecMmSs(state.localActiveSeconds)} / ${formatSecMmSs(reqSec)} • Freeze: $freezeAvail/${state.config.weeklyFreezeLimit}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted
                                )
                            }
                        }
                    }

                    if (!state.isSignedIn) {
                        Button(
                            onClick = onSignInClick,
                            colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("streak_signin_button")
                        ) {
                            Text("Sign In to Save Streak & Claim Rewards", fontWeight = FontWeight.Bold)
                        }
                    } else if (!checkedToday) {
                        Button(
                            onClick = onVerifyCheckIn,
                            enabled = !state.isBusy && state.localActiveSeconds >= reqSec,
                            colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("streak_verify_checkin_button")
                        ) {
                            Text(if (state.isBusy) "Verifying..." else "Verify Today's Check-In", fontWeight = FontWeight.Bold)
                        }
                    }

                    // Stats row
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        StreakStatPill("Current", "$streakNum", StarGold, Modifier.weight(1f))
                        StreakStatPill("Longest", "$longest", ElectricCyan, Modifier.weight(1f))
                        StreakStatPill("Total Days", "$totalDays", LiveEmerald, Modifier.weight(1f))
                    }

                    // Ad-Free Pass + Claim mode
                    Surface(
                        color = if (adFreeActive) LiveEmerald.copy(alpha = 0.14f) else CardSlate,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, if (adFreeActive) LiveEmerald.copy(alpha = 0.55f) else CardBorder)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(14.dp)) {
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Ad-Free Pass", style = MaterialTheme.typography.labelLarge, color = Color.White, fontWeight = FontWeight.Bold)
                                Text(
                                    text = if (adFreeActive) "${adFreeRemainSec / 3600}h ${(adFreeRemainSec % 3600) / 60}m left" else "STANDARD",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (adFreeActive) LiveEmerald else TextMuted,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            if (state.isSignedIn) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(
                                        onClick = { onChangeClaimMode("auto") },
                                        border = BorderStroke(1.dp, if (claimMode == "auto") NeonViolet else CardBorder),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("claim_mode_auto")
                                    ) {
                                        Text("Auto-Grant", color = if (claimMode == "auto") ElectricCyan else TextMuted)
                                    }
                                    OutlinedButton(
                                        onClick = { onChangeClaimMode("manual") },
                                        border = BorderStroke(1.dp, if (claimMode == "manual") NeonViolet else CardBorder),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("claim_mode_manual")
                                    ) {
                                        Text("Manual Claim", color = if (claimMode == "manual") ElectricCyan else TextMuted)
                                    }
                                }
                            }
                        }
                    }

                    // 7-day UTC strip
                    Text("7-Day UTC Calendar", style = MaterialTheme.typography.labelLarge, color = ElectricCyan, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
                        val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
                        for (offset in -6..0) {
                            val c = cal.clone() as Calendar
                            c.add(Calendar.DAY_OF_YEAR, offset)
                            val key = sdf.format(c.time)
                            val entry = historyByDate[key]
                            val tint = when (entry?.status) {
                                "verified" -> LiveEmerald
                                "freeze" -> ElectricCyan
                                "broken" -> BroadcastCrimson
                                else -> if (offset == 0) AmberGold else CardBorder
                            }
                            Surface(
                                color = tint.copy(alpha = if (entry != null) 0.2f else 0.08f),
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, tint.copy(alpha = 0.7f)),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    modifier = Modifier.padding(vertical = 8.dp)
                                ) {
                                    Text("${c.get(Calendar.DAY_OF_MONTH)}", style = MaterialTheme.typography.labelMedium, color = Color.White, fontWeight = FontWeight.Bold)
                                    Text(
                                        when (entry?.status) {
                                            "verified" -> "✓"
                                            "freeze" -> "❄"
                                            "broken" -> "✕"
                                            else -> "•"
                                        },
                                        style = MaterialTheme.typography.labelSmall,
                                        color = tint
                                    )
                                }
                            }
                        }
                    }

                    // Milestones
                    Text("Milestone Rewards", style = MaterialTheme.typography.labelLarge, color = ElectricCyan, fontWeight = FontWeight.Bold)
                    state.config.milestones.filter { it.enabled }.forEach { m ->
                        val matched = state.rewards.firstOrNull { it.milestoneDay == m.day && it.status != "revoked" }
                        val isPending = matched?.status == "pending"
                        val isClaimed = matched?.status == "claimed"
                        Surface(
                            color = CardSlate,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, if (isClaimed) LiveEmerald.copy(alpha = 0.6f) else if (isPending) AmberGold else CardBorder)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth().padding(12.dp)
                            ) {
                                Column {
                                    Text("Day ${m.day} • ${m.label.ifBlank { "${formatBonusMinutes(m.bonusMinutes)} Ad-Free" }}", color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                    Text(
                                        when {
                                            isClaimed -> "Claimed & Stacked"
                                            isPending -> "Ready to Claim!"
                                            streakNum >= m.day -> "Eligible"
                                            else -> "${m.day - streakNum} day(s) remaining"
                                        },
                                        color = if (isClaimed) LiveEmerald else if (isPending) AmberGold else TextMuted,
                                        style = MaterialTheme.typography.labelSmall
                                    )
                                }
                                if (isPending && matched != null) {
                                    Button(
                                        onClick = { onClaimReward(matched.id) },
                                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                                        modifier = Modifier.height(48.dp).testTag("claim_reward_${m.day}")
                                    ) {
                                        Text("Claim", fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    // Notifications
                    if (state.notifications.isNotEmpty()) {
                        Text("Notifications", style = MaterialTheme.typography.labelLarge, color = ElectricCyan, fontWeight = FontWeight.Bold)
                        state.notifications.take(5).forEach { notif ->
                            Surface(
                                color = CardSlate,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, CardBorder)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier.fillMaxWidth().padding(12.dp)
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(notif.title, color = Color.White, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
                                        Text(notif.message, color = TextMuted, style = MaterialTheme.typography.labelSmall)
                                    }
                                    if (!notif.read) {
                                        OutlinedButton(
                                            onClick = { onMarkNotificationRead(notif.id) },
                                            modifier = Modifier.height(48.dp)
                                        ) {
                                            Text("Read", color = ElectricCyan)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (state.isAdmin) {
                        Button(
                            onClick = onOpenAdminConsole,
                            colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("open_admin_console_button")
                        ) {
                            Icon(Icons.Default.AdminPanelSettings, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Open Developer Admin Console (/AB)", fontWeight = FontWeight.Bold)
                        }
                    }
                        } // end else streak tab
                    } // end when selectedTab
                }
            }
        }
    }
}

@Composable
private fun StreakStatPill(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, CardBorder),
        modifier = modifier
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(10.dp)) {
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = color)
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextMuted)
        }
    }
}
