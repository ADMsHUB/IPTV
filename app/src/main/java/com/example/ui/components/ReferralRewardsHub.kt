package com.example.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.model.ReferralUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.StarGold
import com.example.ui.theme.TextMuted

@Composable
fun ReferAndEarnTabContent(
    state: ReferralUiState,
    isSignedIn: Boolean,
    isBn: Boolean,
    onSignInClick: () -> Unit,
    onApplyCode: (String) -> Unit,
    onClaimMilestone: (Int) -> Unit,
    onToastMessage: (String) -> Unit
) {
    val context = LocalContext.current
    var showQr by remember { mutableStateOf(false) }
    var manualCode by remember { mutableStateOf("") }
    val code = state.wallet.referralCode
    val shareLink = state.urls.webUrl

    Column(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
        if (state.pendingRefCode.isNotBlank() && state.referredByCode.isBlank()) {
            Surface(
                color = LiveEmerald.copy(alpha = 0.14f),
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, LiveEmerald.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(14.dp)) {
                    Text(
                        text = if (isBn) "🎁 ইনভাইট কোড প্রস্তুত: ${state.pendingRefCode}"
                        else "🎁 Invite Code Ready: ${state.pendingRefCode}",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.ExtraBold,
                        color = LiveEmerald
                    )
                    Text(
                        text = if (isBn) {
                            "ওয়েলকাম বোনাস (+${state.pendingWelcomePoints} পয়েন্ট) এবং ২৪ ঘণ্টার বিজ্ঞাপন-মুক্ত ট্রায়াল পেতে সাইন ইন করুন!"
                        } else {
                            "Sign in now to unlock +${state.pendingWelcomePoints} Welcome Bonus Points & your Welcome Ad-Free Trial Pass!"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White
                    )
                    if (!isSignedIn) {
                        Button(
                            onClick = onSignInClick,
                            colors = ButtonDefaults.buttonColors(containerColor = LiveEmerald, contentColor = ObsidianBg),
                            modifier = Modifier.fillMaxWidth().height(48.dp).testTag("welcome_ref_signin_btn")
                        ) {
                            Text(if (isBn) "সাইন ইন ও বোনাস নিন" else "Sign In to Claim Welcome Bonus", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        // Hero Referral Dashboard Card
        Surface(
            color = CardSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.45f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(14.dp)) {
                Row(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("REFER & EARN", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.ExtraBold, color = ElectricCyan)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (state.multiplier > 1.0) {
                            Surface(color = AmberGold.copy(alpha = 0.2f), shape = RoundedCornerShape(99.dp)) {
                                Text(
                                    text = "⚡ ${state.multiplier}x",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = AmberGold,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                )
                            }
                        }
                        Surface(color = LiveEmerald.copy(alpha = 0.16f), shape = RoundedCornerShape(99.dp)) {
                            Text(
                                text = if (isBn) "সক্রিয়" else "ACTIVE",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = LiveEmerald,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                }

                Text(
                    text = if (isBn) "বন্ধুদের আমন্ত্রণ জানান। পুরস্কার জিতুন।" else "Invite Friends. Earn Rewards.",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White
                )
                Text(
                    text = if (isBn) {
                        "বন্ধুদের ADMxTV-তে আমন্ত্রণ জানান। প্রতিটি যাচাইকৃত ধাপে আপনি পয়েন্ট পাবেন, এবং আমন্ত্রিত বন্ধুরাও পাবেন ওয়েলকাম পয়েন্ট ও বিজ্ঞাপন-মুক্ত ট্রায়াল!"
                    } else {
                        "Invite friends to ADMxTV and earn verified milestone rewards while invited friends get Welcome Points + a Welcome Ad-Free Trial."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )

                // 4 Live KPI Counters (Zero placeholder demo numbers)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    MiniStatCard("${state.wallet.invitedCount}", if (isBn) "আমন্ত্রিত" else "Invited Users", ElectricCyan, Modifier.weight(1f))
                    MiniStatCard("${state.wallet.successfulReferrals}", if (isBn) "সফল রেফারেল" else "Successful", LiveEmerald, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    MiniStatCard("${state.wallet.earnedPoints}", if (isBn) "অর্জিত পয়েন্ট" else "Earned Points", StarGold, Modifier.weight(1f))
                    MiniStatCard("${state.wallet.availablePoints}", if (isBn) "ব্যবহারযোগ্য" else "Available Pts", Color.White, Modifier.weight(1f))
                }

                if (!isSignedIn) {
                    Button(
                        onClick = onSignInClick,
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("refer_signin_button")
                    ) {
                        Text(if (isBn) "লিংক পেতে সাইন ইন করুন" else "Sign In to Unlock Personal Referral Link", fontWeight = FontWeight.Bold)
                    }
                } else {
                    Surface(
                        color = ObsidianBg,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, CardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = if (isBn) "আপনার ব্যক্তিগত রেফারেল লিংক" else "YOUR PERSONAL REFERRAL LINK",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = ElectricCyan
                            )
                            Text(
                                text = shareLink,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${if (isBn) "ইনভাইট কোড" else "Invite Code"}: $code • ${state.tierLabel}",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = AmberGold
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Button(
                            onClick = {
                                copyTextToClipboard(context, "ADMxTV Referral Link", shareLink)
                                onToastMessage(if (isBn) "রেফারেল লিংক কপি হয়েছে!" else "Referral link copied!")
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = ObsidianBg),
                            modifier = Modifier.weight(1f).height(48.dp).testTag("copy_referral_link_btn")
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(if (isBn) "লিংক কপি" else "Copy Link", fontWeight = FontWeight.Bold)
                        }

                        Button(
                            onClick = {
                                val text = if (isBn) {
                                    "ADMxTV-তে লাইভ টিভি, স্পোর্টস ও মুভি দেখুন! আমার ইনভাইট কোড ($code) দিয়ে জয়েন করলেই পাবেন ওয়েলকাম পয়েন্ট ও ২৪ ঘণ্টার বিজ্ঞাপন-মুক্ত ট্রায়াল: $shareLink"
                                } else {
                                    "Watch Live TV, Sports & Movies ad-free on ADMxTV! Join with my invite code ($code) to unlock Welcome Points + 24h Ad-Free Trial: $shareLink"
                                }
                                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, text)
                                }
                                context.startActivity(Intent.createChooser(sendIntent, if (isBn) "বন্ধুকে আমন্ত্রণ জানান" else "Share ADMxTV Invite"))
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White),
                            modifier = Modifier.weight(1f).height(48.dp).testTag("share_referral_btn")
                        ) {
                            Icon(Icons.Default.Share, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text(if (isBn) "শেয়ার" else "Share", fontWeight = FontWeight.Bold)
                        }

                        OutlinedButton(
                            onClick = { showQr = !showQr },
                            border = BorderStroke(1.dp, CardBorder),
                            modifier = Modifier.height(48.dp).testTag("toggle_referral_qr_btn")
                        ) {
                            Icon(Icons.Default.QrCode2, contentDescription = "Show QR code", tint = ElectricCyan)
                        }
                    }

                    if (showQr) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
                        ) {
                            ReferralQrCanvas(payload = shareLink)
                            Text(
                                text = if (isBn) "বন্ধুকে এই QR কোড স্ক্যান করতে বলুন" else "Friends can scan to join with code $code",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted
                            )
                        }
                    }
                }
            }
        }

        // Manual Referral Code Entry
        if (isSignedIn && state.referredByCode.isBlank()) {
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(12.dp)
                ) {
                    OutlinedTextField(
                        value = manualCode,
                        onValueChange = { manualCode = it.uppercase().take(16) },
                        singleLine = true,
                        label = { Text(if (isBn) "ইনভাইট কোড আছে?" else "Have an invite code?") },
                        placeholder = { Text("AB12XY") },
                        modifier = Modifier.weight(1f).testTag("manual_ref_code_input")
                    )
                    Button(
                        onClick = { onApplyCode(manualCode) },
                        enabled = !state.isBusy && manualCode.trim().length >= 4,
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                        modifier = Modifier.height(48.dp).testTag("apply_manual_ref_code_btn")
                    ) {
                        Text(if (isBn) "যুক্ত করুন" else "Apply", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Referral Reward Structure Table
        Text(
            text = if (isBn) "📋 রেফারেল পুরস্কার কাঠামো" else "📋 Referral Reward Structure",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.ExtraBold,
            color = ElectricCyan
        )
        val c = state.config
        val rules = listOf(
            (if (isBn) "নতুন Registration" else "New Registration") to "${c.registrationPoints} Pts",
            (if (isBn) "Email Verification" else "Email Verification") to "${c.verificationPoints} Pts",
            (if (isBn) "প্রথম Login" else "First Successful Login") to "${c.firstLoginPoints} Pts",
            (if (isBn) "৫ মিনিট Watch" else "5-Minute Watch Session") to "${c.watchSession5mPoints} Pts",
            (if (isBn) "৩ দিন সক্রিয়" else "3 Days Active") to "${c.activeDay3Points} Pts",
            (if (isBn) "৭ দিন সক্রিয়" else "7 Days Active") to "${c.activeDay7Points} Pts",
            (if (isBn) "বন্ধুর ওয়েলকাম গিফট" else "Friend Welcome Gift") to "+${c.inviteeWelcomePoints} Pts & ${c.inviteeWelcomeAdFreeMinutes / 60}h Ad-Free"
        )
        Surface(
            color = CardSlate,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(12.dp)) {
                rules.forEach { (lbl, pts) ->
                    Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text(lbl, style = MaterialTheme.typography.bodySmall, color = Color.White)
                        Text(pts, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = LiveEmerald)
                    }
                }
            }
        }

        // Referral Milestones
        if (state.milestones.isNotEmpty()) {
            Text(
                text = if (isBn) "🏅 রেফারেল মাইলস্টোন" else "🏅 Referral Milestones & Badges",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                color = ElectricCyan
            )
            state.milestones.forEach { m ->
                Surface(
                    color = CardSlate,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, if (m.claimable) AmberGold else if (m.claimed) LiveEmerald.copy(alpha = 0.5f) else CardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.padding(12.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${m.icon} ${if (isBn) m.titleBn else m.title}", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold, color = Color.White)
                            Text("${m.progress} / ${m.tier} Refs • +${m.bonusPoints} Pts", style = MaterialTheme.typography.labelSmall, color = TextMuted)
                        }
                        if (m.claimable) {
                            Button(
                                onClick = { onClaimMilestone(m.tier) },
                                enabled = !state.isBusy,
                                colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianBg),
                                modifier = Modifier.height(48.dp).testTag("claim_ref_ms_${m.tier}")
                            ) {
                                Text(if (isBn) "নিন" else "Claim", fontWeight = FontWeight.Bold)
                            }
                        } else {
                            Text(
                                text = if (m.claimed) (if (isBn) "✓ অর্জিত" else "✓ Claimed") else "${m.tier} Refs",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (m.claimed) LiveEmerald else TextMuted
                            )
                        }
                    }
                }
            }
        }

        // Invited Friends Funnel
        Text(
            text = if (isBn) "👥 আমন্ত্রিত বন্ধুদের তালিকা" else "👥 Invited Friends Funnel",
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.ExtraBold,
            color = ElectricCyan
        )
        if (state.referredFriends.isEmpty()) {
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = if (isBn) "এখনও কোনো রেফারেল নেই। পয়েন্ট অর্জন শুরু করতে আপনার লিংক শেয়ার করুন!" else "No referrals yet. Share your personal link to start earning points!",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted,
                    modifier = Modifier.padding(14.dp)
                )
            }
        } else {
            state.referredFriends.forEach { friend ->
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
                        Column(modifier = Modifier.weight(1f)) {
                            Text(friend.inviteeMasked, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold, color = Color.White)
                            Text("${friend.status.uppercase()} • ${friend.source}", style = MaterialTheme.typography.labelSmall, color = TextMuted)
                        }
                        Text("+${friend.earnedPoints} Pts", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.ExtraBold, color = LiveEmerald)
                    }
                }
            }
        }
    }
}

private fun copyTextToClipboard(context: Context, label: String, text: String) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
    cm.setPrimaryClip(ClipData.newPlainText(label, text))
}
