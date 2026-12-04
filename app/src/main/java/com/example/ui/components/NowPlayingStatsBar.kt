package com.example.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import com.example.R
import com.example.data.ChannelStatsUtils
import com.example.model.Channel
import com.example.model.ChannelStatsUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextDim
import com.example.ui.theme.TextMuted

@Composable
fun NowPlayingBroadcastBar(
    currentChannel: Channel?,
    channelCount: Int,
    statsState: ChannelStatsUiState,
    isPopoverOpen: Boolean,
    onTogglePopover: () -> Unit,
    onDismissPopover: () -> Unit,
    modifier: Modifier = Modifier
) {
    val pulseTransition = rememberInfiniteTransition(label = "live_viewer_pulse")
    val pulseAlpha by pulseTransition.animateFloat(
        initialValue = 0.45f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 750, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse_alpha"
    )
    val density = LocalDensity.current
    val popupOffset = with(density) {
        IntOffset(x = -12.dp.roundToPx(), y = 44.dp.roundToPx())
    }

    Box(modifier = modifier.fillMaxWidth()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0A0E17))
                .border(1.dp, CardBorder)
                .padding(horizontal = 10.dp, vertical = 5.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(
                            if (currentChannel != null) BroadcastCrimson else TextDim
                        )
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = currentChannel?.let { "${it.name} • ${it.group}" }
                        ?: "ADMxTV • Global Live TV & Movies",
                    style = MaterialTheme.typography.labelSmall,
                    color = if (currentChannel != null) Color.White else TextMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.width(6.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (currentChannel != null) {
                    ViewerStatsPill(
                        statsState = statsState,
                        pulseAlpha = pulseAlpha,
                        isPopoverOpen = isPopoverOpen,
                        onClick = onTogglePopover
                    )
                }

                Text(
                    text = "$channelCount ch",
                    style = MaterialTheme.typography.labelSmall,
                    color = ElectricCyan
                )
            }
        }

        if (isPopoverOpen && currentChannel != null) {
            Popup(
                alignment = Alignment.TopEnd,
                offset = popupOffset,
                onDismissRequest = onDismissPopover,
                properties = PopupProperties(
                    focusable = true,
                    dismissOnBackPress = true,
                    dismissOnClickOutside = true
                )
            ) {
                ViewerStatsPopoverCard(
                    channel = currentChannel,
                    statsState = statsState,
                    pulseAlpha = pulseAlpha,
                    onDismiss = onDismissPopover
                )
            }
        }
    }
}

@Composable
private fun ViewerStatsPill(
    statsState: ChannelStatsUiState,
    pulseAlpha: Float,
    isPopoverOpen: Boolean,
    onClick: () -> Unit
) {
    val isLive = statsState is ChannelStatsUiState.Live
    val isUnavailable = statsState is ChannelStatsUiState.Unavailable
    val borderColor = when {
        isPopoverOpen -> ElectricCyan
        isLive -> LiveEmerald.copy(alpha = 0.5f)
        else -> CardBorder
    }

    Surface(
        color = if (isPopoverOpen) ElectricCyan.copy(alpha = 0.16f) else CardSlate,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(999.dp))
            .clickable(onClick = onClick)
            .testTag("now_playing_stats_pill")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            modifier = Modifier
                .heightIn(min = 32.dp)
                .padding(horizontal = 10.dp, vertical = 4.dp)
        ) {
            when (statsState) {
                is ChannelStatsUiState.Loading -> {
                    CircularProgressIndicator(
                        color = ElectricCyan,
                        strokeWidth = 1.5.dp,
                        modifier = Modifier.size(11.dp)
                    )
                    Text(
                        text = "Syncing...",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                }

                is ChannelStatsUiState.Live -> {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .alpha(pulseAlpha)
                            .clip(CircleShape)
                            .background(LiveEmerald)
                    )
                    AnimatedContent(
                        targetState = Pair(statsState.activeViewers, statsState.totalViews),
                        transitionSpec = {
                            fadeIn(tween(180)) togetherWith fadeOut(tween(150))
                        },
                        label = "viewer_count_transition"
                    ) { (active, total) ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = ChannelStatsUtils.formatCompactCount(active),
                                style = MaterialTheme.typography.labelSmall,
                                color = LiveEmerald,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "Watching",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White
                            )
                            Text(
                                text = "•",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextDim
                            )
                            Text(
                                text = "${ChannelStatsUtils.formatCompactCount(total)} Views",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricCyan
                            )
                        }
                    }
                }

                is ChannelStatsUiState.Unavailable -> {
                    Icon(
                        imageVector = Icons.Default.CloudOff,
                        contentDescription = "Viewer telemetry offline",
                        tint = TextMuted,
                        modifier = Modifier.size(12.dp)
                    )
                    Text(
                        text = "Stats Offline",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                }

                ChannelStatsUiState.Idle -> {
                    Icon(
                        imageVector = Icons.Default.Visibility,
                        contentDescription = "Viewer telemetry",
                        tint = TextMuted,
                        modifier = Modifier.size(12.dp)
                    )
                    Text(
                        text = "Viewers",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                }
            }

            Icon(
                imageVector = Icons.Default.ExpandMore,
                contentDescription = if (isPopoverOpen) "Hide viewer details" else "Show viewer details",
                tint = if (isUnavailable) TextDim else ElectricCyan,
                modifier = Modifier.size(14.dp)
            )
        }
    }
}

