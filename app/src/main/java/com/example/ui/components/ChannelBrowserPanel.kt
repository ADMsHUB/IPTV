package com.example.ui.components

import android.view.TextureView
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.CloudSync
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.LiveTv
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Newspaper
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PlaylistPlay
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import com.example.R
import com.example.data.M3uRepository
import com.example.data.XmltvRepository
import com.example.model.AiSearchUiState
import com.example.model.Channel
import com.example.model.ChannelCategory
import com.example.model.CustomPlaylist
import com.example.model.EpgProgram
import com.example.model.PlaybackPosition
import com.example.model.PreviewPlacement
import com.example.model.SortMode
import com.example.model.StreamHealthStatus
import com.example.player.ChannelPreviewPlayer
import com.example.player.PreviewPlayerState
import com.example.ui.FavoritesSyncUiState
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.CardSlateActive
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonBlue
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.StarGold
import com.example.ui.theme.TextDim
import com.example.ui.theme.TextMuted

@Composable
fun ChannelBrowserPanel(
    channels: List<Channel>,
    currentChannel: Channel?,
    previewChannel: Channel?,
    isPreviewPinned: Boolean,
    selectedCategory: ChannelCategory,
    activeCustomPlaylistId: String?,
    customPlaylists: List<CustomPlaylist>,
    recentChannels: List<Channel>,
    upNextChannels: List<Channel> = emptyList(),
    categoryCounts: Map<ChannelCategory, Int> = emptyMap(),
    favorites: List<String>,
    favoritesSyncStatus: FavoritesSyncUiState,
    playbackPositions: Map<String, PlaybackPosition>,
    searchQuery: String,
    searchHistory: List<String> = emptyList(),
    streamHealthMap: Map<String, StreamHealthStatus> = emptyMap(),
    isPollingStreams: Boolean = false,
    lastStreamPollAtMs: Long = 0L,
    autoPlayEnabled: Boolean = true,
    sortMode: SortMode,
    isLoadingCatalog: Boolean,
    isLoadingMovies: Boolean,
    aiSearchState: AiSearchUiState,
    onSearchQueryChange: (String) -> Unit,
    onCommitSearchHistory: () -> Unit = {},
    onApplySearchHistory: (String) -> Unit = {},
    onRemoveSearchHistory: (String) -> Unit = {},
    onClearSearchHistory: () -> Unit = {},
    onRunAiSearch: () -> Unit,
    onDismissAiSearch: () -> Unit,
    onSelectCategory: (ChannelCategory) -> Unit,
    onSelectCustomPlaylist: (CustomPlaylist) -> Unit,
    onDeleteCustomPlaylist: (String) -> Unit,
    onSelectChannel: (Channel) -> Unit,
    onToggleAutoPlay: (Boolean) -> Unit = {},
    onPollVisibleChannels: (List<Channel>) -> Unit = {},
    onForcePollVisibleChannels: (List<Channel>) -> Unit = onPollVisibleChannels,
    onHoverPreview: (Channel) -> Unit,
    onHoverClear: (Channel) -> Unit,
    onFocusPreview: (Channel) -> Unit,
    onPinPreview: (Channel) -> Unit,
    onClearPreview: () -> Unit,
    previewPlacement: PreviewPlacement = PreviewPlacement.CARD_LOGO,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onTogglePreviewMute: () -> Unit = {},
    onPreviewPanelHoverChanged: (Boolean) -> Unit = {},
    onToggleFavorite: (Channel) -> Unit,
    isSigningIn: Boolean = false,
    onSignInClick: () -> Unit,
    onCycleSort: () -> Unit,
    onRefresh: () -> Unit,
    epgProgramsByChannel: Map<String, List<EpgProgram>> = emptyMap(),
    epgClockMs: Long = System.currentTimeMillis(),
    activeReminderCount: Int = 0,
    isPreShowAlertActive: Boolean = false,
    isLoadingEpg: Boolean = false,
    onOpenEpgTimeline: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val uriHandler = LocalUriHandler.current
    val isMovieGrid = selectedCategory == ChannelCategory.MOVIES && activeCustomPlaylistId == null
    val gridState = rememberLazyGridState()
    val currentChannels by rememberUpdatedState(channels)
    var currentVisibleSubset by remember { mutableStateOf<List<Channel>>(emptyList()) }

    LaunchedEffect(gridState, channels) {
        if (channels.isEmpty()) {
            currentVisibleSubset = emptyList()
            return@LaunchedEffect
        }
        snapshotFlow {
            val visibleItems = gridState.layoutInfo.visibleItemsInfo
            if (visibleItems.isEmpty()) {
                currentChannels.take(18)
            } else {
                visibleItems.mapNotNull { info -> currentChannels.getOrNull(info.index) }
                    .distinctBy { it.streamUrl }
                    .take(18)
            }
        }
            .distinctUntilChanged { old, new ->
                old.size == new.size && old.zip(new).all { (a, b) -> a.streamUrl == b.streamUrl }
            }
            .collectLatest { visible ->
                currentVisibleSubset = visible
                kotlinx.coroutines.delay(350L)
                if (visible.isNotEmpty()) {
                    onPollVisibleChannels(visible)
                }
            }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(ObsidianBg)
    ) {
        // Search Bar + Gemini 3.1 Flash Lite AI Find CTA
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp)
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchQueryChange,
                placeholder = {
                    Text(
                        text = "Search channels, sports, news, or movies...",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.bodySmall
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = "Search",
                        tint = TextMuted
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { onSearchQueryChange("") }) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Clear search",
                                tint = TextMuted
                            )
                        }
                    }
                },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(
                    onSearch = {
                        onCommitSearchHistory()
                        onRunAiSearch()
                    }
                ),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = CardSlate,
                    unfocusedContainerColor = CardSlate,
                    focusedBorderColor = NeonViolet,
                    unfocusedBorderColor = CardBorder,
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White
                ),
                modifier = Modifier
                    .weight(1f)
                    .testTag("channel_search_input")
            )

            Button(
                onClick = {
                    onCommitSearchHistory()
                    onRunAiSearch()
                },
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = NeonViolet.copy(alpha = 0.28f),
                    contentColor = ElectricCyan
                ),
                border = BorderStroke(1.dp, NeonViolet.copy(alpha = 0.7f)),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .height(52.dp)
                    .testTag("ai_find_button")
            ) {
                Icon(
                    imageVector = Icons.Default.AutoAwesome,
                    contentDescription = "AI Find channels",
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = "AI Find",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        // Local DataStore Search History Chips
        if (searchHistory.isNotEmpty()) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 6.dp)
                    .testTag("search_history_strip")
            ) {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    item(key = "history_label") {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(end = 2.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.History,
                                contentDescription = "Recent searches",
                                tint = ElectricCyan,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "Recent",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted
                            )
                        }
                    }
                    items(searchHistory.size, key = { idx -> "hist_${searchHistory[idx]}" }) { idx ->
                        val term = searchHistory[idx]
                        Surface(
                            color = CardSlate,
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, NeonBlue.copy(alpha = 0.45f)),
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .clickable { onApplySearchHistory(term) }
                                .testTag("search_history_chip_$idx")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 4.dp, bottom = 4.dp)
                            ) {
                                Text(
                                    text = term,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    maxLines = 1
                                )
                                IconButton(
                                    onClick = { onRemoveSearchHistory(term) },
                                    modifier = Modifier.size(22.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Close,
                                        contentDescription = "Remove $term from history",
                                        tint = TextMuted,
                                        modifier = Modifier.size(12.dp)
                                    )
                                }
                            }
                        }
                    }
                }
                Surface(
                    color = Color.Transparent,
                    modifier = Modifier
                        .padding(end = 10.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .clickable(onClick = onClearSearchHistory)
                        .padding(horizontal = 8.dp, vertical = 6.dp)
                        .testTag("search_history_clear_button")
                ) {
                    Text(
                        text = "Clear",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted
                    )
                }
            }
        }

        // AI Search Results Banner
        AiSearchResultStrip(
            aiSearchState = aiSearchState,
            currentChannel = currentChannel,
            onSelectChannel = onSelectChannel,
            onRetry = onRunAiSearch,
            onDismiss = onDismissAiSearch
        )

        // Custom Playlists Row (when user added M3U URLs)
        if (customPlaylists.isNotEmpty()) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(bottom = 6.dp)
            ) {
                items(customPlaylists, key = { it.id }) { pl ->
                    val selected = activeCustomPlaylistId == pl.id
                    Surface(
                        color = if (selected) BroadcastCrimson.copy(alpha = 0.22f) else CardSlate,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, if (selected) BroadcastCrimson else CardBorder),
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .clickable { onSelectCustomPlaylist(pl) }
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 6.dp, bottom = 6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.PlaylistPlay,
                                contentDescription = null,
                                tint = if (selected) BroadcastCrimson else ElectricCyan,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = pl.name,
                                style = MaterialTheme.typography.labelMedium,
                                color = Color.White,
                                maxLines = 1
                            )
                            IconButton(
                                onClick = { onDeleteCustomPlaylist(pl.id) },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.DeleteOutline,
                                    contentDescription = "Delete playlist ${pl.name}",
                                    tint = TextMuted,
                                    modifier = Modifier.size(15.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // Up Next Playlist Strip + Auto Play Toggle
        if (upNextChannels.isNotEmpty() && searchQuery.isBlank()) {
            Column(
                modifier = Modifier
                    .padding(bottom = 6.dp)
                    .testTag("up_next_strip")
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 2.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = null,
                            tint = NeonViolet,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "UP NEXT",
                            style = MaterialTheme.typography.labelSmall,
                            color = ElectricCyan,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            color = CardSlate,
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(
                                1.dp,
                                if (isPollingStreams) ElectricCyan.copy(alpha = 0.6f) else CardBorder
                            ),
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .clickable {
                                    onForcePollVisibleChannels(
                                        currentVisibleSubset.ifEmpty { channels.take(18) }
                                    )
                                }
                                .testTag("poll_stream_health_button")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            ) {
                                if (isPollingStreams) {
                                    CircularProgressIndicator(
                                        color = ElectricCyan,
                                        strokeWidth = 1.5.dp,
                                        modifier = Modifier.size(11.dp)
                                    )
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(LiveEmerald)
                                    )
                                }
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (isPollingStreams) "Checking" else "Check Status",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted
                                )
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .clickable { onToggleAutoPlay(!autoPlayEnabled) }
                                .testTag("up_next_autoplay_toggle")
                        ) {
                            Text(
                                text = "Auto Play",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (autoPlayEnabled) Color.White else TextDim
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Switch(
                                checked = autoPlayEnabled,
                                onCheckedChange = onToggleAutoPlay,
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = ElectricCyan,
                                    uncheckedThumbColor = TextMuted,
                                    uncheckedTrackColor = CardSlate
                                ),
                                modifier = Modifier.height(24.dp)
                            )
                        }
                    }
                }
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(upNextChannels, key = { "upnext_${it.id}_${it.streamUrl}" }) { ch ->
                        val health = streamHealthMap[ch.streamUrl]
                        Surface(
                            color = CardSlate,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, NeonViolet.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .width(156.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onSelectChannel(ch) }
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(7.dp)
                            ) {
                                AsyncImage(
                                    model = ch.logoUrl.ifBlank { M3uRepository.DEFAULT_CHANNEL_LOGO },
                                    contentDescription = ch.name,
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier
                                        .size(30.dp)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(Color.White.copy(alpha = 0.06f))
                                )
                                Spacer(modifier = Modifier.width(7.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = ch.name,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Text(
                                            text = ch.group.ifBlank { "Live TV" },
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextDim,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f, fill = false)
                                        )
                                        if (health != null) {
                                            StreamHealthBadge(status = health, compact = true)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Recently Watched Strip
        if (recentChannels.isNotEmpty() && searchQuery.isBlank()) {
            Column(modifier = Modifier.padding(bottom = 6.dp)) {
                Text(
                    text = "CONTINUE WATCHING",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextDim,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                )
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(recentChannels, key = { "recent_${it.id}" }) { ch ->
                        val isPlaying = currentChannel?.streamUrl == ch.streamUrl
                        Surface(
                            color = if (isPlaying) CardSlateActive else CardSlate,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, if (isPlaying) ElectricCyan else CardBorder),
                            modifier = Modifier
                                .width(136.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onSelectChannel(ch) }
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(6.dp)
                            ) {
                                AsyncImage(
                                    model = ch.logoUrl,
                                    contentDescription = ch.name,
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier
                                        .size(26.dp)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(Color.White.copy(alpha = 0.06f))
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = ch.name,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }

        // Category Chips with icons & live counts (unified with /WEB/ and /TG/)
        LazyRow(
            contentPadding = PaddingValues(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 6.dp)
        ) {
            items(ChannelCategory.entries) { cat ->
                val isSelected = selectedCategory == cat && activeCustomPlaylistId == null
                val count = categoryCounts[cat]
                val catIcon = when (cat) {
                    ChannelCategory.LIVE -> Icons.Default.LiveTv
                    ChannelCategory.MOVIES -> Icons.Default.Movie
                    ChannelCategory.SPORTS -> Icons.Default.EmojiEvents
                    ChannelCategory.NEWS -> Icons.Default.Newspaper
                    ChannelCategory.ENTERTAINMENT -> Icons.Default.Star
                    ChannelCategory.KIDS -> Icons.Default.ChildCare
                    ChannelCategory.REGIONAL -> Icons.Default.Public
                    ChannelCategory.FAVORITES -> Icons.Default.Favorite
                    ChannelCategory.HISTORY -> Icons.Default.History
                }
                FilterChip(
                    selected = isSelected,
                    onClick = { onSelectCategory(cat) },
                    label = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = cat.label,
                                style = MaterialTheme.typography.labelMedium,
                                maxLines = 1
                            )
                            if (count != null) {
                                Surface(
                                    color = if (isSelected) ObsidianBg.copy(alpha = 0.42f) else NeonViolet.copy(alpha = 0.2f),
                                    shape = RoundedCornerShape(999.dp),
                                    border = BorderStroke(
                                        1.dp,
                                        if (isSelected) Color.White.copy(alpha = 0.28f) else NeonViolet.copy(alpha = 0.35f)
                                    )
                                ) {
                                    Text(
                                        text = count.toString(),
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                        color = if (isSelected) Color.White else TextMuted,
                                        fontWeight = FontWeight.ExtraBold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                    )
                                }
                            }
                        }
                    },
                    leadingIcon = {
                        Icon(
                            imageVector = catIcon,
                            contentDescription = null,
                            modifier = Modifier.size(15.dp)
                        )
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = CardSlate,
                        labelColor = TextMuted,
                        iconColor = ElectricCyan,
                        selectedContainerColor = NeonViolet,
                        selectedLabelColor = Color.White,
                        selectedLeadingIconColor = Color.White
                    ),
                    border = FilterChipDefaults.filterChipBorder(
                        enabled = true,
                        selected = isSelected,
                        borderColor = CardBorder,
                        selectedBorderColor = ElectricCyan
                    ),
                    modifier = Modifier.testTag("category_${cat.key}")
                )
            }
        }

        // Unified Live Guide Header Bar (matches /WEB/ & /TG/: Live Guide + Live Now + Count + TV Guide + Sort + Check + Refresh)
        val badgePulseTransition = rememberInfiniteTransition(label = "tvGuideReminderBadgePulse")
        val badgeScale by badgePulseTransition.animateFloat(
            initialValue = 1f,
            targetValue = 1.18f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 800, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "tvGuideBadgeScale"
        )
        val badgeHaloScale by badgePulseTransition.animateFloat(
            initialValue = 1f,
            targetValue = 1.85f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1300, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Restart
            ),
            label = "tvGuideHaloScale"
        )
        val badgeHaloAlpha by badgePulseTransition.animateFloat(
            initialValue = 0.65f,
            targetValue = 0f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1300, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Restart
            ),
            label = "tvGuideHaloAlpha"
        )
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, CardBorder),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 4.dp)
                .testTag("live_guide_header_card")
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 10.dp, end = 4.dp, top = 4.dp, bottom = 4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = "Live Guide",
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        fontWeight = FontWeight.ExtraBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Surface(
                        color = NeonViolet.copy(alpha = 0.22f),
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, NeonViolet.copy(alpha = 0.45f))
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(BroadcastCrimson)
                            )
                            Text(
                                text = "Live",
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                color = Color.White,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                    Surface(
                        color = CardSlate,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(1.dp, CardBorder)
                    ) {
                        Text(
                            text = "${channels.size}",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                            color = ElectricCyan,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Surface(
                        color = when {
                            isPreShowAlertActive -> AmberGold.copy(alpha = 0.18f)
                            epgProgramsByChannel.isNotEmpty() -> ElectricCyan.copy(alpha = 0.16f)
                            else -> CardSlate
                        },
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(
                            1.dp,
                            when {
                                isPreShowAlertActive -> AmberGold.copy(alpha = 0.85f)
                                epgProgramsByChannel.isNotEmpty() -> ElectricCyan.copy(alpha = 0.65f)
                                else -> CardBorder
                            }
                        ),
                        modifier = Modifier
                            .height(48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .clickable(onClick = onOpenEpgTimeline)
                            .testTag("open_tv_guide_button")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 9.dp)
                        ) {
                            if (isLoadingEpg) {
                                CircularProgressIndicator(
                                    color = ElectricCyan,
                                    strokeWidth = 1.6.dp,
                                    modifier = Modifier.size(13.dp)
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Default.CalendarMonth,
                                    contentDescription = stringResource(R.string.tv_guide_label),
                                    tint = if (isPreShowAlertActive) AmberGold else ElectricCyan,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                            Text(
                                text = stringResource(R.string.tv_guide_label),
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                fontWeight = FontWeight.Bold
                            )
                            if (activeReminderCount > 0 || isPreShowAlertActive) {
                                Box(contentAlignment = Alignment.Center) {
                                    if (isPreShowAlertActive) {
                                        Box(
                                            modifier = Modifier
                                                .size(20.dp)
                                                .graphicsLayer {
                                                    scaleX = badgeHaloScale
                                                    scaleY = badgeHaloScale
                                                }
                                                .alpha(badgeHaloAlpha)
                                                .clip(CircleShape)
                                                .border(1.5.dp, AmberGold, CircleShape)
                                        )
                                    }
                                    Surface(
                                        color = AmberGold,
                                        shape = CircleShape,
                                        modifier = Modifier.graphicsLayer {
                                            if (isPreShowAlertActive) {
                                                scaleX = badgeScale
                                                scaleY = badgeScale
                                            }
                                        }
                                    ) {
                                        Text(
                                            text = if (activeReminderCount > 0) activeReminderCount.toString() else "!",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = Color(0xFF050816),
                                            fontWeight = FontWeight.ExtraBold,
                                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    IconButton(
                        onClick = onCycleSort,
                        modifier = Modifier
                            .size(48.dp)
                            .testTag("sort_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Sort,
                            contentDescription = "Sort ${sortMode.label}",
                            tint = if (sortMode == SortMode.DEFAULT) TextMuted else ElectricCyan
                        )
                    }
                    IconButton(
                        onClick = {
                            onForcePollVisibleChannels(
                                currentVisibleSubset.ifEmpty { channels.take(18) }
                            )
                        },
                        modifier = Modifier
                            .size(48.dp)
                            .testTag("live_guide_check_button")
                    ) {
                        if (isPollingStreams) {
                            CircularProgressIndicator(
                                color = ElectricCyan,
                                strokeWidth = 1.8.dp,
                                modifier = Modifier.size(16.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.Sensors,
                                contentDescription = "Check visible stream status",
                                tint = LiveEmerald
                            )
                        }
                    }
                    IconButton(
                        onClick = onRefresh,
                        modifier = Modifier
                            .size(48.dp)
                            .testTag("refresh_channels_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh playlists",
                            tint = TextMuted
                        )
                    }
                }
            }
        }

        if (channels.isNotEmpty()) {
            val inspectedSubset = remember(currentVisibleSubset, channels) {
                currentVisibleSubset.ifEmpty { channels.take(18) }
            }
            val liveCount = remember(inspectedSubset, streamHealthMap) {
                inspectedSubset.count { streamHealthMap[it.streamUrl] == StreamHealthStatus.LIVE }
            }
            val offlineCount = remember(inspectedSubset, streamHealthMap) {
                inspectedSubset.count { streamHealthMap[it.streamUrl] == StreamHealthStatus.OFFLINE }
            }
            val maintCount = remember(inspectedSubset, streamHealthMap) {
                inspectedSubset.count { streamHealthMap[it.streamUrl] == StreamHealthStatus.MAINTENANCE }
            }
            StreamHealthSummaryBar(
                liveCount = liveCount,
                offlineCount = offlineCount,
                maintCount = maintCount,
                isPolling = isPollingStreams,
                lastPollAtMs = lastStreamPollAtMs,
                onRefreshStatus = {
                    onForcePollVisibleChannels(inspectedSubset)
                }
            )
        }

        if (selectedCategory == ChannelCategory.FAVORITES && activeCustomPlaylistId == null) {
            FavoritesSyncStatusBanner(
                favoritesSyncStatus = favoritesSyncStatus,
                isSigningIn = isSigningIn,
                onSignInClick = onSignInClick
            )
        }

        if (currentChannel != null) {
            val currentMatchKey = XmltvRepository.channelMatchKey(currentChannel)
            val channelPrograms = epgProgramsByChannel[currentMatchKey].orEmpty()
            val airingProg = channelPrograms.firstOrNull { it.isAiringAt(epgClockMs) }
            val nextProg = channelPrograms.firstOrNull { it.startTimeMs > epgClockMs }
            NowWatchingEpgShowcaseBar(
                channel = currentChannel,
                currentProgram = airingProg,
                nextProgram = nextProg,
                epgClockMs = epgClockMs,
                playbackPosition = playbackPositions[currentChannel.streamUrl],
                hasAnyEpgLoaded = epgProgramsByChannel.isNotEmpty(),
                isLoadingEpg = isLoadingEpg,
                onOpenTvGuide = onOpenEpgTimeline
            )
        }

        // Channel / Movie Grid
        when {
            isLoadingCatalog || (isMovieGrid && isLoadingMovies && channels.isEmpty()) -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(color = BroadcastCrimson)
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = if (isMovieGrid) "Loading Movies & Posters..." else "Loading Live Channels...",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextMuted
                        )
                    }
                }
            }

            channels.isEmpty() -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (selectedCategory == ChannelCategory.HISTORY && searchQuery.isBlank()) {
                            "No watch history yet. Play any channel or movie to see it here."
                        } else {
                            "No channels matched your current filter."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextMuted,
                        textAlign = TextAlign.Center
                    )
                }
            }

            else -> {
                LazyVerticalGrid(
                    state = gridState,
                    columns = GridCells.Adaptive(minSize = if (isMovieGrid) 122.dp else 108.dp),
                    contentPadding = PaddingValues(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("channel_grid")
                ) {
                    itemsIndexed(
                        items = channels,
                        key = { idx, ch -> "${idx}_${ch.id}" }
                    ) { idx, channel ->
                        val isActive = currentChannel?.streamUrl == channel.streamUrl
                        val isPreviewed = previewChannel?.id == channel.id
                        val isFav = favorites.any { it.equals(channel.name, ignoreCase = true) }
                        val savedPos = playbackPositions[channel.streamUrl]
                        val healthStatus = streamHealthMap[channel.streamUrl]
                        val showInlineLogoPreview = isPreviewed &&
                            !isActive &&
                            previewPlayer != null

                        if (isMovieGrid || channel.isMovie) {
                            MoviePosterCard(
                                channel = channel,
                                isActive = isActive,
                                isPreviewed = isPreviewed,
                                isFavorite = isFav,
                                healthStatus = healthStatus,
                                playbackPosition = savedPos,
                                showInlinePreview = showInlineLogoPreview,
                                isPreviewPinned = isPreviewPinned,
                                previewPlayer = if (showInlineLogoPreview) previewPlayer else null,
                                previewPlayerState = previewPlayerState,
                                onTogglePreviewMute = onTogglePreviewMute,
                                onClearPreview = onClearPreview,
                                onSelect = { onSelectChannel(channel) },
                                onHoverPreview = { onHoverPreview(channel) },
                                onHoverClear = { onHoverClear(channel) },
                                onFocusPreview = { onFocusPreview(channel) },
                                onPinPreview = { onPinPreview(channel) },
                                onToggleFavorite = { onToggleFavorite(channel) }
                            )
                        } else {
                            val chKey = XmltvRepository.channelMatchKey(channel)
                            val chPrograms = epgProgramsByChannel[chKey].orEmpty()
                            val currentProgram = chPrograms.firstOrNull { it.isAiringAt(epgClockMs) }
                            val currentProgress = currentProgram?.progressAt(epgClockMs) ?: 0f

                            LiveChannelCard(
                                index = idx + 1,
                                channel = channel,
                                isActive = isActive,
                                isPreviewed = isPreviewed,
                                isFavorite = isFav,
                                healthStatus = healthStatus,
                                currentProgramTitle = currentProgram?.title,
                                currentProgramProgress = currentProgress,
                                showInlinePreview = showInlineLogoPreview,
                                isPreviewPinned = isPreviewPinned,
                                previewPlayer = if (showInlineLogoPreview) previewPlayer else null,
                                previewPlayerState = previewPlayerState,
                                onTogglePreviewMute = onTogglePreviewMute,
                                onClearPreview = onClearPreview,
                                onSelect = { onSelectChannel(channel) },
                                onHoverPreview = { onHoverPreview(channel) },
                                onHoverClear = { onHoverClear(channel) },
                                onFocusPreview = { onFocusPreview(channel) },
                                onPinPreview = { onPinPreview(channel) },
                                onToggleFavorite = { onToggleFavorite(channel) }
                            )
                        }
                    }

                    item(span = { GridItemSpan(maxLineSpan) }) {
                        Surface(
                            color = Color(0xFF0A2438),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.25f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 6.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { uriHandler.openUri("https://t.me/s/ABWEBS") }
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = Color.White
                                    )
                                    Text(
                                        text = "Join 💻𝗔𝗕𝘀⚡𝗪𝗘𝗕🛡️ on Telegram for playlist updates",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextMuted
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.OpenInNew,
                                    contentDescription = "Open Telegram",
                                    tint = ElectricCyan
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun FavoritesSyncStatusBanner(
    favoritesSyncStatus: FavoritesSyncUiState,
    isSigningIn: Boolean,
    onSignInClick: () -> Unit
) {
    val (bgColor, borderColor, accentColor, label) = when (favoritesSyncStatus) {
        is FavoritesSyncUiState.SignedOut -> Quadruple(
            ElectricCyan.copy(alpha = 0.10f),
            ElectricCyan.copy(alpha = 0.35f),
            ElectricCyan,
            "Guest mode • Sign in with Google to sync Favorites across devices"
        )
        is FavoritesSyncUiState.Synced -> Quadruple(
            LiveEmerald.copy(alpha = 0.12f),
            LiveEmerald.copy(alpha = 0.35f),
            LiveEmerald,
            "Cloud Synced (${favoritesSyncStatus.items.size}) • Persisted across devices"
        )
        is FavoritesSyncUiState.Loading -> Quadruple(
            ElectricCyan.copy(alpha = 0.10f),
            ElectricCyan.copy(alpha = 0.32f),
            ElectricCyan,
            "Syncing favorites with Cloud Firestore..."
        )
        is FavoritesSyncUiState.Error -> Quadruple(
            BroadcastCrimson.copy(alpha = 0.14f),
            BroadcastCrimson.copy(alpha = 0.4f),
            BroadcastCrimson,
            "Sync error: ${favoritesSyncStatus.message}"
        )
    }

    Surface(
        color = bgColor,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .padding(bottom = 8.dp)
            .testTag("favorites_sync_banner")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
        ) {
            when (favoritesSyncStatus) {
                is FavoritesSyncUiState.SignedOut -> {
                    Icon(
                        imageVector = Icons.Default.CloudSync,
                        contentDescription = "Guest mode",
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
                is FavoritesSyncUiState.Loading -> {
                    CircularProgressIndicator(
                        color = accentColor,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(15.dp)
                    )
                }
                is FavoritesSyncUiState.Synced -> {
                    Icon(
                        imageVector = Icons.Default.CloudDone,
                        contentDescription = "Cloud synced",
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
                is FavoritesSyncUiState.Error -> {
                    Icon(
                        imageVector = Icons.Default.CloudOff,
                        contentDescription = "Sync error",
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = Color.White,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            if (favoritesSyncStatus is FavoritesSyncUiState.SignedOut || favoritesSyncStatus is FavoritesSyncUiState.Error) {
                Button(
                    onClick = onSignInClick,
                    enabled = !isSigningIn,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElectricCyan,
                        contentColor = Color(0xFF04101C)
                    ),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.testTag("favorites_sign_in_button")
                ) {
                    if (isSigningIn) {
                        CircularProgressIndicator(
                            color = Color(0xFF04101C),
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(14.dp)
                        )
                    } else {
                        Text(
                            text = if (favoritesSyncStatus is FavoritesSyncUiState.Error) "Retry" else "Sign In",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

private data class Quadruple<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)

@Composable
private fun AiSearchResultStrip(
    aiSearchState: AiSearchUiState,
    currentChannel: Channel?,
    onSelectChannel: (Channel) -> Unit,
    onRetry: () -> Unit,
    onDismiss: () -> Unit
) {
    if (aiSearchState is AiSearchUiState.Idle) return

    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.4f)),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .padding(bottom = 8.dp)
    ) {
        Column(modifier = Modifier.padding(10.dp)) {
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
                        tint = ElectricCyan,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "AI Channel Finder",
                        style = MaterialTheme.typography.labelLarge,
                        color = ElectricCyan
                    )
                    if (aiSearchState is AiSearchUiState.Results && aiSearchState.sourceBadge.isNotBlank()) {
                        Spacer(modifier = Modifier.width(8.dp))
                        val badgeColor = when {
                            aiSearchState.sourceBadge.contains("Gemini Key", ignoreCase = true) -> NeonViolet
                            aiSearchState.sourceBadge.contains("Cloud", ignoreCase = true) -> BroadcastCrimson
                            else -> LiveEmerald
                        }
                        Surface(
                            color = badgeColor.copy(alpha = 0.2f),
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, badgeColor.copy(alpha = 0.6f))
                        ) {
                            Text(
                                text = aiSearchState.sourceBadge.uppercase(),
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.size(28.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Dismiss AI search",
                        tint = TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }

            when (aiSearchState) {
                is AiSearchUiState.Loading -> {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(vertical = 6.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = ElectricCyan
                        )
                        Text(
                            text = "Matching channels across live feeds & movies...",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                }

                is AiSearchUiState.Error -> {
                    Column(modifier = Modifier.padding(top = 4.dp)) {
                        Text(
                            text = aiSearchState.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = BroadcastCrimson
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Button(
                            onClick = onRetry,
                            colors = ButtonDefaults.buttonColors(containerColor = BroadcastCrimson),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                        ) {
                            Text("Retry AI Search", style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }

                is AiSearchUiState.Results -> {
                    Text(
                        text = aiSearchState.summary,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White,
                        modifier = Modifier.padding(top = 4.dp, bottom = 6.dp)
                    )
                    if (aiSearchState.matchedChannels.isEmpty()) {
                        Text(
                            text = "No exact catalog match found. Try another sport, language, or title.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    } else {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(aiSearchState.matchedChannels, key = { "ai_${it.id}" }) { ch ->
                                val isActive = currentChannel?.streamUrl == ch.streamUrl
                                Surface(
                                    color = if (isActive) BroadcastCrimson.copy(alpha = 0.25f) else ElevatedSlate,
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(
                                        1.dp,
                                        if (isActive) BroadcastCrimson else ElectricCyan.copy(alpha = 0.35f)
                                    ),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .clickable { onSelectChannel(ch) }
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                                    ) {
                                        AsyncImage(
                                            model = ch.logoUrl,
                                            contentDescription = ch.name,
                                            modifier = Modifier
                                                .size(22.dp)
                                                .clip(CircleShape)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = ch.name,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = Color.White,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                AiSearchUiState.Idle -> Unit
            }
        }
    }
}

@Composable
private fun SidebarPreviewPanel(
    previewChannel: Channel?,
    currentChannel: Channel?,
    isPreviewPinned: Boolean,
    previewPlayer: ChannelPreviewPlayer?,
    previewPlayerState: PreviewPlayerState,
    onWatchChannel: (Channel) -> Unit,
    onClearPreview: () -> Unit,
    onToggleMute: () -> Unit,
    onPanelHoverChanged: (Boolean) -> Unit
) {
    val targetChannel = previewChannel ?: currentChannel
    val isPreviewingOther = previewChannel != null && previewChannel.streamUrl != currentChannel?.streamUrl
    val hasExplicitPreview = previewChannel != null
    val isLiveVideoVisible = isPreviewingOther &&
        previewPlayer != null &&
        previewPlayerState.isVideoReady &&
        previewPlayerState.activeUrl == previewChannel?.streamUrl
    val fallbackAlpha by animateFloatAsState(
        targetValue = if (isLiveVideoVisible) 0f else 1f,
        animationSpec = tween(durationMillis = 200),
        label = "preview_poster_alpha"
    )

    var localTextureView by remember { mutableStateOf<TextureView?>(null) }
    if (previewPlayer != null) {
        DisposableEffect(previewPlayer, localTextureView) {
            val tv = localTextureView
            onDispose {
                previewPlayer.detachTextureView(tv)
            }
        }
    }

    Surface(
        color = CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(
            width = 1.dp,
            color = if (isPreviewingOther) ElectricCyan.copy(alpha = 0.65f) else CardBorder
        ),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .padding(top = 10.dp)
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        when (event.type) {
                            PointerEventType.Enter -> onPanelHoverChanged(true)
                            PointerEventType.Exit -> onPanelHoverChanged(false)
                        }
                    }
                }
            }
            .testTag("sidebar_preview_panel")
    ) {
        if (targetChannel == null) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 12.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Visibility,
                    contentDescription = "Sidebar preview",
                    tint = ElectricCyan,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = stringResource(R.string.preview_hint),
                    style = MaterialTheme.typography.labelSmall,
                    color = TextMuted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        } else {
            val ch = targetChannel
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .width(148.dp)
                        .height(84.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    ElectricCyan.copy(alpha = 0.16f),
                                    Color(0xFF070B12)
                                )
                            )
                        )
                        .border(
                            width = 1.dp,
                            color = if (isLiveVideoVisible) ElectricCyan.copy(alpha = 0.7f) else CardBorder,
                            shape = RoundedCornerShape(8.dp)
                        )
                        .clickable(enabled = isPreviewingOther) { onWatchChannel(ch) }
                ) {
                    if (previewPlayer != null && isPreviewingOther) {
                        AndroidView(
                            factory = { ctx ->
                                TextureView(ctx).apply {
                                    localTextureView = this
                                    previewPlayer.attachTextureView(this)
                                }
                            },
                            update = { tv ->
                                localTextureView = tv
                                previewPlayer.attachTextureView(tv)
                            },
                            modifier = Modifier
                                .fillMaxSize()
                                .testTag("sidebar_preview_video")
                        )
                    }

                    if (fallbackAlpha > 0.01f) {
                        AsyncImage(
                            model = ch.logoUrl.ifBlank {
                                if (ch.isMovie) M3uRepository.DEFAULT_MOVIE_POSTER
                                else M3uRepository.DEFAULT_CHANNEL_LOGO
                            },
                            contentDescription = ch.name,
                            contentScale = if (ch.isMovie) ContentScale.Crop else ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxSize()
                                .alpha(fallbackAlpha)
                                .background(Color(0xFF070B12))
                                .padding(if (ch.isMovie) 0.dp else 8.dp)
                        )
                    }

                    if (isPreviewingOther && previewPlayerState.isBuffering && !isLiveVideoVisible) {
                        CircularProgressIndicator(
                            color = ElectricCyan,
                            strokeWidth = 2.dp,
                            modifier = Modifier
                                .size(18.dp)
                                .align(Alignment.Center)
                        )
                    }

                    Surface(
                        color = when {
                            isLiveVideoVisible -> BroadcastCrimson
                            ch.isMovie -> AmberGold
                            else -> BroadcastCrimson
                        },
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(4.dp)
                    ) {
                        Text(
                            text = when {
                                isLiveVideoVisible -> stringResource(R.string.preview_live_badge)
                                ch.isMovie -> "VOD"
                                else -> "LIVE"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (!isLiveVideoVisible && ch.isMovie) Color(0xFF080C14) else Color.White,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                        )
                    }

                    if (isPreviewingOther && previewPlayer != null) {
                        Surface(
                            color = Color.Black.copy(alpha = 0.65f),
                            shape = CircleShape,
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(4.dp)
                                .size(26.dp)
                                .clip(CircleShape)
                                .clickable(onClick = onToggleMute)
                                .testTag("preview_mute_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (previewPlayerState.isMuted) {
                                        Icons.AutoMirrored.Filled.VolumeOff
                                    } else {
                                        Icons.AutoMirrored.Filled.VolumeUp
                                    },
                                    contentDescription = stringResource(
                                        if (previewPlayerState.isMuted) R.string.preview_unmute else R.string.preview_mute
                                    ),
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                }

                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = when {
                                isPreviewPinned -> "PINNED PREVIEW"
                                isPreviewingOther -> "PREVIEWING"
                                else -> "NOW WATCHING"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isPreviewingOther || isPreviewPinned) ElectricCyan else LiveEmerald,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                        if (hasExplicitPreview) {
                            IconButton(
                                onClick = onClearPreview,
                                modifier = Modifier
                                    .size(28.dp)
                                    .testTag("clear_preview_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Clear preview",
                                    tint = TextMuted,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                    Text(
                        text = ch.name,
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    val subtitle = buildString {
                        append(ch.group.ifBlank { "Live TV" })
                        if (ch.tmdbYear.isNotBlank()) append(" • ${ch.tmdbYear}")
                        if (ch.tmdbRating.isNotBlank()) append(" • ★ ${ch.tmdbRating}")
                    }
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = TextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (isPreviewingOther) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Button(
                            onClick = { onWatchChannel(ch) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BroadcastCrimson,
                                contentColor = Color.White
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier
                                .height(30.dp)
                                .testTag("preview_watch_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.PlayArrow,
                                contentDescription = null,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = stringResource(R.string.preview_watch_now),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun CenterPreviewPopup(
    previewChannel: Channel,
    currentChannel: Channel?,
    isPreviewPinned: Boolean,
    previewPlayer: ChannelPreviewPlayer?,
    previewPlayerState: PreviewPlayerState,
    onWatchChannel: (Channel) -> Unit,
    onClearPreview: () -> Unit,
    onToggleMute: () -> Unit,
    onPanelHoverChanged: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    val isPreviewingOther = previewChannel.streamUrl != currentChannel?.streamUrl
    val isLiveVideoVisible = isPreviewingOther &&
        previewPlayer != null &&
        previewPlayerState.isVideoReady &&
        previewPlayerState.activeUrl == previewChannel.streamUrl
    val fallbackAlpha by animateFloatAsState(
        targetValue = if (isLiveVideoVisible) 0f else 1f,
        animationSpec = tween(durationMillis = 200),
        label = "center_popup_poster_alpha"
    )
    var localTextureView by remember { mutableStateOf<TextureView?>(null) }
    if (previewPlayer != null) {
        DisposableEffect(previewPlayer, localTextureView) {
            val tv = localTextureView
            onDispose {
                previewPlayer.detachTextureView(tv)
            }
        }
    }

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .fillMaxSize()
            .then(
                if (isPreviewPinned) {
                    Modifier
                        .background(Color.Black.copy(alpha = 0.56f))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = onClearPreview
                        )
                } else {
                    Modifier
                }
            )
            .padding(16.dp)
    ) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.5.dp, ElectricCyan.copy(alpha = 0.72f)),
            tonalElevation = 8.dp,
            shadowElevation = 18.dp,
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 420.dp)
                .pointerInput(previewChannel.id) {
                    awaitPointerEventScope {
                        while (true) {
                            val event = awaitPointerEvent()
                            when (event.type) {
                                PointerEventType.Enter -> onPanelHoverChanged(true)
                                PointerEventType.Exit -> onPanelHoverChanged(false)
                            }
                        }
                    }
                }
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {}
                )
                .testTag("center_preview_popup")
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = if (isPreviewPinned) "PINNED PREVIEW" else "LIVE PREVIEW",
                        style = MaterialTheme.typography.labelSmall,
                        color = ElectricCyan,
                        fontWeight = FontWeight.Bold
                    )
                    IconButton(
                        onClick = onClearPreview,
                        modifier = Modifier
                            .size(32.dp)
                            .testTag("center_preview_close_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = stringResource(R.string.preview_close),
                            tint = TextMuted,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    ElectricCyan.copy(alpha = 0.16f),
                                    Color(0xFF070B12)
                                )
                            )
                        )
                        .border(
                            width = 1.dp,
                            color = if (isLiveVideoVisible) ElectricCyan.copy(alpha = 0.7f) else CardBorder,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clickable(enabled = isPreviewingOther) { onWatchChannel(previewChannel) }
                ) {
                    if (previewPlayer != null && isPreviewingOther) {
                        AndroidView(
                            factory = { ctx ->
                                TextureView(ctx).apply {
                                    localTextureView = this
                                    previewPlayer.attachTextureView(this)
                                }
                            },
                            update = { tv ->
                                localTextureView = tv
                                previewPlayer.attachTextureView(tv)
                            },
                            modifier = Modifier
                                .fillMaxSize()
                                .testTag("center_preview_video")
                        )
                    }

                    if (fallbackAlpha > 0.01f) {
                        AsyncImage(
                            model = previewChannel.logoUrl.ifBlank {
                                if (previewChannel.isMovie) M3uRepository.DEFAULT_MOVIE_POSTER
                                else M3uRepository.DEFAULT_CHANNEL_LOGO
                            },
                            contentDescription = previewChannel.name,
                            contentScale = if (previewChannel.isMovie) ContentScale.Crop else ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxSize()
                                .alpha(fallbackAlpha)
                                .background(Color(0xFF070B12))
                                .padding(if (previewChannel.isMovie) 0.dp else 16.dp)
                        )
                    }

                    if (isPreviewingOther && previewPlayerState.isBuffering && !isLiveVideoVisible) {
                        CircularProgressIndicator(
                            color = ElectricCyan,
                            strokeWidth = 2.dp,
                            modifier = Modifier
                                .size(24.dp)
                                .align(Alignment.Center)
                        )
                    }

                    Surface(
                        color = when {
                            isLiveVideoVisible -> BroadcastCrimson
                            previewChannel.isMovie -> AmberGold
                            else -> BroadcastCrimson
                        },
                        shape = RoundedCornerShape(5.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(8.dp)
                    ) {
                        Text(
                            text = when {
                                isLiveVideoVisible -> stringResource(R.string.preview_live_badge)
                                previewChannel.isMovie -> "VOD"
                                else -> "LIVE"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (!isLiveVideoVisible && previewChannel.isMovie) Color(0xFF080C14) else Color.White,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }

                    if (isPreviewingOther && previewPlayer != null) {
                        Surface(
                            color = Color.Black.copy(alpha = 0.7f),
                            shape = CircleShape,
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(8.dp)
                                .size(34.dp)
                                .clip(CircleShape)
                                .clickable(onClick = onToggleMute)
                                .testTag("center_preview_mute_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (previewPlayerState.isMuted) {
                                        Icons.AutoMirrored.Filled.VolumeOff
                                    } else {
                                        Icons.AutoMirrored.Filled.VolumeUp
                                    },
                                    contentDescription = stringResource(
                                        if (previewPlayerState.isMuted) R.string.preview_unmute else R.string.preview_mute
                                    ),
                                    tint = Color.White,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = previewChannel.name,
                            style = MaterialTheme.typography.titleSmall,
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        val subtitle = buildString {
                            append(previewChannel.group.ifBlank { "Live TV" })
                            if (previewChannel.tmdbYear.isNotBlank()) append(" • ${previewChannel.tmdbYear}")
                            if (previewChannel.tmdbRating.isNotBlank()) append(" • ★ ${previewChannel.tmdbRating}")
                        }
                        Text(
                            text = subtitle,
                            style = MaterialTheme.typography.labelSmall,
                            color = TextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    if (isPreviewingOther) {
                        Button(
                            onClick = { onWatchChannel(previewChannel) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = BroadcastCrimson,
                                contentColor = Color.White
                            ),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .height(38.dp)
                                .testTag("center_preview_watch_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.PlayArrow,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = stringResource(R.string.preview_watch_now),
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StreamHealthSummaryBar(
    liveCount: Int,
    offlineCount: Int,
    maintCount: Int,
    isPolling: Boolean,
    lastPollAtMs: Long,
    onRefreshStatus: () -> Unit
) {
    Surface(
        color = CardSlate.copy(alpha = 0.72f),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, if (isPolling) ElectricCyan.copy(alpha = 0.5f) else CardBorder),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .padding(bottom = 6.dp)
            .testTag("stream_health_summary_bar")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                SummaryDotCount(color = LiveEmerald, count = liveCount, label = "Live")
                SummaryDotCount(color = BroadcastCrimson, count = offlineCount, label = "Offline")
                SummaryDotCount(color = AmberGold, count = maintCount, label = "Maint")
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .clickable(onClick = onRefreshStatus)
                    .padding(horizontal = 6.dp, vertical = 2.dp)
                    .testTag("stream_health_sync_pill")
            ) {
                if (isPolling) {
                    CircularProgressIndicator(
                        color = ElectricCyan,
                        strokeWidth = 1.5.dp,
                        modifier = Modifier.size(11.dp)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Poll visible stream status",
                        tint = ElectricCyan,
                        modifier = Modifier.size(13.dp)
                    )
                }
                Text(
                    text = when {
                        isPolling -> "Checking..."
                        lastPollAtMs > 0L -> "Auto 60s"
                        else -> "60s Poll"
                    },
                    style = MaterialTheme.typography.labelSmall,
                    color = ElectricCyan,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun SummaryDotCount(
    color: Color,
    count: Int,
    label: String
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(color)
        )
        Text(
            text = "$count $label",
            style = MaterialTheme.typography.labelSmall,
            color = TextMuted,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
private fun StreamHealthBadge(
    status: StreamHealthStatus?,
    compact: Boolean = false,
    modifier: Modifier = Modifier
) {
    val resolved = status ?: return
    val (bgColor, dotColor, label) = when (resolved) {
        StreamHealthStatus.LIVE -> Triple(LiveEmerald.copy(alpha = 0.88f), Color.White, "Live")
        StreamHealthStatus.OFFLINE -> Triple(BroadcastCrimson.copy(alpha = 0.9f), Color.White, "Offline")
        StreamHealthStatus.MAINTENANCE -> Triple(AmberGold.copy(alpha = 0.92f), Color(0xFF050816), "Maintenance")
        StreamHealthStatus.CHECKING -> Triple(CardSlateActive.copy(alpha = 0.88f), ElectricCyan, "Checking")
    }
    val textColor = if (resolved == StreamHealthStatus.MAINTENANCE) Color(0xFF050816) else Color.White

    Surface(
        color = bgColor,
        shape = RoundedCornerShape(999.dp),
        modifier = modifier.testTag("stream_health_badge_${resolved.name.lowercase()}")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp),
            modifier = Modifier.padding(
                horizontal = if (compact) 5.dp else 6.dp,
                vertical = if (compact) 1.dp else 2.dp
            )
        ) {
            Box(
                modifier = Modifier
                    .size(if (compact) 5.dp else 6.dp)
                    .clip(CircleShape)
                    .background(dotColor)
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontSize = if (compact) 9.sp else 10.sp),
                fontWeight = FontWeight.Bold,
                color = textColor,
                maxLines = 1
            )
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun LiveChannelCard(
    index: Int,
    channel: Channel,
    isActive: Boolean,
    isPreviewed: Boolean,
    isFavorite: Boolean,
    healthStatus: StreamHealthStatus? = null,
    currentProgramTitle: String? = null,
    currentProgramProgress: Float = 0f,
    showInlinePreview: Boolean = false,
    isPreviewPinned: Boolean = false,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onTogglePreviewMute: () -> Unit = {},
    onClearPreview: () -> Unit = {},
    onSelect: () -> Unit,
    onHoverPreview: () -> Unit,
    onHoverClear: () -> Unit,
    onFocusPreview: () -> Unit,
    onPinPreview: () -> Unit,
    onToggleFavorite: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    var isFocused by remember { mutableStateOf(false) }
    val borderColor = when {
        isActive -> NeonViolet
        isFocused || isPreviewed -> ElectricCyan
        else -> CardBorder
    }
    val isInlineVideoVisible = showInlinePreview &&
        previewPlayer != null &&
        previewPlayerState.isVideoReady &&
        previewPlayerState.activeUrl == channel.streamUrl
    val posterAlpha by animateFloatAsState(
        targetValue = if (isInlineVideoVisible) 0f else 1f,
        animationSpec = tween(durationMillis = 180),
        label = "card_logo_preview_alpha"
    )
    val logoBoxHeight by animateDpAsState(
        targetValue = if (showInlinePreview) 66.dp else 56.dp,
        animationSpec = tween(durationMillis = 180),
        label = "card_logo_height"
    )
    var localTextureView by remember { mutableStateOf<TextureView?>(null) }
    if (showInlinePreview && previewPlayer != null) {
        DisposableEffect(previewPlayer, localTextureView) {
            val tv = localTextureView
            onDispose {
                previewPlayer.detachTextureView(tv)
            }
        }
    }

    Surface(
        color = if (isActive) CardSlateActive else CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(if (isActive || isFocused || isPreviewed) 1.5.dp else 1.dp, borderColor),
        modifier = Modifier
            .fillMaxWidth()
            .pointerInput(channel.id) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        when (event.type) {
                            PointerEventType.Enter -> onHoverPreview()
                            PointerEventType.Exit -> onHoverClear()
                        }
                    }
                }
            }
            .onFocusChanged {
                isFocused = it.isFocused
                if (it.isFocused) onFocusPreview()
            }
            .focusable()
            .clip(RoundedCornerShape(12.dp))
            .combinedClickable(
                onClick = onSelect,
                onLongClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    onPinPreview()
                }
            )
            .testTag("channel_card_${channel.id}")
    ) {
        Box(modifier = Modifier.padding(8.dp)) {
            Text(
                text = "#$index",
                style = MaterialTheme.typography.labelSmall,
                color = if (isActive) ElectricCyan else TextDim,
                modifier = Modifier.align(Alignment.TopStart)
            )
            IconButton(
                onClick = onToggleFavorite,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .size(32.dp)
            ) {
                Icon(
                    imageVector = if (isFavorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                    contentDescription = if (isFavorite) "Remove favorite" else "Add favorite",
                    tint = if (isFavorite) BroadcastCrimson else TextDim,
                    modifier = Modifier.size(16.dp)
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 20.dp, bottom = 2.dp)
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(logoBoxHeight)
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            Brush.linearGradient(
                                colors = if (showInlinePreview) {
                                    listOf(Color(0xFF070B12), Color(0xFF0A1026))
                                } else {
                                    listOf(NeonViolet.copy(alpha = 0.12f), NeonBlue.copy(alpha = 0.08f))
                                }
                            )
                        )
                        .then(
                            if (showInlinePreview) {
                                Modifier.border(
                                    width = 1.dp,
                                    color = ElectricCyan.copy(alpha = 0.65f),
                                    shape = RoundedCornerShape(10.dp)
                                )
                            } else {
                                Modifier
                            }
                        )
                ) {
                    if (showInlinePreview && previewPlayer != null) {
                        AndroidView(
                            factory = { ctx ->
                                TextureView(ctx).apply {
                                    localTextureView = this
                                    previewPlayer.attachTextureView(this)
                                }
                            },
                            update = { tv ->
                                localTextureView = tv
                                previewPlayer.attachTextureView(tv)
                            },
                            modifier = Modifier
                                .fillMaxSize()
                                .testTag("card_logo_preview_video_${channel.id}")
                        )
                    }

                    if (posterAlpha > 0.01f) {
                        AsyncImage(
                            model = channel.logoUrl.ifBlank { M3uRepository.DEFAULT_CHANNEL_LOGO },
                            contentDescription = channel.name,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .size(if (showInlinePreview) 44.dp else 40.dp)
                                .alpha(posterAlpha)
                                .padding(2.dp)
                        )
                    }

                    if (showInlinePreview && previewPlayerState.isBuffering && !isInlineVideoVisible) {
                        CircularProgressIndicator(
                            color = ElectricCyan,
                            strokeWidth = 2.dp,
                            modifier = Modifier
                                .size(16.dp)
                                .align(Alignment.Center)
                        )
                    }

                    if (isInlineVideoVisible) {
                        Surface(
                            color = BroadcastCrimson,
                            shape = RoundedCornerShape(4.dp),
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .padding(3.dp)
                        ) {
                            Text(
                                text = stringResource(R.string.preview_live_badge),
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                            )
                        }
                    } else if (healthStatus != null) {
                        StreamHealthBadge(
                            status = healthStatus,
                            compact = true,
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(3.dp)
                        )
                    }

                    if (showInlinePreview && isPreviewPinned) {
                        Surface(
                            color = Color.Black.copy(alpha = 0.7f),
                            shape = CircleShape,
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(3.dp)
                                .size(22.dp)
                                .clip(CircleShape)
                                .clickable(onClick = onClearPreview)
                                .testTag("card_logo_preview_close_${channel.id}")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = stringResource(R.string.preview_close),
                                    tint = Color.White,
                                    modifier = Modifier.size(12.dp)
                                )
                            }
                        }
                    }

                    if (showInlinePreview && previewPlayer != null) {
                        Surface(
                            color = Color.Black.copy(alpha = 0.7f),
                            shape = CircleShape,
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(3.dp)
                                .size(22.dp)
                                .clip(CircleShape)
                                .clickable(onClick = onTogglePreviewMute)
                                .testTag("card_logo_preview_mute_${channel.id}")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = if (previewPlayerState.isMuted) {
                                        Icons.AutoMirrored.Filled.VolumeOff
                                    } else {
                                        Icons.AutoMirrored.Filled.VolumeUp
                                    },
                                    contentDescription = stringResource(
                                        if (previewPlayerState.isMuted) R.string.preview_unmute else R.string.preview_mute
                                    ),
                                    tint = Color.White,
                                    modifier = Modifier.size(12.dp)
                                )
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = channel.name,
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White,
                    maxLines = 2,
                    minLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = channel.group,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextDim,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (!currentProgramTitle.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = currentProgramTitle,
                        style = MaterialTheme.typography.labelSmall,
                        color = ElectricCyan,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(3.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(3.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(Color.White.copy(alpha = 0.12f))
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(currentProgramProgress.coerceIn(0.03f, 1f))
                                .height(3.dp)
                                .background(
                                    Brush.horizontalGradient(
                                        listOf(ElectricCyan, NeonViolet)
                                    )
                                )
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun MoviePosterCard(
    channel: Channel,
    isActive: Boolean,
    isPreviewed: Boolean,
    isFavorite: Boolean,
    healthStatus: StreamHealthStatus? = null,
    playbackPosition: PlaybackPosition?,
    showInlinePreview: Boolean = false,
    isPreviewPinned: Boolean = false,
    previewPlayer: ChannelPreviewPlayer? = null,
    previewPlayerState: PreviewPlayerState = PreviewPlayerState(),
    onTogglePreviewMute: () -> Unit = {},
    onClearPreview: () -> Unit = {},
    onSelect: () -> Unit,
    onHoverPreview: () -> Unit,
    onHoverClear: () -> Unit,
    onFocusPreview: () -> Unit,
    onPinPreview: () -> Unit,
    onToggleFavorite: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    var isFocused by remember { mutableStateOf(false) }
    val borderColor = when {
        isActive -> BroadcastCrimson
        isFocused || isPreviewed -> ElectricCyan
        else -> CardBorder
    }
    val isInlineVideoVisible = showInlinePreview &&
        previewPlayer != null &&
        previewPlayerState.isVideoReady &&
        previewPlayerState.activeUrl == channel.streamUrl
    val posterAlpha by animateFloatAsState(
        targetValue = if (isInlineVideoVisible) 0f else 1f,
        animationSpec = tween(durationMillis = 180),
        label = "movie_poster_preview_alpha"
    )
    var localTextureView by remember { mutableStateOf<TextureView?>(null) }
    if (showInlinePreview && previewPlayer != null) {
        DisposableEffect(previewPlayer, localTextureView) {
            val tv = localTextureView
            onDispose {
                previewPlayer.detachTextureView(tv)
            }
        }
    }

    Surface(
        color = if (isActive) CardSlateActive else CardSlate,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(if (isActive || isFocused || isPreviewed) 1.5.dp else 1.dp, borderColor),
        modifier = Modifier
            .fillMaxWidth()
            .pointerInput(channel.id) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        when (event.type) {
                            PointerEventType.Enter -> onHoverPreview()
                            PointerEventType.Exit -> onHoverClear()
                        }
                    }
                }
            }
            .onFocusChanged {
                isFocused = it.isFocused
                if (it.isFocused) onFocusPreview()
            }
            .focusable()
            .clip(RoundedCornerShape(12.dp))
            .combinedClickable(
                onClick = onSelect,
                onLongClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    onPinPreview()
                }
            )
            .testTag("movie_card_${channel.id}")
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(2f / 3f)
                    .background(Color(0xFF0A0F1A))
            ) {
                if (showInlinePreview && previewPlayer != null) {
                    AndroidView(
                        factory = { ctx ->
                            TextureView(ctx).apply {
                                localTextureView = this
                                previewPlayer.attachTextureView(this)
                            }
                        },
                        update = { tv ->
                            localTextureView = tv
                            previewPlayer.attachTextureView(tv)
                        },
                        modifier = Modifier
                            .fillMaxSize()
                            .testTag("movie_card_preview_video_${channel.id}")
                    )
                }

                if (posterAlpha > 0.01f) {
                    AsyncImage(
                        model = channel.logoUrl.ifBlank { M3uRepository.DEFAULT_MOVIE_POSTER },
                        contentDescription = channel.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxSize()
                            .alpha(posterAlpha)
                    )
                }

                if (showInlinePreview && previewPlayerState.isBuffering && !isInlineVideoVisible) {
                    CircularProgressIndicator(
                        color = ElectricCyan,
                        strokeWidth = 2.dp,
                        modifier = Modifier
                            .size(20.dp)
                            .align(Alignment.Center)
                    )
                }

                if (isInlineVideoVisible) {
                    Surface(
                        color = BroadcastCrimson,
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.preview_live_badge),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                } else if (channel.tmdbYear.isNotBlank()) {
                    Surface(
                        color = Color.Black.copy(alpha = 0.72f),
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = channel.tmdbYear,
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                }
                if (showInlinePreview && isPreviewPinned) {
                    Surface(
                        color = Color.Black.copy(alpha = 0.72f),
                        shape = CircleShape,
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(6.dp)
                            .size(24.dp)
                            .clip(CircleShape)
                            .clickable(onClick = onClearPreview)
                            .testTag("movie_card_preview_close_${channel.id}")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = stringResource(R.string.preview_close),
                                tint = Color.White,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                    }
                } else if (channel.tmdbRating.isNotBlank()) {
                    Surface(
                        color = Color.Black.copy(alpha = 0.72f),
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(6.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Star,
                                contentDescription = null,
                                tint = StarGold,
                                modifier = Modifier.size(11.dp)
                            )
                            Spacer(modifier = Modifier.width(2.dp))
                            Text(
                                text = channel.tmdbRating,
                                style = MaterialTheme.typography.labelSmall,
                                color = StarGold
                            )
                        }
                    }
                }

                if (showInlinePreview && previewPlayer != null) {
                    Surface(
                        color = Color.Black.copy(alpha = 0.72f),
                        shape = CircleShape,
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(6.dp)
                            .size(26.dp)
                            .clip(CircleShape)
                            .clickable(onClick = onTogglePreviewMute)
                            .testTag("movie_card_preview_mute_${channel.id}")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = if (previewPlayerState.isMuted) {
                                    Icons.AutoMirrored.Filled.VolumeOff
                                } else {
                                    Icons.AutoMirrored.Filled.VolumeUp
                                },
                                contentDescription = stringResource(
                                    if (previewPlayerState.isMuted) R.string.preview_unmute else R.string.preview_mute
                                ),
                                tint = Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                    }
                }

                if (!(showInlinePreview && previewPlayer != null) && healthStatus != null) {
                    StreamHealthBadge(
                        status = healthStatus,
                        compact = true,
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(6.dp)
                    )
                }

                IconButton(
                    onClick = onToggleFavorite,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .size(34.dp)
                ) {
                    Icon(
                        imageVector = if (isFavorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                        contentDescription = "Favorite movie",
                        tint = if (isFavorite) BroadcastCrimson else Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                }

                if (playbackPosition != null && playbackPosition.durationMs > 0L) {
                    val progress = (playbackPosition.positionMs.toFloat() / playbackPosition.durationMs.toFloat())
                        .coerceIn(0f, 1f)
                    LinearProgressIndicator(
                        progress = { progress },
                        color = NeonViolet,
                        trackColor = Color.White.copy(alpha = 0.2f),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(3.dp)
                            .align(Alignment.BottomCenter)
                    )
                }
            }
            Text(
                text = channel.name,
                style = MaterialTheme.typography.labelMedium,
                color = Color.White,
                maxLines = 2,
                minLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)
            )
        }
    }
}

@Composable
private fun NowWatchingEpgShowcaseBar(
    channel: Channel,
    currentProgram: EpgProgram?,
    nextProgram: EpgProgram?,
    epgClockMs: Long,
    playbackPosition: PlaybackPosition?,
    hasAnyEpgLoaded: Boolean,
    isLoadingEpg: Boolean,
    onOpenTvGuide: () -> Unit
) {
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }

    Surface(
        color = CardSlate.copy(alpha = 0.92f),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.36f)),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(enabled = !channel.isMovie, onClick = onOpenTvGuide)
            .testTag("now_watching_epg_bar")
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 9.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .width(68.dp)
                        .height(44.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(ObsidianBg)
                        .border(1.dp, CardBorder, RoundedCornerShape(8.dp))
                ) {
                    AsyncImage(
                        model = channel.logoUrl.ifBlank {
                            if (channel.isMovie) M3uRepository.DEFAULT_MOVIE_POSTER
                            else M3uRepository.DEFAULT_CHANNEL_LOGO
                        },
                        contentDescription = channel.name,
                        contentScale = if (channel.isMovie) ContentScale.Crop else ContentScale.Fit,
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(if (channel.isMovie) 0.dp else 4.dp)
                    )
                    Surface(
                        color = if (channel.isMovie) NeonViolet else BroadcastCrimson,
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(3.dp)
                    ) {
                        Text(
                            text = if (channel.isMovie) "VOD" else "LIVE",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                        )
                    }
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(LiveEmerald)
                        )
                        Text(
                            text = stringResource(R.string.now_watching_label),
                            style = MaterialTheme.typography.labelSmall,
                            color = LiveEmerald,
                            fontWeight = FontWeight.ExtraBold
                        )
                        if (channel.group.isNotBlank()) {
                            Text(
                                text = "• ${channel.group}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                    Text(
                        text = channel.name,
                        style = MaterialTheme.typography.titleSmall,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (!channel.isMovie) {
                    Surface(
                        color = ElectricCyan.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable(onClick = onOpenTvGuide)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.CalendarMonth,
                                contentDescription = stringResource(R.string.tv_guide_label),
                                tint = ElectricCyan,
                                modifier = Modifier.size(13.dp)
                            )
                            Text(
                                text = stringResource(R.string.tv_guide_label),
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricCyan,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            if (channel.isMovie) {
                if (playbackPosition != null && playbackPosition.durationMs > 0L) {
                    val progress = (playbackPosition.positionMs.toFloat() / playbackPosition.durationMs.toFloat())
                        .coerceIn(0f, 1f)
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "On-Demand Playback",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricCyan
                            )
                            Text(
                                text = "${(progress * 100).toInt()}%",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextMuted
                            )
                        }
                        LinearProgressIndicator(
                            progress = { progress },
                            color = NeonViolet,
                            trackColor = Color.White.copy(alpha = 0.14f),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(4.dp)
                                .clip(RoundedCornerShape(999.dp))
                        )
                    }
                }
            } else {
                Surface(
                    color = ObsidianBg.copy(alpha = 0.72f),
                    shape = RoundedCornerShape(9.dp),
                    border = BorderStroke(1.dp, CardBorder.copy(alpha = 0.65f))
                ) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(5.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 7.dp)
                    ) {
                        if (currentProgram != null) {
                            val remainMins = ((currentProgram.endTimeMs - epgClockMs) / 60_000L)
                                .toInt()
                                .coerceAtLeast(1)
                            val timeWindow = "${timeFmt.format(Date(currentProgram.startTimeMs))} – ${timeFmt.format(Date(currentProgram.endTimeMs))} • ${remainMins}m left"
                            val progress = currentProgram.progressAt(epgClockMs).coerceIn(0.03f, 1f)

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Surface(
                                    color = ElectricCyan.copy(alpha = 0.2f),
                                    shape = RoundedCornerShape(4.dp)
                                ) {
                                    Text(
                                        text = "NOW",
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                        color = ElectricCyan,
                                        fontWeight = FontWeight.ExtraBold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                    )
                                }
                                Text(
                                    text = currentProgram.title,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = timeWindow,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ElectricCyan,
                                    maxLines = 1
                                )
                            }

                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(4.dp)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(Color.White.copy(alpha = 0.14f))
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth(progress)
                                        .height(4.dp)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(Brush.horizontalGradient(listOf(ElectricCyan, NeonViolet)))
                                )
                            }
                        } else {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Surface(
                                    color = LiveEmerald.copy(alpha = 0.18f),
                                    shape = RoundedCornerShape(4.dp)
                                ) {
                                    Text(
                                        text = "NOW",
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                        color = LiveEmerald,
                                        fontWeight = FontWeight.ExtraBold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                    )
                                }
                                Text(
                                    text = when {
                                        isLoadingEpg -> "Syncing XMLTV schedule..."
                                        hasAnyEpgLoaded -> "Live broadcast • ${timeFmt.format(Date(epgClockMs))}"
                                        else -> "Tap TV Guide to load XMLTV schedule"
                                    },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        if (nextProgram != null) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Surface(
                                    color = NeonViolet.copy(alpha = 0.24f),
                                    shape = RoundedCornerShape(4.dp)
                                ) {
                                    Text(
                                        text = stringResource(R.string.epg_next_up_label),
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                        color = Color(0xFFC4B5FD),
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                    )
                                }
                                Text(
                                    text = nextProgram.title,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = "${timeFmt.format(Date(nextProgram.startTimeMs))} – ${timeFmt.format(Date(nextProgram.endTimeMs))}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextDim,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
