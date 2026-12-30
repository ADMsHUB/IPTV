package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.LiveChatMessage
import com.example.data.LiveChatRepository
import com.example.data.LiveChatXpEntry
import com.example.model.Channel
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.TextMuted
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Locale

@Composable
fun LiveChatEdgeTab(
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        color = Color(0x880B1224),
        shape = RoundedCornerShape(topStart = 999.dp, bottomStart = 999.dp),
        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.42f)),
        shadowElevation = 4.dp,
        modifier = modifier
            .height(48.dp)
            .testTag("live_chat_edge_tab")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            modifier = Modifier.padding(start = 12.dp, end = 10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(LiveEmerald)
            )
            Icon(
                imageVector = Icons.Default.ChatBubbleOutline,
                contentDescription = "Open live chat",
                tint = Color.White,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = "Chat",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
        }
    }
}

@Composable
fun LiveChatOverlay(
    visible: Boolean,
    channel: Channel?,
    currentUserId: String?,
    currentUserName: String?,
    currentUserPhotoUrl: String?,
    onSignInClick: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val repository = remember(context) { LiveChatRepository(context) }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    var messages by remember { mutableStateOf<List<LiveChatMessage>>(emptyList()) }
    var leaderboard by remember { mutableStateOf<List<LiveChatXpEntry>>(emptyList()) }
    var showLeaderboard by remember { mutableStateOf(false) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var draftText by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }
    var xpFlashText by remember { mutableStateOf<String?>(null) }
    var dragRightAccumulated by remember { mutableFloatStateOf(0f) }

    val rankByUserId = remember(leaderboard) {
        leaderboard.mapIndexed { idx, entry -> entry.userId to (idx + 1) }.toMap()
    }
    val myXp = remember(leaderboard, currentUserId) {
        if (currentUserId.isNullOrBlank()) 0L
        else leaderboard.firstOrNull { it.userId == currentUserId }?.xp ?: 0L
    }

    LaunchedEffect(xpFlashText) {
        if (xpFlashText != null) {
            delay(1500L)
            xpFlashText = null
        }
    }

    LaunchedEffect(visible, channel?.streamUrl, channel?.name) {
        if (!visible || channel == null) return@LaunchedEffect
        errorMessage = null
        if (!repository.isConfigured) {
            messages = emptyList()
            leaderboard = emptyList()
            errorMessage = "Live Chat is unavailable right now."
            return@LaunchedEffect
        }
        isLoading = true
        launch {
            repository.observeLeaderboard(channel)
                .catch { err ->
                    if (err is CancellationException) throw err
                }
                .collect { entries ->
                    leaderboard = entries
                }
        }
        repository.observeMessages(channel)
            .catch { err ->
                if (err is CancellationException) throw err
                isLoading = false
                errorMessage = "Couldn't load chat messages."
            }
            .collect { list ->
                isLoading = false
                messages = list
                if (list.isNotEmpty() && !showLeaderboard) {
                    listState.animateScrollToItem(list.lastIndex)
                }
            }
    }

    val sendAction: () -> Unit = {
        val targetChannel = channel
        val uid = currentUserId
        val text = draftText.trim()
        if (targetChannel != null && !uid.isNullOrBlank() && text.isNotEmpty() && !isSending) {
            isSending = true
            errorMessage = null
            scope.launch {
                val res = repository.sendMessage(
                    channel = targetChannel,
                    userId = uid,
                    senderName = currentUserName?.ifBlank { "Viewer" } ?: "Viewer",
                    senderPhotoUrl = currentUserPhotoUrl,
                    rawText = text
                )
                isSending = false
                res.onSuccess { xpEarned ->
                    draftText = ""
                    if (xpEarned > 0) {
                        xpFlashText = "+${xpEarned} XP"
                    }
                }.onFailure { err ->
                    errorMessage = err.message ?: "Failed to send message."
                }
            }
        }
    }

    AnimatedVisibility(
        visible = visible,
        enter = slideInHorizontally(initialOffsetX = { it }) + fadeIn(),
        exit = slideOutHorizontally(targetOffsetX = { it }) + fadeOut(),
        modifier = modifier
    ) {
        Surface(
            color = Color.Transparent,
            shape = RoundedCornerShape(topStart = 20.dp, bottomStart = 20.dp),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.12f)),
            modifier = Modifier
                .fillMaxHeight()
                .widthIn(min = 260.dp, max = 340.dp)
                .fillMaxWidth(0.84f)
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color(0x47050A18),
                            Color(0x73050A18)
                        )
                    ),
                    shape = RoundedCornerShape(topStart = 20.dp, bottomStart = 20.dp)
                )
                .pointerInput(Unit) {
                    detectHorizontalDragGestures(
                        onDragStart = { dragRightAccumulated = 0f },
                        onHorizontalDrag = { _, dragAmount -> dragRightAccumulated += dragAmount },
                        onDragEnd = {
                            if (dragRightAccumulated > 72f) {
                                onDismiss()
                            }
                            dragRightAccumulated = 0f
                        }
                    )
                }
                .imePadding()
                .testTag("live_chat_overlay")
        ) {
            val readableShadow = remember {
                Shadow(
                    color = Color.Black.copy(alpha = 0.9f),
                    offset = Offset(0f, 1.5f),
                    blurRadius = 4f
                )
            }
            Column(modifier = Modifier.fillMaxSize()) {
                // Header
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0x3D050A18))
                        .padding(start = 14.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(LiveEmerald)
                            )
                            Text(
                                text = if (showLeaderboard) "Top Chatters" else "Live Chat",
                                style = MaterialTheme.typography.titleSmall.copy(shadow = readableShadow),
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Surface(
                                color = ElectricCyan.copy(alpha = 0.22f),
                                shape = RoundedCornerShape(999.dp)
                            ) {
                                Text(
                                    text = if (showLeaderboard) "${leaderboard.size}" else "${messages.size}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                )
                            }
                        }
                        Text(
                            text = xpFlashText ?: (channel?.name ?: "Select a channel"),
                            style = MaterialTheme.typography.labelSmall.copy(shadow = readableShadow),
                            color = if (xpFlashText != null) Color(0xFFFFD54F) else Color.White.copy(alpha = 0.8f),
                            fontWeight = if (xpFlashText != null) FontWeight.Bold else FontWeight.Normal,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    // YouTube-style clickable XP pill (opens Top Chatters leaderboard)
                    Surface(
                        onClick = { showLeaderboard = !showLeaderboard },
                        color = if (showLeaderboard) Color(0xFFE11D48).copy(alpha = 0.85f) else Color(0x66000000),
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(
                            1.dp,
                            if (showLeaderboard) Color(0xFFFF6B8A) else Color.White.copy(alpha = 0.24f)
                        ),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .padding(end = 2.dp)
                            .testTag("live_chat_xp_pill")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = if (showLeaderboard) Icons.AutoMirrored.Filled.ArrowBack else Icons.Default.WorkspacePremium,
                                contentDescription = if (showLeaderboard) "Back to chat" else "View XP leaderboard",
                                tint = if (showLeaderboard) Color.White else Color(0xFFFFD54F),
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = if (showLeaderboard) "Chat" else "${myXp}XP",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }
                    }

                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .size(48.dp)
                            .testTag("live_chat_close_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close live chat",
                            tint = Color.White
                        )
                    }
                }

                // Messages Feed OR Top Chatters XP Leaderboard
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    when {
                        showLeaderboard -> {
                            LiveChatLeaderboardView(
                                entries = leaderboard,
                                currentUserId = currentUserId,
                                textShadow = readableShadow
                            )
                        }
                        isLoading && messages.isEmpty() -> {
                            CircularProgressIndicator(
                                color = ElectricCyan,
                                strokeWidth = 2.dp,
                                modifier = Modifier
                                    .size(28.dp)
                                    .align(Alignment.Center)
                            )
                        }
                        messages.isEmpty() -> {
                            Column(
                                modifier = Modifier
                                    .align(Alignment.Center)
                                    .padding(horizontal = 20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.ChatBubbleOutline,
                                    contentDescription = null,
                                    tint = ElectricCyan.copy(alpha = 0.6f),
                                    modifier = Modifier.size(30.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "No messages yet. Say hello to earn +5 XP!",
                                    style = MaterialTheme.typography.bodySmall.copy(shadow = readableShadow),
                                    color = Color.White.copy(alpha = 0.85f)
                                )
                            }
                        }
                        else -> {
                            LazyColumn(
                                state = listState,
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier
                                    .fillMaxSize()
                                    .testTag("live_chat_messages_list")
                            ) {
                                items(
                                    items = messages,
                                    key = { it.id.ifBlank { "${it.userId}_${it.text.hashCode()}" } }
                                ) { msg ->
                                    val isMine = !currentUserId.isNullOrBlank() && msg.userId == currentUserId
                                    val rank = rankByUserId[msg.userId]?.takeIf { it <= 3 }
                                    LiveChatMessageRow(
                                        message = msg,
                                        isMine = isMine,
                                        rank = rank,
                                        onDelete = {
                                            val target = channel ?: return@LiveChatMessageRow
                                            scope.launch {
                                                repository.deleteMessage(target, msg.id).onFailure {
                                                    errorMessage = "Could not delete message."
                                                }
                                            }
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                if (!errorMessage.isNullOrBlank()) {
                    Text(
                        text = errorMessage.orEmpty(),
                        style = MaterialTheme.typography.labelSmall,
                        color = BroadcastCrimson,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                    )
                }

                // Composer or Sign-In Gate
                Surface(
                    color = Color(0x4A050A18),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.10f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    if (currentUserId.isNullOrBlank()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Sign in to chat live",
                                style = MaterialTheme.typography.bodySmall,
                                color = Color.White,
                                modifier = Modifier.weight(1f)
                            )
                            Button(
                                onClick = onSignInClick,
                                colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("live_chat_signin_button")
                            ) {
                                Text(
                                    text = "Sign in",
                                    color = Color(0xFF06101F),
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    } else {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(start = 10.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = draftText,
                                onValueChange = { draftText = it.take(LiveChatRepository.MAX_TEXT_LENGTH) },
                                placeholder = {
                                    Text(
                                        text = "Say something...",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextMuted
                                    )
                                },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                                keyboardActions = KeyboardActions(onSend = { sendAction() }),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedContainerColor = Color(0x52000000),
                                    unfocusedContainerColor = Color(0x3D000000),
                                    focusedBorderColor = ElectricCyan.copy(alpha = 0.85f),
                                    unfocusedBorderColor = Color.White.copy(alpha = 0.25f),
                                    cursorColor = ElectricCyan
                                ),
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("live_chat_input")
                            )
                            IconButton(
                                onClick = sendAction,
                                enabled = draftText.isNotBlank() && !isSending,
                                modifier = Modifier
                                    .size(48.dp)
                                    .testTag("live_chat_send_button")
                            ) {
                                if (isSending) {
                                    CircularProgressIndicator(
                                        color = ElectricCyan,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(18.dp)
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.Send,
                                        contentDescription = "Send message",
                                        tint = if (draftText.isNotBlank()) ElectricCyan else TextMuted
                                    )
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
private fun LiveChatLeaderboardView(
    entries: List<LiveChatXpEntry>,
    currentUserId: String?,
    textShadow: Shadow
) {
    if (entries.isEmpty()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = Icons.Default.EmojiEvents,
                contentDescription = null,
                tint = Color(0xFFFFD54F),
                modifier = Modifier.size(34.dp)
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "No XP earned in this room yet.\nSend a message for +5 XP (+10 XP for 25+ chars)!",
                style = MaterialTheme.typography.bodySmall.copy(shadow = textShadow),
                color = Color.White.copy(alpha = 0.85f)
            )
        }
        return
    }

    LazyColumn(
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .fillMaxSize()
            .testTag("live_chat_leaderboard_list")
    ) {
        items(
            items = entries.mapIndexed { idx, e -> idx + 1 to e },
            key = { (_, e) -> e.userId }
        ) { (rank, entry) ->
            val isMine = !currentUserId.isNullOrBlank() && entry.userId == currentUserId
            val level = LiveChatRepository.levelForXp(entry.xp)
            val badgeBg = when (rank) {
                1 -> Color(0xFFE11D48)
                2 -> Color(0xFF0891B2)
                3 -> Color(0xFFD97706)
                else -> Color(0x55334155)
            }
            val initial = entry.displayName.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "V"
            Surface(
                color = if (isMine) Color(0x59042C36) else Color(0x4D000000),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(
                    1.dp,
                    if (isMine) ElectricCyan.copy(alpha = 0.45f) else Color.White.copy(alpha = 0.12f)
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 7.dp)
                ) {
                    Surface(
                        color = badgeBg,
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                        ) {
                            if (rank <= 3) {
                                Icon(
                                    imageVector = Icons.Default.WorkspacePremium,
                                    contentDescription = "Rank $rank",
                                    tint = Color.White,
                                    modifier = Modifier.size(12.dp)
                                )
                            }
                            Text(
                                text = "#$rank",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .size(26.dp)
                            .clip(CircleShape)
                            .background(Color(0x881F2B4D)),
                        contentAlignment = Alignment.Center
                    ) {
                        val photo = entry.photoUrl
                        if (!photo.isNullOrBlank() && photo.startsWith("https://")) {
                            AsyncImage(
                                model = photo,
                                contentDescription = entry.displayName,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Text(
                                text = initial,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = entry.displayName,
                            style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                            fontWeight = FontWeight.Bold,
                            color = if (isMine) ElectricCyan else Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Lv $level • ${entry.messageCount} msgs",
                            style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                            color = Color.White.copy(alpha = 0.72f)
                        )
                    }

                    Text(
                        text = "${entry.xp} XP",
                        style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFFFFD54F)
                    )
                }
            }
        }
    }
}

@Composable
private fun LiveChatMessageRow(
    message: LiveChatMessage,
    isMine: Boolean,
    rank: Int?,
    onDelete: () -> Unit
) {
    val timeText = remember(message.createdAt) {
        val date = message.createdAt?.toDate() ?: return@remember "now"
        SimpleDateFormat("HH:mm", Locale.getDefault()).format(date)
    }
    val initial = remember(message.senderName) {
        message.senderName.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "V"
    }
    val platformBadge = when (message.platform.lowercase(Locale.US)) {
        "android" -> "AND"
        "desktop" -> "PC"
        "ios" -> "iOS"
        else -> "WEB"
    }

    val textShadow = remember {
        Shadow(
            color = Color.Black.copy(alpha = 0.9f),
            offset = Offset(0f, 1.5f),
            blurRadius = 4f
        )
    }

    Surface(
        color = if (isMine) Color(0x59042C36) else Color(0x4D000000),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(
            width = 1.dp,
            color = if (isMine) ElectricCyan.copy(alpha = 0.42f) else Color.White.copy(alpha = 0.12f)
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 8.dp, end = if (isMine) 0.dp else 8.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.Top
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(if (isMine) ElectricCyan.copy(alpha = 0.35f) else Color(0x881F2B4D)),
                contentAlignment = Alignment.Center
            ) {
                val photo = message.senderPhotoUrl
                if (!photo.isNullOrBlank() && photo.startsWith("https://")) {
                    AsyncImage(
                        model = photo,
                        contentDescription = message.senderName,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Text(
                        text = initial,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.width(8.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Text(
                        text = message.senderName,
                        style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                        fontWeight = FontWeight.Bold,
                        color = if (isMine) ElectricCyan else Color(0xFFF1F5F9),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (rank != null) {
                        val rankColor = when (rank) {
                            1 -> Color(0xFFE11D48)
                            2 -> Color(0xFF0891B2)
                            else -> Color(0xFFD97706)
                        }
                        Surface(
                            color = rankColor,
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(2.dp),
                                modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.WorkspacePremium,
                                    contentDescription = "Top $rank chatter",
                                    tint = Color.White,
                                    modifier = Modifier.size(10.dp)
                                )
                                Text(
                                    text = "#$rank",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color.White
                                )
                            }
                        }
                    }
                    Text(
                        text = platformBadge,
                        style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                        color = LiveEmerald,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = timeText,
                        style = MaterialTheme.typography.labelSmall.copy(shadow = textShadow),
                        color = Color.White.copy(alpha = 0.72f)
                    )
                }
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = message.text,
                    style = MaterialTheme.typography.bodySmall.copy(shadow = textShadow),
                    color = Color.White
                )
            }

            if (isMine && message.id.isNotBlank()) {
                IconButton(
                    onClick = onDelete,
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("live_chat_delete_${message.id}")
                ) {
                    Icon(
                        imageVector = Icons.Default.DeleteOutline,
                        contentDescription = "Delete message",
                        tint = TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}