@Composable
private fun ViewerStatsPopoverCard(
    channel: Channel,
    statsState: ChannelStatsUiState,
    pulseAlpha: Float,
    onDismiss: () -> Unit
) {
    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.45f)),
        shadowElevation = 14.dp,
        modifier = Modifier
            .widthIn(min = 280.dp, max = 340.dp)
            .testTag("viewer_stats_popover")
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .alpha(pulseAlpha)
                                .clip(CircleShape)
                                .background(
                                    if (statsState is ChannelStatsUiState.Live) LiveEmerald else TextDim
                                )
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.audience_telemetry_title).uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            color = ElectricCyan,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = channel.name,
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier
                        .size(40.dp)
                        .testTag("close_viewer_stats_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Close viewer statistics",
                        tint = TextMuted,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            when (statsState) {
                is ChannelStatsUiState.Live -> {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        TelemetryMetricBox(
                            label = stringResource(R.string.watching_now_label),
                            value = ChannelStatsUtils.formatCompactCount(statsState.activeViewers),
                            accent = LiveEmerald,
                            modifier = Modifier.weight(1f)
                        )
                        TelemetryMetricBox(
                            label = stringResource(R.string.total_views_label),
                            value = ChannelStatsUtils.formatCompactCount(statsState.totalViews),
                            accent = ElectricCyan,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        TelemetryMetricBox(
                            label = stringResource(R.string.peak_viewers_label),
                            value = ChannelStatsUtils.formatCompactCount(statsState.peakViewers),
                            accent = AmberGold,
                            modifier = Modifier.weight(1f)
                        )
                        TelemetryMetricBox(
                            label = "Stream Format",
                            value = if (statsState.mediaType == "movie") "VOD" else "LIVE",
                            accent = if (statsState.mediaType == "movie") AmberGold else BroadcastCrimson,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Surface(
                        color = ElevatedSlate,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, CardBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(10.dp)) {
                            Text(
                                text = "ACTIVE PLATFORMS",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted
                            )
                            Spacer(modifier = Modifier.height(6.dp))

                            val totalPlatforms = (
                                statsState.androidViewers +
                                    statsState.webViewers +
                                    statsState.desktopViewers
                                ).coerceAtLeast(1L)

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(ObsidianBg)
                            ) {
                                val androidWeight = (statsState.androidViewers.toFloat() / totalPlatforms).coerceAtLeast(0.02f)
                                val webWeight = (statsState.webViewers.toFloat() / totalPlatforms).coerceAtLeast(0.02f)
                                val desktopWeight = (statsState.desktopViewers.toFloat() / totalPlatforms).coerceAtLeast(0.02f)
                                Box(
                                    modifier = Modifier
                                        .weight(androidWeight)
                                        .fillMaxHeight()
                                        .background(LiveEmerald)
                                )
                                Box(
                                    modifier = Modifier
                                        .weight(webWeight)
                                        .fillMaxHeight()
                                        .background(ElectricCyan)
                                )
                                Box(
                                    modifier = Modifier
                                        .weight(desktopWeight)
                                        .fillMaxHeight()
                                        .background(AmberGold)
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                PlatformCountChip(
                                    icon = Icons.Default.PhoneAndroid,
                                    label = "Android",
                                    count = statsState.androidViewers,
                                    tint = LiveEmerald
                                )
                                PlatformCountChip(
                                    icon = Icons.Default.Public,
                                    label = "Web",
                                    count = statsState.webViewers,
                                    tint = ElectricCyan
                                )
                                PlatformCountChip(
                                    icon = Icons.Default.Tv,
                                    label = "Desktop",
                                    count = statsState.desktopViewers,
                                    tint = AmberGold
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CloudDone,
                            contentDescription = "Real-time Firestore sync",
                            tint = LiveEmerald,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = "Real-time Firestore Audience Sync",
                            style = MaterialTheme.typography.labelSmall,
                            color = LiveEmerald
                        )
                    }
                }

                is ChannelStatsUiState.Loading -> {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.padding(vertical = 10.dp)
                    ) {
                        CircularProgressIndicator(
                            color = ElectricCyan,
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Connecting to real-time viewer telemetry...",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                }

                is ChannelStatsUiState.Unavailable -> {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(ElevatedSlate)
                            .padding(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CloudOff,
                            contentDescription = "Telemetry unavailable",
                            tint = TextMuted,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = statsState.reason,
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                }

                ChannelStatsUiState.Idle -> {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(vertical = 8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.TrendingUp,
                            contentDescription = null,
                            tint = ElectricCyan,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Select a channel to stream live viewer stats.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun TelemetryMetricBox(
    label: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = ElevatedSlate,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, CardBorder),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            Text(
                text = label.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = TextDim,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium,
                color = accent,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
private fun PlatformCountChip(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    count: Long,
    tint: Color
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = tint,
            modifier = Modifier.size(13.dp)
        )
        Text(
            text = "$label ${ChannelStatsUtils.formatCompactCount(count)}",
            style = MaterialTheme.typography.labelSmall,
            color = Color.White
        )
    }
}
