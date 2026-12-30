package com.example.ui.components

import android.view.TextureView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.R
import com.example.model.AppSettings
import com.example.model.AspectFitMode
import com.example.model.Channel
import com.example.player.ADMxTVPlayerManager
import com.example.player.ChannelPreviewPlayer
import com.example.player.PlayerRuntimeState
import com.example.player.PreviewPlayerState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextMuted
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun NativePlayerStage(
    playerManager: ADMxTVPlayerManager,
    playerState: PlayerRuntimeState,
    currentChannel: Channel?,
    settings: AppSettings,
    aspectFitMode: AspectFitMode,
    sleepRemainingSec: Int,
    autoSkipCountdown: Int,
    isPinLocked: Boolean,
    pinError: String?,
    isFullscreen: Boolean,
    onUnlockPin: (String) -> Unit,
    onPrevChannel: () -> Unit,
    onNextChannel: () -> Unit,
    onRetry: () -> Unit,
    onCycleAspectFit: () -> Unit,
    onOpenSleepTimer: () -> Unit,
    isChannelNotifyEnabled: Boolean = false,
    onToggleChannelNotify: () -> Unit = {},
    onOpenLiveTranslation: () -> Unit = {},
    onToggleFullscreen: () -> Unit,
    suggestedChannels: List<Channel> = emptyList(),
    favoriteNames: Set<String> = emptySet(),
    isSuggestionsOpen: Boolean = false,
    onSuggestionsOpenChange: (Boolean) -> Unit = {},
    onSelectChannel: (Channel) -> Unit = {},
    previewChannel: Channel? = null,
    isPreviewPinned: Boolean = false,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onHoverPreview: (Channel) -> Unit = {},
    onHoverClear: (Channel) -> Unit = {},
    onPinPreview: (Channel) -> Unit = {},
    onClearPreview: () -> Unit = {},
    onTogglePreviewMute: () -> Unit = {},
    isLiveChatOpen: Boolean = false,
    onLiveChatOpenChange: (Boolean) -> Unit = {},
    liveChatUserId: String? = null,
    liveChatUserName: String? = null,
    liveChatUserPhotoUrl: String? = null,
    onLiveChatSignIn: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    var controlsVisible by remember { mutableStateOf(true) }
    var gestureFlashText by remember { mutableStateOf<String?>(null) }
    var clockText by remember { mutableStateOf("") }
    var pinInput by remember { mutableStateOf("") }
    var dragAccumulated by remember { mutableFloatStateOf(0f) }
    var verticalDragAccumulated by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(controlsVisible, playerState.isPlaying) {
        if (controlsVisible && playerState.isPlaying && !playerState.hasError) {
            delay(4500L)
            controlsVisible = false
        }
    }

    LaunchedEffect(isFullscreen) {
        controlsVisible = true
    }

    LaunchedEffect(gestureFlashText) {
        if (gestureFlashText != null) {
            delay(900L)
            gestureFlashText = null
        }
    }

    LaunchedEffect(settings.showClock) {
        if (settings.showClock) {
            val fmt = SimpleDateFormat("HH:mm", Locale.getDefault())
            while (true) {
                clockText = fmt.format(Date())
                delay(15_000L)
            }
        }
    }

    val stageModifier = if (isFullscreen) {
        modifier.fillMaxSize()
    } else {
        modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9f)
    }

    BoxWithConstraints(
        modifier = stageModifier
            .clipToBounds()
            .background(Color.Black)
            .pointerInput(currentChannel, isPinLocked, isSuggestionsOpen, isLiveChatOpen) {
                detectTapGestures(
                    onTap = {
                        if (!isPinLocked) {
                            if (isLiveChatOpen) {
                                onLiveChatOpenChange(false)
                            } else if (isSuggestionsOpen) {
                                onSuggestionsOpenChange(false)
                            } else {
                                controlsVisible = !controlsVisible
                            }
                        }
                    },
                    onDoubleTap = { offset ->
                        if (isPinLocked || isSuggestionsOpen || isLiveChatOpen) return@detectTapGestures
                        val isLeft = offset.x < size.width / 2f
                        if (currentChannel?.isMovie == true) {
                            val delta = if (isLeft) -10_000L else 10_000L
                            playerManager.seekBy(delta)
                            gestureFlashText = if (isLeft) "-10s" else "+10s"
                        } else {
                            if (isLeft) {
                                onPrevChannel()
                                gestureFlashText = "Prev Channel"
                            } else {
                                onNextChannel()
                                gestureFlashText = "Next Channel"
                            }
                        }
                    }
                )
            }
            .pointerInput(currentChannel, isPinLocked, isSuggestionsOpen, isLiveChatOpen) {
                detectHorizontalDragGestures(
                    onDragStart = { dragAccumulated = 0f },
                    onHorizontalDrag = { _, dragAmount -> dragAccumulated += dragAmount },
                    onDragEnd = {
                        if (!isPinLocked) {
                            if (dragAccumulated < -75f) {
                                if (isSuggestionsOpen) {
                                    onSuggestionsOpenChange(false)
                                }
                                onLiveChatOpenChange(true)
                            } else if (dragAccumulated > 75f) {
                                if (isLiveChatOpen) {
                                    onLiveChatOpenChange(false)
                                } else if (!isSuggestionsOpen && currentChannel?.isMovie != true) {
                                    onPrevChannel()
                                    gestureFlashText = "Prev Channel"
                                }
                            }
                        }
                        dragAccumulated = 0f
                    }
                )
            }
            .pointerInput(isFullscreen, isPinLocked, isSuggestionsOpen, isLiveChatOpen) {
                detectVerticalDragGestures(
                    onDragStart = { verticalDragAccumulated = 0f },
                    onVerticalDrag = { _, dragAmount -> verticalDragAccumulated += dragAmount },
                    onDragEnd = {
                        if (isFullscreen && !isPinLocked && !isLiveChatOpen) {
                            if (verticalDragAccumulated < -75f && !isSuggestionsOpen) {
                                onSuggestionsOpenChange(true)
                            } else if (verticalDragAccumulated > 75f && isSuggestionsOpen) {
                                onSuggestionsOpenChange(false)
                            }
                        }
                        verticalDragAccumulated = 0f
                    }
                )
            }
    ) {
        val videoAspect = remember(playerState.videoWidth, playerState.videoHeight) {
            if (playerState.videoWidth > 0 && playerState.videoHeight > 0) {
                playerState.videoWidth.toFloat() / playerState.videoHeight.toFloat()
            } else {
                16f / 9f
            }
        }
        val containerAspect = if (maxHeight > 0.dp) maxWidth.value / maxHeight.value else 16f / 9f

        val videoModifier = when (aspectFitMode) {
            AspectFitMode.STRETCH -> Modifier.fillMaxSize()
            AspectFitMode.FIT -> {
                if (videoAspect > containerAspect) {
                    Modifier
                        .fillMaxWidth()
                        .aspectRatio(videoAspect)
                        .align(Alignment.Center)
                } else {
                    Modifier
                        .fillMaxSize()
                        .aspectRatio(videoAspect, matchHeightConstraintsFirst = true)
                        .align(Alignment.Center)
                }
            }
            AspectFitMode.ZOOM -> {
                val scale = if (videoAspect > containerAspect) {
                    videoAspect / containerAspect
                } else {
                    containerAspect / videoAspect
                }
                Modifier
                    .fillMaxSize()
                    .graphicsLayer(scaleX = scale, scaleY = scale)
            }
        }

        AndroidView(
            factory = { ctx ->
                TextureView(ctx).also { tv ->
                    playerManager.attachTextureView(tv)
                }
            },
            update = { tv ->
                playerManager.attachTextureView(tv)
            },
            modifier = videoModifier
        )

        // Top gradient + OSD bar
        AnimatedVisibility(
            visible = controlsVisible || playerState.isBuffering || settings.showWatermark || settings.showClock || sleepRemainingSec > 0,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Black.copy(alpha = 0.72f), Color.Transparent)
                        )
                    )
                    .padding(horizontal = 12.dp, vertical = 8.dp)
            ) {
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
                        if (currentChannel != null) {
                            Surface(
                                color = if (currentChannel.isMovie) ElectricCyan.copy(alpha = 0.2f) else BroadcastCrimson,
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = if (currentChannel.isMovie) "VOD" else "LIVE",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (currentChannel.isMovie) ElectricCyan else Color.White,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                            Text(
                                text = currentChannel.name,
                                style = MaterialTheme.typography.titleSmall,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        qualityLabelFor(playerState.videoHeight)?.let { badge ->
                            Surface(
                                color = Color.White.copy(alpha = 0.14f),
                                shape = RoundedCornerShape(4.dp)
                            ) {
                                Text(
                                    text = badge,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                    modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                )
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        if (sleepRemainingSec > 0) {
                            Surface(
                                color = BroadcastCrimson.copy(alpha = 0.85f),
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = formatDurationSec(sleepRemainingSec),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                        if (settings.showClock && clockText.isNotBlank()) {
                            Surface(
                                color = Color.Black.copy(alpha = 0.55f),
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = clockText,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                        if (settings.showWatermark) {
                            Text(
                                text = "ADMxTV",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    letterSpacing = 1.2.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = Color.White.copy(alpha = 0.45f)
                            )
                        }
                    }
                }
            }
        }

        // Gesture flash indicator
        if (gestureFlashText != null) {
            Surface(
                color = Color.Black.copy(alpha = 0.72f),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.align(Alignment.Center)
            ) {
                Text(
                    text = gestureFlashText.orEmpty(),
                    style = MaterialTheme.typography.titleMedium,
                    color = ElectricCyan,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                )
            }
        }

        // Buffering indicator
        if (playerState.isBuffering && !playerState.hasError && !isPinLocked) {
            Surface(
                color = ObsidianBg.copy(alpha = 0.85f),
                shape = RoundedCornerShape(999.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.align(Alignment.Center)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = BroadcastCrimson
                    )
                    Text(
                        text = "Buffering stream...",
                        style = MaterialTheme.typography.labelMedium,
                        color = Color.White
                    )
                }
            }
        }

        // Stream Error Overlay
        if (playerState.hasError && !isPinLocked) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(ObsidianBg.copy(alpha = 0.9f))
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = Icons.Default.ErrorOutline,
                    contentDescription = "Stream error",
                    tint = BroadcastCrimson,
                    modifier = Modifier.size(34.dp)
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Stream Unavailable",
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White
                )
                Text(
                    text = if (autoSkipCountdown > 0) {
                        "Switching to next channel in ${autoSkipCountdown}s..."
                    } else {
                        playerState.errorMessage ?: "The broadcast feed is temporarily offline or unreachable."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
                Spacer(modifier = Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = onRetry,
                        colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson),
                        modifier = Modifier.testTag("retry_stream_button")
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Retry")
                    }
                    OutlinedButton(
                        onClick = onNextChannel,
                        border = BorderStroke(1.dp, CardBorder),
                        modifier = Modifier.testTag("next_channel_error_button")
                    ) {
                        Icon(Icons.Default.SkipNext, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Next Channel", color = Color.White)
                    }
                }
            }
        }

        // Parental PIN Lock Overlay
        if (isPinLocked) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(ObsidianBg.copy(alpha = 0.96f))
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Lock,
                    contentDescription = "Locked",
                    tint = BroadcastCrimson,
                    modifier = Modifier.size(30.dp)
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Parental Lock Active",
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White
                )
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = pinInput,
                        onValueChange = { if (it.length <= 4 && it.all { ch -> ch.isDigit() }) pinInput = it },
                        placeholder = { Text("4-digit PIN") },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.NumberPassword,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(onDone = { onUnlockPin(pinInput) }),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = CardBorder,
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White
                        ),
                        modifier = Modifier
                            .width(140.dp)
                            .testTag("pin_input")
                    )
                    Button(
                        onClick = { onUnlockPin(pinInput) },
                        colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson),
                        modifier = Modifier.testTag("pin_unlock_button")
                    ) {
                        Text("Unlock")
                    }
                }
                if (pinError != null) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = pinError,
                        style = MaterialTheme.typography.bodySmall,
                        color = BroadcastCrimson
                    )
                }
            }
        }

        // Bottom Playback & AI Controls Bar
        AnimatedVisibility(
            visible = controlsVisible && !isPinLocked && !isSuggestionsOpen && !isLiveChatOpen,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.BottomCenter)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, Color.Black.copy(alpha = 0.88f))
                        )
                    )
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                if (currentChannel?.isMovie == true && playerState.durationMs > 0L) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = formatDurationMs(playerState.currentPositionMs),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White
                        )
                        Slider(
                            value = playerState.currentPositionMs.toFloat().coerceIn(0f, playerState.durationMs.toFloat()),
                            onValueChange = { playerManager.seekTo(it.toLong()) },
                            valueRange = 0f..playerState.durationMs.toFloat().coerceAtLeast(1f),
                            colors = SliderDefaults.colors(
                                thumbColor = BroadcastCrimson,
                                activeTrackColor = BroadcastCrimson,
                                inactiveTrackColor = Color.White.copy(alpha = 0.25f)
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(26.dp)
                                .padding(horizontal = 6.dp)
                        )
                        Text(
                            text = formatDurationMs(playerState.durationMs),
                            style = MaterialTheme.typography.labelSmall,
                            color = TextMuted
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = onPrevChannel,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("prev_channel_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.SkipPrevious,
                                contentDescription = "Previous channel",
                                tint = Color.White
                            )
                        }
                        IconButton(
                            onClick = { playerManager.togglePlayPause() },
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("play_pause_button")
                        ) {
                            Icon(
                                imageVector = if (playerState.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (playerState.isPlaying) "Pause" else "Play",
                                tint = Color.White
                            )
                        }
                        IconButton(
                            onClick = onNextChannel,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("next_channel_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.SkipNext,
                                contentDescription = "Next channel",
                                tint = Color.White
                            )
                        }
                        IconButton(
                            onClick = onRetry,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("reload_stream_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Reload stream",
                                tint = Color.White
                            )
                        }
                        if (currentChannel?.isMovie != true) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(start = 2.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(LiveEmerald)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "LIVE",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = LiveEmerald
                                )
                            }
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (currentChannel?.isMovie == true) {
                            val speeds = listOf(1.0f, 1.25f, 1.5f, 2.0f, 0.75f)
                            IconButton(
                                onClick = {
                                    val idx = speeds.indexOf(playerState.playbackSpeed)
                                    val next = speeds[(idx + 1) % speeds.size]
                                    playerManager.setPlaybackSpeed(next)
                                },
                                modifier = Modifier.size(48.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Speed,
                                    contentDescription = "Playback speed ${playerState.playbackSpeed}x",
                                    tint = ElectricCyan
                                )
                            }
                        }

                        // Gemini Live Voice Translate CTA
                        Surface(
                            color = LiveEmerald.copy(alpha = 0.16f),
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, LiveEmerald.copy(alpha = 0.45f)),
                            modifier = Modifier
                                .height(34.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .clickable(onClick = onOpenLiveTranslation)
                                .testTag("live_translate_button")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 9.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Translate,
                                    contentDescription = "Live voice translation",
                                    tint = LiveEmerald,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "Translate",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = LiveEmerald
                                )
                            }
                        }

                        Spacer(modifier = Modifier.width(6.dp))

                        // Per-Channel Notification Subscription Toggle (replaces Analyze CTA)
                        Surface(
                            color = if (isChannelNotifyEnabled) {
                                AmberGold.copy(alpha = 0.22f)
                            } else {
                                ElectricCyan.copy(alpha = 0.14f)
                            },
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(
                                1.dp,
                                if (isChannelNotifyEnabled) {
                                    AmberGold.copy(alpha = 0.8f)
                                } else {
                                    ElectricCyan.copy(alpha = 0.45f)
                                }
                            ),
                            modifier = Modifier
                                .height(34.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .clickable(enabled = currentChannel != null, onClick = onToggleChannelNotify)
                                .testTag("channel_notify_button")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 10.dp)
                            ) {
                                Icon(
                                    imageVector = if (isChannelNotifyEnabled) {
                                        Icons.Default.NotificationsActive
                                    } else {
                                        Icons.Default.Notifications
                                    },
                                    contentDescription = if (isChannelNotifyEnabled) {
                                        "Disable notifications for this channel"
                                    } else {
                                        "Enable notifications for this channel"
                                    },
                                    tint = if (isChannelNotifyEnabled) AmberGold else ElectricCyan,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = stringResource(
                                        if (isChannelNotifyEnabled) R.string.notify_active_label else R.string.notify_label
                                    ),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = if (isChannelNotifyEnabled) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isChannelNotifyEnabled) AmberGold else ElectricCyan
                                )
                            }
                        }

                        IconButton(
                            onClick = onCycleAspectFit,
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.AspectRatio,
                                contentDescription = "Aspect mode ${aspectFitMode.label}",
                                tint = Color.White
                            )
                        }

                        IconButton(
                            onClick = { playerManager.toggleMute() },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(
                                imageVector = if (playerState.isMuted) Icons.AutoMirrored.Filled.VolumeOff else Icons.AutoMirrored.Filled.VolumeUp,
                                contentDescription = if (playerState.isMuted) "Unmute" else "Mute",
                                tint = if (playerState.isMuted) BroadcastCrimson else Color.White
                            )
                        }

                        IconButton(
                            onClick = onOpenSleepTimer,
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Bedtime,
                                contentDescription = "Sleep timer",
                                tint = if (sleepRemainingSec > 0) ElectricCyan else Color.White
                            )
                        }

                        IconButton(
                            onClick = onToggleFullscreen,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("fullscreen_button")
                        ) {
                            Icon(
                                imageVector = if (isFullscreen) Icons.Default.FullscreenExit else Icons.Default.Fullscreen,
                                contentDescription = if (isFullscreen) "Exit fullscreen" else "Fullscreen",
                                tint = Color.White
                            )
                        }
                    }
                }
            }
        }

        // YouTube-style circular chevron-up handle in fullscreen
        AnimatedVisibility(
            visible = isFullscreen && !isPinLocked && !isSuggestionsOpen && !isLiveChatOpen,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = if (controlsVisible) 66.dp else 14.dp)
        ) {
            FullscreenSuggestHandle(
                onClick = { onSuggestionsOpenChange(true) }
            )
        }

        // Right-edge compact Live Chat tab (auto-hides after inactivity; swipe right-to-left anytime)
        AnimatedVisibility(
            visible = !isPinLocked && !isLiveChatOpen && !isSuggestionsOpen && controlsVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .padding(vertical = 8.dp)
        ) {
            LiveChatEdgeTab(
                onClick = {
                    if (isSuggestionsOpen) onSuggestionsOpenChange(false)
                    onLiveChatOpenChange(true)
                }
            )
        }

        // Fullscreen Suggested Channels Shelf
        if (isFullscreen && !isPinLocked) {
            FullscreenSuggestionsShelf(
                visible = isSuggestionsOpen,
                currentChannel = currentChannel,
                channels = suggestedChannels,
                favoriteNames = favoriteNames,
                onSelectChannel = { channel ->
                    onSelectChannel(channel)
                },
                onDismiss = {
                    onClearPreview()
                    onSuggestionsOpenChange(false)
                },
                previewChannel = previewChannel,
                isPreviewPinned = isPreviewPinned,
                previewPlayer = previewPlayer,
                previewPlayerState = previewPlayerState,
                onHoverPreview = onHoverPreview,
                onHoverClear = onHoverClear,
                onPinPreview = onPinPreview,
                onClearPreview = onClearPreview,
                onTogglePreviewMute = onTogglePreviewMute,
                modifier = Modifier.align(Alignment.BottomCenter)
            )
        }

        // Real-time Live Chat Overlay (slides in from right edge)
        LiveChatOverlay(
            visible = isLiveChatOpen && !isPinLocked,
            channel = currentChannel,
            currentUserId = liveChatUserId,
            currentUserName = liveChatUserName,
            currentUserPhotoUrl = liveChatUserPhotoUrl,
            onSignInClick = onLiveChatSignIn,
            onDismiss = { onLiveChatOpenChange(false) },
            modifier = Modifier.align(Alignment.CenterEnd)
        )
    }
}

private fun qualityLabelFor(videoHeight: Int): String? = when {
    videoHeight >= 2160 -> "4K"
    videoHeight >= 1080 -> "FHD"
    videoHeight >= 720 -> "HD"
    videoHeight > 0 -> "SD"
    else -> null
}

private fun formatDurationSec(totalSec: Int): String {
    val m = totalSec / 60
    val s = totalSec % 60
    return String.format(Locale.US, "%d:%02d", m, s)
}

private fun formatDurationMs(ms: Long): String {
    val totalSec = (ms / 1000L).toInt().coerceAtLeast(0)
    val h = totalSec / 3600
    val m = (totalSec % 3600) / 60
    val s = totalSec % 60
    return if (h > 0) {
        String.format(Locale.US, "%d:%02d:%02d", h, m, s)
    } else {
        String.format(Locale.US, "%d:%02d", m, s)
    }
}
