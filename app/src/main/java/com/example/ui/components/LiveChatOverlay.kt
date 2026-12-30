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
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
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
import com.example.model.Channel
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.TextMuted
import kotlinx.coroutines.CancellationException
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
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var draftText by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }
    var dragRightAccumulated by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(visible, channel?.streamUrl, channel?.name) {
        if (!visible || channel == null) return@LaunchedEffect
        errorMessage = null
        if (!repository.isConfigured) {
            messages = emptyList()
            errorMessage = "Live Chat is unavailable right now."
            return@LaunchedEffect
        }
        isLoading = true
        repository.observeMessages(channel)
            .catch { err ->
                if (err is CancellationException) throw err
                isLoading = false
                errorMessage = "Couldn't load chat messages."
            }
            .collect { list ->
                isLoading = false
                messages = list
                if (list.isNotEmpty()) {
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
                res.onSuccess {
                    draftText = ""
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
                                text = "Live Chat",
                                style = MaterialTheme.typography.titleSmall.copy(shadow = readableShadow),
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            Surface(
                                color = ElectricCyan.copy(alpha = 0.22f),
                                shape = RoundedCornerShape(999.dp)
                            ) {
                                Text(
                                    text = "${messages.size}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 1.dp)
                                )
                            }
                        }
                        Text(
                            text = channel?.name ?: "Select a channel",
                            style = MaterialTheme.typography.labelSmall.copy(shadow = readableShadow),
                            color = Color.White.copy(alpha = 0.8f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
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

                // Messages Feed
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    when {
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
                                    text = "No messages yet. Say hello!",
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
                                    LiveChatMessageRow(
                                        message = msg,
                                        isMine = isMine,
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
private fun LiveChatMessageRow(
    message: LiveChatMessage,
    isMine: Boolean,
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
