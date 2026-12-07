package com.example.ui.components

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudSync
import androidx.compose.material.icons.filled.DeleteSweep
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.text.style.TextAlign
import androidx.core.content.ContextCompat
import com.example.BuildConfig
import com.example.R
import com.example.ai.ADMxTVAiRepository
import com.example.data.AppUpdateInfo
import com.example.model.AppSettings
import com.example.model.Channel
import com.example.model.LiveTranslationStatus
import com.example.model.LiveTranslationUiState
import com.example.model.PreviewPlacement
import com.example.model.VideoAnalysisUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.TextMuted

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun VideoAnalyzerSheet(
    currentChannel: Channel?,
    capturedFrame: Bitmap?,
    analysisState: VideoAnalysisUiState,
    onAskQuestion: (String?) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var customQuestion by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ElevatedSlate,
        contentColor = Color.White
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp)
                .verticalScroll(rememberScrollState())
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = null,
                        tint = ElectricCyan
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = "AI Video Content Analyzer",
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White
                        )
                        Text(
                            text = currentChannel?.let { "${it.name} • ${it.group}" } ?: "Active Broadcast",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Close analyzer", tint = TextMuted)
                }
            }

            if (capturedFrame != null) {
                Spacer(modifier = Modifier.height(10.dp))
                Image(
                    bitmap = capturedFrame.asImageBitmap(),
                    contentDescription = "Captured video frame",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 170.dp)
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(12.dp))
                )
            }

            Spacer(modifier = Modifier.height(12.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "Summarize what is on screen",
                    "Identify teams or presenters",
                    "Explain broadcast context"
                ).forEach { prompt ->
                    AssistChip(
                        onClick = { onAskQuestion(prompt) },
                        label = { Text(prompt, style = MaterialTheme.typography.labelSmall) },
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = CardSlate,
                            labelColor = ElectricCyan
                        ),
                        border = BorderStroke(1.dp, CardBorder)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(modifier = Modifier.padding(14.dp)) {
                    when (analysisState) {
                        is VideoAnalysisUiState.Idle -> {
                            Text(
                                text = "Tap Analyze or ask a question about the live stream.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = TextMuted
                            )
                        }

                        is VideoAnalysisUiState.Loading -> {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = ElectricCyan
                                )
                                Text(
                                    text = "Inspecting frame & broadcast context...",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextMuted
                                )
                            }
                        }

                        is VideoAnalysisUiState.Streaming -> {
                            Text(
                                text = analysisState.text,
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White
                            )
                        }

                        is VideoAnalysisUiState.Success -> {
                            Text(
                                text = analysisState.text,
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White
                            )
                        }

                        is VideoAnalysisUiState.Error -> {
                            Column {
                                Text(
                                    text = analysisState.message,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = BroadcastCrimson
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Button(
                                    onClick = { onAskQuestion(null) },
                                    colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson)
                                ) {
                                    Text("Retry Analysis")
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                OutlinedTextField(
                    value = customQuestion,
                    onValueChange = { customQuestion = it },
                    placeholder = { Text("Ask about score, cast, topic, or scene...") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(
                        onSend = {
                            if (customQuestion.isNotBlank()) {
                                onAskQuestion(customQuestion.trim())
                                customQuestion = ""
                            }
                        }
                    ),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = ElectricCyan,
                        unfocusedBorderColor = CardBorder,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("analyzer_question_input")
                )
                Button(
                    onClick = {
                        onAskQuestion(customQuestion.trim().ifBlank { null })
                        customQuestion = ""
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElectricCyan,
                        contentColor = Color(0xFF04101C)
                    ),
                    modifier = Modifier
                        .height(52.dp)
                        .testTag("analyzer_send_button")
                ) {
                    Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Send question")
                }
            }
        }
    }
}

@Composable
fun AppUpdateBanner(
    update: AppUpdateInfo,
    onUpdateNow: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = CardSlate,
        border = BorderStroke(1.dp, LiveEmerald.copy(alpha = 0.45f)),
        shape = RoundedCornerShape(12.dp),
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .testTag("app_update_banner")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
        ) {
            Icon(
                imageVector = Icons.Default.SystemUpdate,
                contentDescription = "New update available",
                tint = LiveEmerald,
                modifier = Modifier.size(22.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Update Available • v${update.versionName}",
                    style = MaterialTheme.typography.titleSmall,
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = update.releaseNotes,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Button(
                onClick = onUpdateNow,
                colors = ButtonDefaults.buttonColors(
                    containerColor = LiveEmerald,
                    contentColor = Color(0xFF04101C)
                ),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.testTag("update_now_button")
            ) {
                Text("Update Now", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
            }
            IconButton(
                onClick = onDismiss,
                modifier = Modifier.size(36.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Dismiss update notice",
                    tint = TextMuted
                )
            }
        }
    }
}

@Composable
fun AddAndSettingsDialog(
    settings: AppSettings,
    isSignedIn: Boolean,
    isSigningIn: Boolean,
    authErrorMessage: String?,
    userEmail: String?,
    isCheckingUpdate: Boolean = false,
    availableUpdate: AppUpdateInfo? = null,
    globalKnowledgeCount: Int = 0,
    onCheckUpdates: () -> Unit = {},
    onUpdateNow: (AppUpdateInfo) -> Unit = {},
    onSaveUserGeminiKey: (String) -> Unit = {},
    onClearUserGeminiKey: () -> Unit = {},
    onAddPlaylist: (name: String, url: String, imageUrl: String) -> Unit,
    onPlayUrl: (url: String, title: String) -> Unit,
    onUpdateSettings: ((AppSettings) -> AppSettings) -> Unit,
    onSetPin: (String) -> Unit,
    onDisablePin: () -> Unit,
    onClearHistory: () -> Unit,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    onDismiss: () -> Unit
) {
    val uriHandler = LocalUriHandler.current
    var selectedTab by remember { mutableIntStateOf(0) }
    var plName by remember { mutableStateOf("") }
    var plUrl by remember { mutableStateOf("") }
    var plImg by remember { mutableStateOf("") }
    var directUrl by remember { mutableStateOf("") }
    var directTitle by remember { mutableStateOf("") }
    var newPin by remember { mutableStateOf("") }
    var byokInput by remember(settings.userGeminiApiKey) { mutableStateOf(settings.userGeminiApiKey) }
    var showByokKey by remember { mutableStateOf(false) }
    var byokValidationError by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Playlists & Settings",
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted)
                    }
                }

                TabRow(
                    selectedTabIndex = selectedTab,
                    containerColor = Color.Transparent,
                    contentColor = Color.White,
                    indicator = { positions ->
                        TabRowDefaults.SecondaryIndicator(
                            modifier = Modifier.tabIndicatorOffset(positions[selectedTab]),
                            color = NeonViolet
                        )
                    }
                ) {
                    listOf("Playlist", "Play URL", "Settings").forEachIndexed { idx, label ->
                        Tab(
                            selected = selectedTab == idx,
                            onClick = { selectedTab = idx },
                            text = { Text(label, style = MaterialTheme.typography.labelMedium) }
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                when (selectedTab) {
                    0 -> {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = plName,
                                onValueChange = { plName = it },
                                label = { Text("Playlist Name") },
                                placeholder = { Text("e.g. Global Sports") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = plUrl,
                                onValueChange = { plUrl = it },
                                label = { Text("M3U / M3U8 Playlist URL") },
                                placeholder = { Text("https://example.com/playlist.m3u") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = plImg,
                                onValueChange = { plImg = it },
                                label = { Text("Logo URL (Optional)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = { onAddPlaylist(plName, plUrl, plImg) },
                                colors = ButtonDefaults.buttonColors(containerColor = NeonViolet),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                                    .testTag("save_playlist_button")
                            ) {
                                Text("Save & Load Playlist", fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    1 -> {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = directUrl,
                                onValueChange = { directUrl = it },
                                label = { Text("Stream URL (.m3u8, .flv, .mp4, .mkv)") },
                                placeholder = { Text("https://example.com/stream.m3u8") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = directTitle,
                                onValueChange = { directTitle = it },
                                label = { Text("Channel Title (Optional)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = { onPlayUrl(directUrl, directTitle) },
                                colors = ButtonDefaults.buttonColors(containerColor = NeonViolet),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                                    .testTag("play_direct_url_button")
                            ) {
                                Text("Play Stream Now", fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    else -> {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier
                                .heightIn(max = 380.dp)
                                .verticalScroll(rememberScrollState())
                        ) {
                            SettingToggleRow(
                                title = "Auto-Play on Select",
                                subtitle = "Start playback immediately when choosing a channel",
                                checked = settings.autoPlay,
                                onCheckedChange = { v -> onUpdateSettings { it.copy(autoPlay = v) } }
                            )
                            SettingToggleRow(
                                title = "Auto-Skip Broken Streams",
                                subtitle = "Advance to next channel after 3s on error",
                                checked = settings.autoSkipOnError,
                                onCheckedChange = { v -> onUpdateSettings { it.copy(autoSkipOnError = v) } }
                            )
                            SettingToggleRow(
                                title = "Low Data Mode (480p)",
                                subtitle = "Cap video bitrate and resolution to save mobile data",
                                checked = settings.lowDataMode,
                                onCheckedChange = { v -> onUpdateSettings { it.copy(lowDataMode = v) } }
                            )
                            SettingToggleRow(
                                title = "ADMxTV Watermark",
                                subtitle = "Show subtle ADMxTV corner badge",
                                checked = settings.showWatermark,
                                onCheckedChange = { v -> onUpdateSettings { it.copy(showWatermark = v) } }
                            )
                            SettingToggleRow(
                                title = "On-Screen Clock",
                                subtitle = "Display local time inside the video stage",
                                checked = settings.showClock,
                                onCheckedChange = { v -> onUpdateSettings { it.copy(showClock = v) } }
                            )

                            PreviewPlacementSelector(
                                selected = settings.previewPlacement,
                                onSelect = { mode ->
                                    onUpdateSettings { it.copy(previewPlacement = mode) }
                                }
                            )

                            HorizontalDivider(color = CardBorder)

                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Lock, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (settings.parentalLockEnabled) "Parental PIN Enabled" else "Parental Lock PIN",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = Color.White
                                )
                            }

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedTextField(
                                    value = newPin,
                                    onValueChange = { if (it.length <= 4 && it.all { c -> c.isDigit() }) newPin = it },
                                    placeholder = { Text("4-digit PIN") },
                                    singleLine = true,
                                    visualTransformation = PasswordVisualTransformation(),
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = {
                                        onSetPin(newPin)
                                        newPin = ""
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson)
                                ) {
                                    Text("Set")
                                }
                                if (settings.parentalLockEnabled) {
                                    OutlinedButton(onClick = onDisablePin) {
                                        Text("Off", color = Color.White)
                                    }
                                }
                            }

                            OutlinedButton(
                                onClick = onClearHistory,
                                border = BorderStroke(1.dp, CardBorder),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.DeleteSweep, contentDescription = null, tint = BroadcastCrimson)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Clear Watch History & Resume Positions", color = Color.White)
                            }

                            HorizontalDivider(color = CardBorder)

                            val hasSavedKey = settings.userGeminiApiKey.isNotBlank()
                            val maskedKey = if (hasSavedKey && settings.userGeminiApiKey.length > 8) {
                                "${settings.userGeminiApiKey.take(6)}••••${settings.userGeminiApiKey.takeLast(4)}"
                            } else if (hasSavedKey) {
                                "••••"
                            } else {
                                ""
                            }

                            Surface(
                                color = CardSlate,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (hasSavedKey) NeonViolet.copy(alpha = 0.55f) else ElectricCyan.copy(alpha = 0.35f)
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("settings_byok_card")
                            ) {
                                Column(
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.padding(12.dp)
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.Key,
                                            contentDescription = null,
                                            tint = if (hasSavedKey) NeonViolet else ElectricCyan,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = "Personal Gemini Key (BYOK)",
                                                style = MaterialTheme.typography.titleSmall,
                                                color = Color.White
                                            )
                                            Text(
                                                text = if (hasSavedKey) {
                                                    "Active on-device ($maskedKey) • 0 developer credits"
                                                } else {
                                                    "Optional • Global AI Index ($globalKnowledgeCount queries) & Local Search active"
                                                },
                                                style = MaterialTheme.typography.bodySmall,
                                                color = if (hasSavedKey) LiveEmerald else TextMuted
                                            )
                                        }
                                    }

                                    OutlinedTextField(
                                        value = byokInput,
                                        onValueChange = {
                                            byokInput = it
                                            byokValidationError = null
                                        },
                                        placeholder = { Text("Paste personal Gemini API key (AIzaSy...)") },
                                        textStyle = LocalTextStyle.current.copy(fontFamily = FontFamily.Monospace),
                                        isError = byokValidationError != null,
                                        singleLine = true,
                                        visualTransformation = if (showByokKey) VisualTransformation.None else PasswordVisualTransformation(),
                                        trailingIcon = {
                                            IconButton(onClick = { showByokKey = !showByokKey }) {
                                                Icon(
                                                    imageVector = if (showByokKey) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                                    contentDescription = if (showByokKey) "Hide key" else "Show key",
                                                    tint = TextMuted
                                                )
                                            }
                                        },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("settings_byok_input")
                                    )

                                    if (!byokValidationError.isNullOrBlank()) {
                                        Text(
                                            text = byokValidationError!!,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = BroadcastCrimson
                                        )
                                    }

                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Button(
                                            onClick = {
                                                val clean = ADMxTVAiRepository.normalizeApiKey(byokInput)
                                                when {
                                                    clean.isBlank() -> {
                                                        byokValidationError = "Paste your Gemini API key first (starts with AIza, capital i)."
                                                    }
                                                    !ADMxTVAiRepository.isValidByokFormat(clean) -> {
                                                        byokValidationError = if (clean.startsWith("Alza")) {
                                                            "Keys start with \"AIza\" (capital i, not L). Check the 2nd letter."
                                                        } else {
                                                            "Invalid Gemini key format. Keys start with AIza (capital i)."
                                                        }
                                                    }
                                                    else -> {
                                                        byokValidationError = null
                                                        byokInput = clean
                                                        onSaveUserGeminiKey(clean)
                                                    }
                                                }
                                            },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = NeonViolet,
                                                contentColor = Color.White
                                            ),
                                            modifier = Modifier
                                                .weight(1f)
                                                .testTag("settings_byok_save_button")
                                        ) {
                                            Text("Save Key", fontWeight = FontWeight.Bold)
                                        }
                                        if (hasSavedKey) {
                                            OutlinedButton(
                                                onClick = {
                                                    byokInput = ""
                                                    byokValidationError = null
                                                    onClearUserGeminiKey()
                                                },
                                                border = BorderStroke(1.dp, BroadcastCrimson.copy(alpha = 0.6f)),
                                                modifier = Modifier.testTag("settings_byok_clear_button")
                                            ) {
                                                Text("Clear", color = BroadcastCrimson)
                                            }
                                        }
                                        OutlinedButton(
                                            onClick = { uriHandler.openUri("https://aistudio.google.com/apikey") },
                                            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.5f)),
                                            modifier = Modifier.testTag("settings_byok_get_key_button")
                                        ) {
                                            Icon(
                                                imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                                                contentDescription = "Get free Gemini key",
                                                tint = ElectricCyan,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text("Get Key", color = ElectricCyan)
                                        }
                                    }
                                }
                            }

                            HorizontalDivider(color = CardBorder)

                            Surface(
                                color = CardSlate,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (isSignedIn) LiveEmerald.copy(alpha = 0.35f) else ElectricCyan.copy(alpha = 0.35f)
                                ),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.padding(12.dp)
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = if (isSignedIn) Icons.Default.CloudDone else Icons.Default.CloudSync,
                                            contentDescription = null,
                                            tint = if (isSignedIn) LiveEmerald else ElectricCyan,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = if (isSignedIn) "Cloud Sync Account" else "Cloud Favorites Sync (Optional)",
                                                style = MaterialTheme.typography.titleSmall,
                                                color = Color.White
                                            )
                                            Text(
                                                text = if (isSignedIn) {
                                                    userEmail ?: "Signed in with Google"
                                                } else {
                                                    "Guest mode • Sign in with Google to sync favorites across devices"
                                                },
                                                style = MaterialTheme.typography.bodySmall,
                                                color = TextMuted
                                            )
                                        }
                                    }

                                    if (isSignedIn) {
                                        OutlinedButton(
                                            onClick = {
                                                onDismiss()
                                                onSignOut()
                                            },
                                            border = BorderStroke(1.dp, BroadcastCrimson.copy(alpha = 0.6f)),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("sign_out_button")
                                        ) {
                                            Icon(
                                                imageVector = Icons.AutoMirrored.Filled.Logout,
                                                contentDescription = null,
                                                tint = BroadcastCrimson,
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text("Sign Out", color = Color.White)
                                        }
                                    } else {
                                        Button(
                                            onClick = onSignIn,
                                            enabled = !isSigningIn,
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = BroadcastCrimson,
                                                contentColor = Color.White
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("google_sign_in_button")
                                        ) {
                                            if (isSigningIn) {
                                                CircularProgressIndicator(
                                                    color = Color.White,
                                                    strokeWidth = 2.dp,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            } else {
                                                Icon(
                                                    imageVector = Icons.Default.CloudSync,
                                                    contentDescription = null,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                                Spacer(modifier = Modifier.width(8.dp))
                                                Text("Sign in with Google", fontWeight = FontWeight.Bold)
                                            }
                                        }
                                    }

                                    if (!authErrorMessage.isNullOrBlank()) {
                                        Text(
                                            text = authErrorMessage,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = BroadcastCrimson
                                        )
                                    }
                                }
                            }

                            Surface(
                                color = CardSlate,
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (availableUpdate != null) LiveEmerald.copy(alpha = 0.45f) else CardBorder
                                ),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.padding(12.dp)
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.SystemUpdate,
                                            contentDescription = null,
                                            tint = if (availableUpdate != null) LiveEmerald else ElectricCyan,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = if (availableUpdate != null) {
                                                    "New Version v${availableUpdate.versionName} Available"
                                                } else {
                                                    "App Updates"
                                                },
                                                style = MaterialTheme.typography.titleSmall,
                                                color = Color.White
                                            )
                                            Text(
                                                text = "Installed: v${BuildConfig.VERSION_NAME}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = TextMuted
                                            )
                                        }
                                    }

                                    if (availableUpdate != null) {
                                        Button(
                                            onClick = { onUpdateNow(availableUpdate) },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = LiveEmerald,
                                                contentColor = Color(0xFF04101C)
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("settings_update_now_button")
                                        ) {
                                            Icon(Icons.Default.SystemUpdate, contentDescription = null, modifier = Modifier.size(18.dp))
                                            Spacer(modifier = Modifier.width(8.dp))
                                            Text("Update Now (v${availableUpdate.versionName})", fontWeight = FontWeight.Bold)
                                        }
                                    } else {
                                        OutlinedButton(
                                            onClick = onCheckUpdates,
                                            enabled = !isCheckingUpdate,
                                            border = BorderStroke(1.dp, CardBorder),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("check_updates_button")
                                        ) {
                                            if (isCheckingUpdate) {
                                                CircularProgressIndicator(
                                                    color = ElectricCyan,
                                                    strokeWidth = 2.dp,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                                Spacer(modifier = Modifier.width(8.dp))
                                                Text("Checking GitHub Releases...", color = Color.White)
                                            } else {
                                                Icon(Icons.Default.Refresh, contentDescription = null, tint = ElectricCyan, modifier = Modifier.size(18.dp))
                                                Spacer(modifier = Modifier.width(8.dp))
                                                Text("Check for Updates", color = Color.White)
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
}

@Composable
private fun SettingToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(text = title, style = MaterialTheme.typography.bodyMedium, color = Color.White)
            Text(text = subtitle, style = MaterialTheme.typography.bodySmall, color = TextMuted)
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = BroadcastCrimson,
                uncheckedThumbColor = TextMuted,
                uncheckedTrackColor = CardSlate
            )
        )
    }
}

@Composable
private fun PreviewPlacementSelector(
    selected: PreviewPlacement,
    onSelect: (PreviewPlacement) -> Unit
) {
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp)
    ) {
        Column {
            Text(
                text = "Preview Display Mode",
                style = MaterialTheme.typography.bodyMedium,
                color = Color.White
            )
            Text(
                text = "Choose where channel previews play on hover or hold",
                style = MaterialTheme.typography.bodySmall,
                color = TextMuted
            )
        }
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            PreviewPlacement.entries.forEach { mode ->
                val isSelected = selected == mode
                Surface(
                    color = if (isSelected) BroadcastCrimson.copy(alpha = 0.22f) else CardSlate,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(
                        width = if (isSelected) 1.5.dp else 1.dp,
                        color = if (isSelected) BroadcastCrimson else CardBorder
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .clickable { onSelect(mode) }
                        .testTag("preview_placement_${mode.key}")
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 10.dp)
                    ) {
                        Text(
                            text = mode.shortLabel,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSelected) Color.White else TextMuted,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SleepTimerDialog(
    remainingSec: Int,
    onSelectMinutes: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Bedtime, contentDescription = null, tint = ElectricCyan)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Sleep Timer", style = MaterialTheme.typography.titleMedium, color = Color.White)
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted)
                    }
                }

                if (remainingSec > 0) {
                    Text(
                        text = "Playback will pause in ${remainingSec / 60}m ${remainingSec % 60}s",
                        style = MaterialTheme.typography.bodySmall,
                        color = ElectricCyan,
                        modifier = Modifier.padding(vertical = 6.dp)
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        5 to "5 min",
                        10 to "10 min",
                        15 to "15 min",
                        30 to "30 min",
                        60 to "1 hour",
                        0 to "Turn Off"
                    ).forEach { (mins, label) ->
                        Button(
                            onClick = { onSelectMinutes(mins) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (mins == 0) CardSlate else BroadcastCrimson.copy(alpha = 0.85f),
                                contentColor = Color.White
                            ),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                            modifier = Modifier.testTag("sleep_timer_$mins")
                        ) {
                            Text(label, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ByokGeminiKeyDialog(
    pendingQuery: String?,
    onSaveAndSearch: (String) -> Unit,
    onSkipWithFreeSmartSearch: (dontAskAgain: Boolean) -> Unit,
    onDismiss: () -> Unit
) {
    val uriHandler = LocalUriHandler.current
    var apiKeyInput by remember { mutableStateOf("") }
    var showKey by remember { mutableStateOf(false) }
    var dontAskAgain by remember { mutableStateOf(false) }
    var validationError by remember { mutableStateOf<String?>(null) }
    val trimmed = apiKeyInput.trim()

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, NeonViolet.copy(alpha = 0.55f)),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("byok_prompt_dialog")
        ) {
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(18.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = ElectricCyan
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Use Your Own Gemini Key",
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted)
                    }
                }

                Text(
                    text = "Add your free Google AI Studio key (saved only on this device) for unlimited personal AI searches, or skip to use Free Local & Global Smart Search (0 credits).",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )

                if (!pendingQuery.isNullOrBlank()) {
                    Text(
                        text = "Searching for: \"$pendingQuery\"",
                        style = MaterialTheme.typography.labelMedium,
                        color = ElectricCyan
                    )
                }

                OutlinedTextField(
                    value = apiKeyInput,
                    onValueChange = {
                        apiKeyInput = it
                        validationError = null
                    },
                    label = { Text("Personal Gemini API Key (Optional)") },
                    placeholder = { Text("AIzaSy... (starts with capital i)") },
                    textStyle = LocalTextStyle.current.copy(fontFamily = FontFamily.Monospace),
                    isError = validationError != null,
                    singleLine = true,
                    visualTransformation = if (showKey) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(onClick = { showKey = !showKey }) {
                            Icon(
                                imageVector = if (showKey) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                contentDescription = if (showKey) "Hide key" else "Show key",
                                tint = TextMuted
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = ElectricCyan,
                        unfocusedBorderColor = CardBorder,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("byok_dialog_input")
                )

                if (!validationError.isNullOrBlank()) {
                    Text(
                        text = validationError!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = BroadcastCrimson
                    )
                }

                TextButton(
                    onClick = { uriHandler.openUri("https://aistudio.google.com/apikey") },
                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp),
                    modifier = Modifier.testTag("byok_dialog_get_key")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                        contentDescription = null,
                        tint = ElectricCyan,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Get a free Gemini API key at Google AI Studio", color = ElectricCyan)
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { dontAskAgain = !dontAskAgain }
                        .padding(vertical = 2.dp)
                ) {
                    Checkbox(
                        checked = dontAskAgain,
                        onCheckedChange = { dontAskAgain = it },
                        colors = CheckboxDefaults.colors(
                            checkedColor = ElectricCyan,
                            checkmarkColor = Color(0xFF04101C)
                        ),
                        modifier = Modifier.testTag("byok_dialog_dont_ask")
                    )
                    Text(
                        text = "Don't ask again (always use free smart search)",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            val clean = ADMxTVAiRepository.normalizeApiKey(apiKeyInput)
                            when {
                                clean.isBlank() -> {
                                    validationError = "Paste your Gemini API key first (starts with AIza, capital i)."
                                }
                                !ADMxTVAiRepository.isValidByokFormat(clean) -> {
                                    validationError = if (clean.startsWith("Alza")) {
                                        "Keys start with \"AIza\" (capital i, not L). Check the 2nd letter."
                                    } else {
                                        "Invalid Gemini key format. Keys start with AIza (capital i)."
                                    }
                                }
                                else -> {
                                    validationError = null
                                    onSaveAndSearch(clean)
                                }
                            }
                        },
                        enabled = trimmed.isNotEmpty(),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = NeonViolet,
                            contentColor = Color.White
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("byok_dialog_save_button")
                    ) {
                        Text("Save Key & AI Search", fontWeight = FontWeight.Bold)
                    }
                    OutlinedButton(
                        onClick = { onSkipWithFreeSmartSearch(dontAskAgain) },
                        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.55f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("byok_dialog_skip_button")
                    ) {
                        Text("Skip & Use Free Smart Search", color = Color.White)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LiveTranslationSheet(
    state: LiveTranslationUiState,
    currentChannel: Channel?,
    onConfigChange: (sourceLanguage: String?, targetLanguage: String?, voiceName: String?) -> Unit,
    onStart: () -> Unit,
    onStop: () -> Unit,
    onClear: () -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var hasMicPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    var micPermissionDenied by remember { mutableStateOf(false) }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasMicPermission = granted
        micPermissionDenied = !granted
        if (granted) {
            onStart()
        }
    }

    val isRunning = state.status == LiveTranslationStatus.CONNECTING ||
        state.status == LiveTranslationStatus.LISTENING ||
        state.status == LiveTranslationStatus.TRANSLATING

    val statusColor = when (state.status) {
        LiveTranslationStatus.IDLE -> TextMuted
        LiveTranslationStatus.CONNECTING -> AmberGold
        LiveTranslationStatus.LISTENING -> LiveEmerald
        LiveTranslationStatus.TRANSLATING -> ElectricCyan
        LiveTranslationStatus.ERROR -> BroadcastCrimson
    }

    val sourceLanguages = listOf("Auto", "English", "Bengali", "Hindi", "Arabic", "Spanish")
    val targetLanguages = listOf("Bengali", "English", "Hindi", "Arabic", "Spanish", "French")
    val voices = listOf("Aoede", "Puck", "Charon", "Kore", "Fenrir")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ElevatedSlate,
        contentColor = Color.White
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 26.dp)
                .verticalScroll(rememberScrollState())
                .testTag("live_translation_sheet")
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Default.Translate,
                        contentDescription = null,
                        tint = ElectricCyan
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = stringResource(R.string.live_translate_title),
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = currentChannel?.name?.let { "$it • ${stringResource(R.string.live_translate_subtitle)}" }
                                ?: stringResource(R.string.live_translate_subtitle),
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("live_translate_close_button")
                ) {
                    Icon(Icons.Default.Close, contentDescription = "Close live translation", tint = TextMuted)
                }
            }

            // Live Status Pill
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, statusColor.copy(alpha = 0.55f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                ) {
                    if (state.status == LiveTranslationStatus.CONNECTING) {
                        CircularProgressIndicator(
                            color = statusColor,
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(14.dp)
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(statusColor)
                        )
                    }
                    Text(
                        text = state.errorMessage ?: state.statusDetail,
                        style = MaterialTheme.typography.bodySmall,
                        color = if (state.status == LiveTranslationStatus.ERROR) BroadcastCrimson else Color.White,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            if (micPermissionDenied && !hasMicPermission) {
                Surface(
                    color = BroadcastCrimson.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, BroadcastCrimson.copy(alpha = 0.45f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = stringResource(R.string.live_translate_mic_denied),
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White,
                        modifier = Modifier.padding(10.dp)
                    )
                }
            } else if (!hasMicPermission) {
                Text(
                    text = stringResource(R.string.live_translate_permission_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
            }

            // Source Language
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Source Speech Language",
                    style = MaterialTheme.typography.labelMedium,
                    color = TextMuted
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    sourceLanguages.forEach { lang ->
                        val selected = state.sourceLanguage == lang
                        FilterChip(
                            selected = selected,
                            enabled = !isRunning,
                            onClick = { onConfigChange(lang, null, null) },
                            label = { Text(lang, style = MaterialTheme.typography.labelSmall) },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = CardSlate,
                                labelColor = TextMuted,
                                selectedContainerColor = NeonViolet,
                                selectedLabelColor = Color.White
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = !isRunning,
                                selected = selected,
                                borderColor = CardBorder,
                                selectedBorderColor = ElectricCyan
                            )
                        )
                    }
                }
            }

            // Target Language
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Translate To (Audio + Text)",
                    style = MaterialTheme.typography.labelMedium,
                    color = TextMuted
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    targetLanguages.forEach { lang ->
                        val selected = state.targetLanguage == lang
                        FilterChip(
                            selected = selected,
                            enabled = !isRunning,
                            onClick = { onConfigChange(null, lang, null) },
                            label = { Text(lang, style = MaterialTheme.typography.labelSmall) },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = CardSlate,
                                labelColor = TextMuted,
                                selectedContainerColor = ElectricCyan.copy(alpha = 0.28f),
                                selectedLabelColor = ElectricCyan
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = !isRunning,
                                selected = selected,
                                borderColor = CardBorder,
                                selectedBorderColor = ElectricCyan
                            )
                        )
                    }
                }
            }

            // Voice Preset
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Translator Voice",
                    style = MaterialTheme.typography.labelMedium,
                    color = TextMuted
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    voices.forEach { voice ->
                        val selected = state.voiceName == voice
                        FilterChip(
                            selected = selected,
                            enabled = !isRunning,
                            onClick = { onConfigChange(null, null, voice) },
                            label = { Text(voice, style = MaterialTheme.typography.labelSmall) },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = CardSlate,
                                labelColor = TextMuted,
                                selectedContainerColor = LiveEmerald.copy(alpha = 0.25f),
                                selectedLabelColor = LiveEmerald
                            ),
                            border = FilterChipDefaults.filterChipBorder(
                                enabled = !isRunning,
                                selected = selected,
                                borderColor = CardBorder,
                                selectedBorderColor = LiveEmerald
                            )
                        )
                    }
                }
            }

            // Spoken & Translated Transcripts
            TranscriptCard(
                title = stringResource(R.string.live_translate_input_caption),
                content = state.inputTranscript.ifBlank { "Listening captions will appear here..." },
                isPlaceholder = state.inputTranscript.isBlank(),
                accent = TextMuted
            )

            TranscriptCard(
                title = "${stringResource(R.string.live_translate_output_caption)} (${state.targetLanguage})",
                content = state.outputTranscript.ifBlank { "Live speech-to-speech translation output will appear here..." },
                isPlaceholder = state.outputTranscript.isBlank(),
                accent = ElectricCyan
            )

            // Controls Row
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Button(
                    onClick = {
                        if (isRunning) {
                            onStop()
                        } else {
                            val granted = ContextCompat.checkSelfPermission(
                                context,
                                Manifest.permission.RECORD_AUDIO
                            ) == PackageManager.PERMISSION_GRANTED
                            hasMicPermission = granted
                            if (granted) {
                                onStart()
                            } else {
                                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isRunning) BroadcastCrimson else ElectricCyan,
                        contentColor = if (isRunning) Color.White else Color(0xFF04101C)
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("live_translate_toggle_button")
                ) {
                    Icon(
                        imageVector = if (isRunning) Icons.Default.Stop else Icons.Default.Mic,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isRunning) {
                            stringResource(R.string.live_translate_stop)
                        } else {
                            stringResource(R.string.live_translate_start)
                        },
                        fontWeight = FontWeight.Bold
                    )
                }

                OutlinedButton(
                    onClick = onClear,
                    border = BorderStroke(1.dp, CardBorder),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("live_translate_clear_button")
                ) {
                    Text(
                        text = stringResource(R.string.live_translate_clear),
                        color = Color.White
                    )
                }
            }
        }
    }
}

@Composable
private fun TranscriptCard(
    title: String,
    content: String,
    isPlaceholder: Boolean,
    accent: Color
) {
    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, CardBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(12.dp)
        ) {
            Text(
                text = title.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = accent,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = content,
                style = MaterialTheme.typography.bodyMedium,
                color = if (isPlaceholder) TextMuted else Color.White
            )
        }
    }
}

