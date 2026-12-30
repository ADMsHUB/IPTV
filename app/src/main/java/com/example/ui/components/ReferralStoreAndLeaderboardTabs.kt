package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.model.ReferralUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.StarGold
import com.example.ui.theme.TextMuted

@Composable
fun DailyRewardsTabContent(
    state: ReferralUiState,
    isSignedIn: Boolean,
    isBn: Boolean,
    onSignInClick: () -> Unit,
    onClaimDaily: () -> Unit
) {
    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(16.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = if (isBn) "🎁 ডেইলি রিওয়ার্ড চেস্ট" else "🎁 Daily Rewards Chest",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White
                )
                Surface(
                    color = LiveEmerald.copy(alpha = 0.16f),
                    shape = RoundedCornerShape(99.dp),
                    border = BorderStroke(1.dp, LiveEmerald.copy(alpha = 0.5f))
                ) {
                    Text(
                        text = "+${state.config.dailyCheckInRewardPoints} Pts",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = LiveEmerald,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            Text(
                text = if (isBn) {
                    "প্রতিদিন একবার UTC ডেইলি চেস্ট থেকে বোনাস পয়েন্ট সংগ্রহ করুন এবং অ্যাড-ফ্রি পাস রিডিম করুন।"
                } else {
                    "Claim your daily UTC check-in bonus points cleanly across Web, Android, and Telegram."
                },
                style = MaterialTheme.typography.bodySmall,
                color = TextMuted
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                MiniStatCard(
                    value = "${state.wallet.availablePoints}",
                    label = if (isBn) "ব্যবহারযোগ্য পয়েন্ট" else "Available Pts",
                    accent = ElectricCyan,
                    modifier = Modifier.weight(1f)
                )
                MiniStatCard(
                    value = "${state.wallet.bonusFreezes}",
                    label = if (isBn) "বোনাস ফ্রিজ" else "Freeze Shields",
                    accent = StarGold,
                    modifier = Modifier.weight(1f)
                )
            }

            if (!isSignedIn) {
                Button(
                    onClick = onSignInClick,
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("daily_signin_btn")
                ) {
                    Text(if (isBn) "সাইন ইন করুন" else "Sign In to Claim Daily Reward", fontWeight = FontWeight.Bold)
                }
            } else {
                Button(
                    onClick = onClaimDaily,
                    enabled = !state.isBusy && !state.claimedDailyToday,
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = ObsidianBg),
                    modifier = Modifier.fillMaxWidth().height(48.dp).testTag("daily_claim_btn")
                ) {
                    Text(
                        text = when {
                            state.claimedDailyToday -> if (isBn) "✓ আজকের বোনাস সংগৃহীত" else "✓ Claimed Today (UTC)"
                            else -> if (isBn) "ডেইলি বোনাস নিন (+${state.config.dailyCheckInRewardPoints})" else "Claim Daily Reward (+${state.config.dailyCheckInRewardPoints} Pts)"
                        },
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReferralLeaderboardTabContent(
    state: ReferralUiState,
    isSignedIn: Boolean,
    isBn: Boolean,
    onSelectPeriod: (String) -> Unit,
    onToggleOptOut: (Boolean) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
        Surface(
            color = CardSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(14.dp)) {
                Text(
                    text = if (isBn) "🏆 রেফারেল লিডারবোর্ড" else "🏆 Referral Leaderboard",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White
                )

                val periods = listOf(
                    "daily" to if (isBn) "আজ" else "Daily",
                    "weekly" to if (isBn) "সাপ্তাহিক" else "Weekly",
                    "monthly" to if (isBn) "মাসিক" else "Monthly",
                    "all" to if (isBn) "সর্বকাল" else "All Time"
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    periods.forEach { (id, label) ->
                        FilterChip(
                            selected = state.leaderboardPeriod == id,
                            onClick = { onSelectPeriod(id) },
                            label = { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = ElectricCyan.copy(alpha = 0.22f),
                                selectedLabelColor = ElectricCyan
                            ),
                            modifier = Modifier.heightIn(min = 48.dp).testTag("lb_period_$id")
                        )
                    }
                }

                if (isSignedIn) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = if (isBn) "পাবলিক লিডারবোর্ডে আমার নাম লুকান" else "Hide my name publicly (keep rewards)",
                            style = MaterialTheme.typography.labelMedium,
                            color = TextMuted,
                            modifier = Modifier.weight(1f)
                        )
                        Switch(
                            checked = state.wallet.leaderboardOptOut,
                            onCheckedChange = onToggleOptOut,
                            modifier = Modifier.testTag("lb_optout_switch")
                        )
                    }
                }
            }
        }

        state.myLeaderboardRank?.let { mine ->
            Surface(
                color = ElectricCyan.copy(alpha = 0.14f),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(14.dp)
                ) {
                    Column {
                        Text(
                            text = if (isBn) "আপনার অবস্থান: ${mine.rank?.let { "#$it" } ?: "তালিকাভুক্ত নয়"}"
                            else "Your Standing: ${mine.rank?.let { "#$it" } ?: "Unranked"}",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text("${mine.displayName} • ${mine.tierLabel}", style = MaterialTheme.typography.labelSmall, color = TextMuted)
                    }
                    Text("${mine.qualifiedCount} Refs • ${mine.points} Pts", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.ExtraBold, color = LiveEmerald)
                }
            }
        }

        if (state.leaderboardEntries.isEmpty()) {
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = if (isBn) "এই সময়ের জন্য এখনও কোনো র‍্যাংক করা রেফারেল নেই।" else "No ranked referrers for this period yet.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted,
                    modifier = Modifier.padding(18.dp)
                )
            }
        } else {
            state.leaderboardEntries.forEachIndexed { idx, entry ->
                val medal = when (idx) {
                    0 -> "🥇"
                    1 -> "🥈"
                    2 -> "🥉"
                    else -> "#${entry.rank ?: idx + 1}"
                }
                Surface(
                    color = if (entry.isMe) ElevatedSlate else CardSlate,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, if (entry.isMe) ElectricCyan.copy(alpha = 0.6f) else CardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                            Text(medal, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.ExtraBold, color = StarGold)
                            Column {
                                Text(
                                    text = entry.displayName + if (entry.isMe) " (You)" else "",
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(entry.tierLabel, style = MaterialTheme.typography.labelSmall, color = TextMuted)
                            }
                        }
                        Text("${entry.qualifiedCount} Refs • ${entry.points} Pts", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = LiveEmerald)
                    }
                }
            }
        }
    }
}

