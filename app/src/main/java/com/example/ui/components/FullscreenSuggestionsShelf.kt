package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import android.view.TextureView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import com.example.model.Channel
import com.example.player.ChannelPreviewPlayer
import com.example.player.PreviewPlayerState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.TextMuted

private enum class SuggestFilterMode(val label: String) {
    SUGGESTED("Suggested"),
    SAME_GROUP("Same Category"),
    FAVORITES("Favorites"),
    ALL("All")
}

@Composable
fun FullscreenSuggestHandle(
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        color = Color(0xCC0D1321),
        shape = CircleShape,
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f)),
        shadowElevation = 6.dp,
        modifier = modifier
            .size(48.dp)
            .testTag("fs_suggest_handle")
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = Icons.Default.KeyboardArrowUp,
                contentDescription = "Show suggested channels",
                tint = Color.White,
                modifier = Modifier.size(26.dp)
            )
        }
    }
}

@Composable
fun FullscreenSuggestionsShelf(
    visible: Boolean,
    currentChannel: Channel?,
    channels: List<Channel>,
    favoriteNames: Set<String>,
    onSelectChannel: (Channel) -> Unit,
    onDismiss: () -> Unit,
    previewChannel: Channel? = null,
    isPreviewPinned: Boolean = false,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onHoverPreview: (Channel) -> Unit = {},
    onHoverClear: (Channel) -> Unit = {},
    onPinPreview: (Channel) -> Unit = {},
    onClearPreview: () -> Unit = {},
    onTogglePreviewMute: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    var activeFilter by remember { mutableStateOf(SuggestFilterMode.SUGGESTED) }
    var headerDragDelta by remember { mutableFloatStateOf(0f) }

    val rankedChannels = remember(activeFilter, currentChannel, channels, favoriteNames) {
        rankSuggestedChannels(
            pool = channels,
            current = currentChannel,
            favorites = favoriteNames,
            mode = activeFilter
        )
    }

    AnimatedVisibility(
        visible = visible,
        enter = slideInVertically(initialOffsetY = { it }) + fadeIn(),
        exit = slideOutVertically(targetOffsetY = { it }) + fadeOut(),
        modifier = modifier
    ) {
        Surface(
            color = Color.Transparent,
            shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f)),
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xE80A0F1D),
                            Color(0xF8070B14)
                        )
                    ),
                    shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp)
                )
                .testTag("fs_suggest_sheet")
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp)
            ) {
                // Drag / Tap grabber header
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .pointerInput(Unit) {
                            detectVerticalDragGestures(
                                onDragStart = { headerDragDelta = 0f },
                                onVerticalDrag = { _, dragAmount -> headerDragDelta += dragAmount },
                                onDragEnd = {
                                    if (headerDragDelta > 56f) {
                                        onDismiss()
                                    }
                                    headerDragDelta = 0f
                                }
                            )
                        }
                        .padding(top = 6.dp, start = 14.dp, end = 6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterHorizontally)
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(999.dp))
                            .clickable(onClick = onDismiss)
                            .padding(vertical = 4.dp, horizontal = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .width(42.dp)
                                .height(4.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(Color.White.copy(alpha = 0.42f))
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text(
                                text = "Suggested Channels",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Surface(
                                color = ElectricCyan.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(999.dp),
                                border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.4f))
                            ) {
                                Text(
                                    text = "${rankedChannels.size}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = ElectricCyan,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                )
                            }
                        }

                        IconButton(
                            onClick = onDismiss,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("fs_suggest_close")
                        ) {
                            Icon(
                                imageVector = Icons.Default.KeyboardArrowDown,
                                contentDescription = "Hide suggested channels",
                                tint = Color.White,
                                modifier = Modifier.size(26.dp)
                            )
                        }
                    }
                }

                // Filter chips row
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 14.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    SuggestFilterMode.entries.forEach { mode ->
                        val isSelected = activeFilter == mode
                        Box(
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (isSelected) Color.White else Color.White.copy(alpha = 0.1f)
                                )
                                .clickable { activeFilter = mode }
                                .padding(horizontal = 13.dp, vertical = 7.dp)
                                .testTag("fs_suggest_filter_${mode.name.lowercase()}"),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = mode.label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                color = if (isSelected) Color(0xFF0A0F1D) else Color.White
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))

                if (rankedChannels.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(104.dp)
                            .padding(horizontal = 16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = if (activeFilter == SuggestFilterMode.FAVORITES) {
                                "No favorite channels saved yet."
                            } else {
                                "No matching channels available."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextMuted
                        )
                    }
                } else {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 14.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("fs_suggest_row")
                    ) {
                        items(
                            items = rankedChannels,
                            key = { "${it.id}_${it.streamUrl}" }
                        ) { channel ->
                            val isPlaying = currentChannel != null &&
                                currentChannel.streamUrl == channel.streamUrl &&
                                currentChannel.name == channel.name
                            val isFavorite = favoriteNames.contains(channel.name)
                            val isPreviewingThis = !isPlaying && previewChannel != null &&
                                previewChannel.streamUrl == channel.streamUrl &&
                                previewChannel.name == channel.name

                            SuggestedChannelCard(
                                channel = channel,
                                isPlaying = isPlaying,
                                isFavorite = isFavorite,
                                isPreviewing = isPreviewingThis,
                                isPreviewPinned = isPreviewPinned && isPreviewingThis,
                                previewPlayer = if (isPreviewingThis) previewPlayer else null,
                                previewPlayerState = previewPlayerState,
                                onHoverEnter = { onHoverPreview(channel) },
                                onHoverExit = { onHoverClear(channel) },
                                onLongPressPreview = { onPinPreview(channel) },
                                onTogglePreviewMute = onTogglePreviewMute,
                                onClosePreview = onClearPreview,
                                onClick = {
                                    onClearPreview()
                                    onSelectChannel(channel)
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun SuggestedChannelCard(
    channel: Channel,
    isPlaying: Boolean,
    isFavorite: Boolean,
    isPreviewing: Boolean = false,
    isPreviewPinned: Boolean = false,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onHoverEnter: () -> Unit = {},
    onHoverExit: () -> Unit = {},
    onLongPressPreview: () -> Unit = {},
    onTogglePreviewMute: () -> Unit = {},
    onClosePreview: () -> Unit = {},
    onClick: () -> Unit
) {
    val groupLabel = channel.group.ifBlank { if (channel.isMovie) "Movie" else "Live TV" }
    val isLiveVideoVisible = isPreviewing &&
        previewPlayerState.isVideoReady &&
        previewPlayerState.activeUrl == channel.streamUrl
    val monogram = remember(channel.name) {
        channel.name
            .trim()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
            .take(2)
            .joinToString("") { it.first().uppercaseChar().toString() }
            .ifBlank { "TV" }
    }

    Column(
        modifier = Modifier
            .width(198.dp)
            .clip(RoundedCornerShape(12.dp))
            .pointerInput(channel.id, isPlaying) {
                if (isPlaying) return@pointerInput
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        val isMouse = event.changes.any { it.type == PointerType.Mouse }
                        if (!isMouse) continue
                        when (event.type) {
                            PointerEventType.Enter -> onHoverEnter()
                            PointerEventType.Exit -> onHoverExit()
                        }
                    }
                }
            }
            .combinedClickable(
                onClick = onClick,
                onLongClick = { if (!isPlaying) onLongPressPreview() }
            )
            .padding(2.dp)
            .testTag("fs_suggest_card_${channel.id}")
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .clip(RoundedCornerShape(10.dp))
                .background(
                    Brush.linearGradient(
                        colors = if (isPlaying || isPreviewing) {
                            listOf(Color(0xFF1A2844), Color(0xFF0E1729))
                        } else {
                            listOf(Color(0xFF171F30), Color(0xFF0D1320))
                        }
                    )
                )
        ) {
            if (isPreviewing && previewPlayer != null) {
                AndroidView(
                    factory = { ctx ->
                        TextureView(ctx).apply {
                            previewPlayer.attachTextureView(this)
                        }
                    },
                    update = { tv ->
                        previewPlayer.attachTextureView(tv)
                    },
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("fs_suggest_preview_video_${channel.id}")
                )
            }

            val logoAlpha = if (isLiveVideoVisible) 0f else 1f
            if (logoAlpha > 0f) {
                if (channel.logoUrl.isNotBlank()) {
                    AsyncImage(
                        model = channel.logoUrl,
                        contentDescription = channel.name,
                        contentScale = if (channel.isMovie) ContentScale.Crop else ContentScale.Fit,
                        modifier = (if (channel.isMovie) {
                            Modifier.fillMaxSize()
                        } else {
                            Modifier
                                .fillMaxSize(0.76f)
                                .align(Alignment.Center)
                        }).alpha(logoAlpha)
                    )
                } else {
                    Text(
                        text = monogram,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = ElectricCyan.copy(alpha = 0.85f),
                        modifier = Modifier
                            .align(Alignment.Center)
                            .alpha(logoAlpha)
                    )
                }
            }

            if (isPreviewing && previewPlayerState.isBuffering && !isLiveVideoVisible) {
                CircularProgressIndicator(
                    color = ElectricCyan,
                    strokeWidth = 2.dp,
                    modifier = Modifier
                        .size(22.dp)
                        .align(Alignment.Center)
                )
            }

            // Border overlay
            Surface(
                color = Color.Transparent,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(
                    width = if (isPlaying || isPreviewing) 2.dp else 1.dp,
                    color = if (isPlaying || isPreviewing) ElectricCyan else CardBorder.copy(alpha = 0.85f)
                ),
                modifier = Modifier.fillMaxSize()
            ) {}

            // Top-left status pill
            val pillColor = when {
                isPreviewing -> BroadcastCrimson
                isPlaying -> ElectricCyan
                channel.isMovie -> BroadcastCrimson
                else -> LiveEmerald
            }
            val pillText = when {
                isPreviewing -> "PREVIEW"
                isPlaying -> "PLAYING"
                channel.isMovie -> "VOD"
                else -> "LIVE"
            }
            Surface(
                color = if (isPreviewing) BroadcastCrimson.copy(alpha = 0.9f) else Color(0xCC070B14),
                shape = RoundedCornerShape(6.dp),
                border = BorderStroke(1.dp, pillColor.copy(alpha = 0.65f)),
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(6.dp)
            ) {
                Text(
                    text = pillText,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = if (isPreviewing) Color.White else pillColor,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }

            if (isPreviewing) {
                Row(
                    modifier = Modifier.align(Alignment.TopEnd),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onTogglePreviewMute,
                        modifier = Modifier
                            .size(48.dp)
                            .testTag("fs_suggest_preview_mute")
                    ) {
                        Surface(
                            color = Color(0xCC070B14),
                            shape = CircleShape,
                            modifier = Modifier.size(26.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (previewPlayerState.isMuted) {
                                        Icons.AutoMirrored.Filled.VolumeOff
                                    } else {
                                        Icons.AutoMirrored.Filled.VolumeUp
                                    },
                                    contentDescription = if (previewPlayerState.isMuted) "Unmute preview" else "Mute preview",
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                    if (isPreviewPinned) {
                        IconButton(
                            onClick = onClosePreview,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("fs_suggest_preview_close")
                        ) {
                            Surface(
                                color = Color(0xCC070B14),
                                shape = CircleShape,
                                modifier = Modifier.size(26.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.Close,
                                        contentDescription = "Close preview",
                                        tint = Color.White,
                                        modifier = Modifier.size(14.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            } else if (isFavorite) {
                Surface(
                    color = Color(0xCC070B14),
                    shape = CircleShape,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(6.dp)
                        .size(24.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.Star,
                            contentDescription = "Favorite channel",
                            tint = AmberGold,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }

            // Bottom-right category badge (YouTube duration-badge position)
            Surface(
                color = Color(0xD905080F),
                shape = RoundedCornerShape(5.dp),
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(6.dp)
            ) {
                Text(
                    text = groupLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        Text(
            text = channel.name,
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.SemiBold,
            color = if (isPlaying) ElectricCyan else Color.White,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )

        val subtitleParts = buildList {
            add(groupLabel)
            if (channel.tmdbYear.isNotBlank()) add(channel.tmdbYear)
            if (channel.tmdbRating.isNotBlank()) add("★ ${channel.tmdbRating}")
        }
        Text(
            text = subtitleParts.joinToString(" • "),
            style = MaterialTheme.typography.labelSmall,
            color = TextMuted,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

private fun rankSuggestedChannels(
    pool: List<Channel>,
    current: Channel?,
    favorites: Set<String>,
    mode: SuggestFilterMode
): List<Channel> {
    if (pool.isEmpty()) return emptyList()

    val currentIndex = if (current != null) {
        pool.indexOfFirst { it.streamUrl == current.streamUrl && it.name == current.name }
    } else {
        -1
    }
    val currentGroup = current?.group?.lowercase().orEmpty()

    val filtered = when (mode) {
        SuggestFilterMode.SUGGESTED -> pool.filter { ch ->
            current == null || ch.streamUrl != current.streamUrl || ch.name != current.name
        }
        SuggestFilterMode.SAME_GROUP -> {
            if (currentGroup.isBlank()) pool
            else pool.filter { it.group.lowercase() == currentGroup }
        }
        SuggestFilterMode.FAVORITES -> pool.filter { favorites.contains(it.name) }
        SuggestFilterMode.ALL -> pool
    }

    if (mode != SuggestFilterMode.SUGGESTED) {
        return filtered.take(36)
    }

    return filtered
        .mapIndexed { idx, ch ->
            var score = 0
            if (currentGroup.isNotBlank() && ch.group.lowercase() == currentGroup) {
                score += 100
            }
            if (current != null && ch.isMovie == current.isMovie) {
                score += 30
            }
            if (favorites.contains(ch.name)) {
                score += 25
            }
            if (currentIndex >= 0) {
                val dist = (idx - currentIndex + pool.size) % pool.size
                if (dist in 1..8) {
                    score += 45 - (dist * 4)
                }
            }
            ch to score
        }
        .sortedByDescending { it.second }
        .map { it.first }
        .take(36)
}