@Composable
fun MyRewardsWalletTabContent(
    state: ReferralUiState,
    isSignedIn: Boolean,
    isBn: Boolean,
    onRedeemItem: (String) -> Unit
) {
    val ownedBadges = state.wallet.unlockedBadges.toSet()
    Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            MiniStatCard("${state.wallet.availablePoints}", if (isBn) "পয়েন্ট" else "Available Pts", ElectricCyan, Modifier.weight(1f))
            MiniStatCard("${state.wallet.bonusFreezes}", if (isBn) "ফ্রিজ শিল্ড" else "Freezes", StarGold, Modifier.weight(1f))
            MiniStatCard("${ownedBadges.size}", if (isBn) "ব্যাজ" else "Badges", LiveEmerald, Modifier.weight(1f))
        }

        Text(
            text = if (isBn) "🛍️ পয়েন্ট রিডিম স্টোর" else "🛍️ Redeem Points Store",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.ExtraBold,
            color = ElectricCyan
        )

        state.catalog.forEach { item ->
            val isOwned = item.kind == "badge" && ownedBadges.contains(item.badgeId)
            val canAfford = state.wallet.availablePoints >= item.costPoints
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, if (isOwned) LiveEmerald.copy(alpha = 0.5f) else CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.padding(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(
                            text = "${item.icon} ${if (isBn) item.titleBn else item.title}",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = if (isBn) item.descriptionBn else item.description,
                            style = MaterialTheme.typography.labelSmall,
                            color = TextMuted
                        )
                    }
                    Button(
                        onClick = { onRedeemItem(item.id) },
                        enabled = isSignedIn && !state.isBusy && !isOwned && canAfford,
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                        modifier = Modifier.height(48.dp).testTag("redeem_${item.id}")
                    ) {
                        Text(
                            text = if (isOwned) "✓" else "${item.costPoints} Pts",
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }
        }

        Text(
            text = if (isBn) "📜 পয়েন্ট ও রিওয়ার্ড হিস্ট্রি" else "📜 Reward & Points Ledger",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.ExtraBold,
            color = ElectricCyan
        )

        if (state.history.isEmpty()) {
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = if (isBn) "এখনও কোনো পয়েন্ট লেনদেন নেই।" else "No point transactions recorded yet.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted,
                    modifier = Modifier.padding(14.dp)
                )
            }
        } else {
            state.history.take(25).forEach { tx ->
                val positive = tx.pointsDelta >= 0
                Surface(
                    color = CardSlate,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, CardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.padding(12.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(tx.title.ifBlank { tx.type }, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold, color = Color.White)
                            Text("${tx.detail} • ${tx.createdAt.take(10)}", style = MaterialTheme.typography.labelSmall, color = TextMuted)
                        }
                        Text(
                            text = "${if (positive) "+" else ""}${tx.pointsDelta} Pts",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (positive) LiveEmerald else BroadcastCrimson
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun MiniStatCard(value: String, label: String, accent: Color, modifier: Modifier = Modifier) {
    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, CardBorder),
        modifier = modifier
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(10.dp)) {
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold, color = accent)
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

// Pure Kotlin QR Matrix (Byte Mode Version 1..5 ECC Level L) for crisp offline invite QR scanning
@Composable
fun ReferralQrCanvas(payload: String, modifier: Modifier = Modifier) {
    val matrix = remember(payload) { buildQrMatrixKotlin(payload) }
    Surface(
        color = Color.White,
        shape = RoundedCornerShape(14.dp),
        modifier = modifier.size(168.dp)
    ) {
        Canvas(modifier = Modifier.padding(10.dp)) {
            if (matrix.isEmpty()) return@Canvas
            val n = matrix.size
            val cell = size.width / n.toFloat()
            for (r in 0 until n) {
                for (c in 0 until n) {
                    if (matrix[r][c] == 1) {
                        drawRect(
                            color = Color(0xFF060C1A),
                            topLeft = Offset(c * cell, r * cell),
                            size = Size(cell + 0.5f, cell + 0.5f)
                        )
                    }
                }
            }
        }
    }
}

private val QR_GF_EXP = IntArray(512).also { exp ->
    val log = IntArray(256)
    var x = 1
    for (i in 0 until 255) {
        exp[i] = x
        log[x] = i
        x = x shl 1
        if ((x and 0x100) != 0) x = x xor 0x11d
    }
    for (i in 255 until 512) exp[i] = exp[i - 255]
}

private val QR_GF_LOG = IntArray(256).also { log ->
    var x = 1
    for (i in 0 until 255) {
        log[x] = i
        x = x shl 1
        if ((x and 0x100) != 0) x = x xor 0x11d
    }
}

private fun qrMul(a: Int, b: Int): Int = if (a == 0 || b == 0) 0 else QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]]

private fun qrRsCompute(data: IntArray, ecLen: Int): IntArray {
    var gen = intArrayOf(1)
    for (i in 0 until ecLen) {
        val next = IntArray(gen.size + 1)
        val factor = QR_GF_EXP[i]
        for (j in gen.indices) {
            next[j] = next[j] xor gen[j]
            next[j + 1] = next[j + 1] xor qrMul(gen[j], factor)
        }
        gen = next
    }
    val rem = IntArray(ecLen)
    for (b in data) {
        val factor = b xor rem[0]
        for (i in 0 until ecLen - 1) rem[i] = rem[i + 1]
        rem[ecLen - 1] = 0
        for (i in 0 until ecLen) rem[i] = rem[i] xor qrMul(gen[i + 1], factor)
    }
    return rem
}

private data class QrSpec(val v: Int, val cap: Int, val ec: Int, val align: Int)

private fun buildQrMatrixKotlin(text: String): Array<IntArray> {
    val bytes = text.toByteArray(Charsets.UTF_8).map { it.toInt() and 0xFF }
    val specs = listOf(
        QrSpec(1, 19, 7, 0),
        QrSpec(2, 34, 10, 18),
        QrSpec(3, 55, 15, 22),
        QrSpec(4, 80, 20, 26),
        QrSpec(5, 108, 26, 30)
    )
    val spec = specs.firstOrNull { bytes.size <= it.cap - 2 } ?: return emptyArray()
    val bits = mutableListOf<Int>()
    fun pushBits(v: Int, len: Int) {
        for (i in len - 1 downTo 0) bits.add((v shr i) and 1)
    }
    pushBits(0b0100, 4)
    pushBits(bytes.size, 8)
    bytes.forEach { pushBits(it, 8) }
    val maxBits = spec.cap * 8
    var term = 4
    while (bits.size < maxBits && term > 0) {
        bits.add(0); term--
    }
    while (bits.size % 8 != 0) bits.add(0)
    var padIdx = 0
    while (bits.size < maxBits) {
        pushBits(if (padIdx % 2 == 0) 0xEC else 0x11, 8)
        padIdx++
    }
    val data = IntArray(spec.cap) { i ->
        var v = 0
        for (b in 0 until 8) v = (v shl 1) or (bits.getOrNull(i * 8 + b) ?: 0)
        v
    }
    val ec = qrRsCompute(data, spec.ec)
    val codewords = data + ec
    val size = 17 + spec.v * 4
    val mat = Array(size) { IntArray(size) { -1 } }
    val reserved = Array(size) { BooleanArray(size) }

    fun placeFinder(r0: Int, c0: Int) {
        for (dr in -1..7) for (dc in -1..7) {
            val r = r0 + dr; val c = c0 + dc
            if (r in 0 until size && c in 0 until size) {
                val on = (dr in 0..6 && dc in 0..6) && (dr == 0 || dr == 6 || dc == 0 || dc == 6 || (dr in 2..4 && dc in 2..4))
                mat[r][c] = if (on) 1 else 0
                reserved[r][c] = true
            }
        }
    }
    placeFinder(0, 0); placeFinder(0, size - 7); placeFinder(size - 7, 0)
    if (spec.align > 0) {
        for (dr in -2..2) for (dc in -2..2) {
            val r = spec.align + dr; val c = spec.align + dc
            mat[r][c] = if (kotlin.math.abs(dr) == 2 || kotlin.math.abs(dc) == 2 || (dr == 0 && dc == 0)) 1 else 0
            reserved[r][c] = true
        }
    }
    for (i in 8 until size - 8) {
        mat[6][i] = if (i % 2 == 0) 1 else 0; reserved[6][i] = true
        mat[i][6] = if (i % 2 == 0) 1 else 0; reserved[i][6] = true
    }
    mat[size - 8][8] = 1; reserved[size - 8][8] = true
    for (i in 0 until 9) {
        if (i != 6) { reserved[8][i] = true; reserved[i][8] = true }
    }
    for (i in 0 until 8) {
        reserved[8][size - 1 - i] = true
        reserved[size - 1 - i][8] = true
    }

    var bitIdx = 0
    var up = true
    var col = size - 1
    while (col >= 1) {
        if (col == 6) col--
        val rows = if (up) (size - 1 downTo 0) else (0 until size)
        for (row in rows) {
            for (dCol in 0..1) {
                val c = col - dCol
                if (!reserved[row][c]) {
                    val byteIdx = bitIdx / 8
                    val bitOffset = 7 - (bitIdx % 8)
                    val bit = if (byteIdx < codewords.size) ((codewords[byteIdx] shr bitOffset) and 1) else 0
                    mat[row][c] = bit xor if ((row + c) % 2 == 0) 1 else 0
                    bitIdx++
                }
            }
        }
        up = !up
        col -= 2
    }
    val fmtBits = 0b111011111000100
    val c1 = listOf(8 to 0, 8 to 1, 8 to 2, 8 to 3, 8 to 4, 8 to 5, 8 to 7, 8 to 8, 7 to 8, 5 to 8, 4 to 8, 3 to 8, 2 to 8, 1 to 8, 0 to 8)
    val c2 = (0 until 7).map { (size - 1 - it) to 8 } + (0 until 8).map { 8 to (size - 8 + it) }
    for (i in 0 until 15) {
        val bit = (fmtBits shr (14 - i)) and 1
        mat[c1[i].first][c1[i].second] = bit
        mat[c2[i].first][c2[i].second] = bit
    }
    return mat
}
