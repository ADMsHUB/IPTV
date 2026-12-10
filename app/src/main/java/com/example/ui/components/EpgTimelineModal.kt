package com.example.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.SettingsInputAntenna
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.example.R
import com.example.data.M3uRepository
import com.example.data.XmltvRepository
import com.example.model.Channel
import com.example.model.EpgProgram
import com.example.model.EpgSource
import com.example.model.EpgSourceOrigin
import com.example.model.EpgTimelineFilter
import com.example.model.ShowReminder
import com.example.model.StreamHealthStatus
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.CardSlateActive
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextDim
import com.example.ui.theme.TextMuted
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.launch

private const val TIMELINE_WINDOW_HOURS = 12
private const val TIMELINE_SLOT_MINUTES = 30
private const val DP_PER_MINUTE = 2.6f
private val CHANNEL_RAIL_WIDTH = 116.dp
private val ROW_HEIGHT = 70.dp

@Composable
fun InAppShowReminderBanner(
    reminder: ShowReminder,
    onWatchNow: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }
    Surface(
        color = ElevatedSlate,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.5.dp, AmberGold.copy(alpha = 0.85f)),
        shadowElevation = 8.dp,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .testTag("in_app_reminder_banner")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
        ) {
            Surface(
                color = AmberGold.copy(alpha = 0.18f),
                shape = CircleShape,
                modifier = Modifier.size(38.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Default.NotificationsActive,
                        contentDescription = null,
                        tint = AmberGold,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${reminder.programTitle} • ${timeFmt.format(Date(reminder.startTimeMs))}",
                    style = MaterialTheme.typography.labelLarge,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${reminder.channelName} starts soon",
                    style = MaterialTheme.typography.bodySmall,
                    color = AmberGold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Button(
                onClick = onWatchNow,
                colors = ButtonDefaults.buttonColors(
                    containerColor = LiveEmerald,
                    contentColor = Color(0xFF041A10)
                ),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                modifier = Modifier.testTag("in_app_reminder_watch_button")
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Watch", fontWeight = FontWeight.Bold)
            }
            IconButton(
                onClick = onDismiss,
                modifier = Modifier
                    .size(36.dp)
                    .testTag("in_app_reminder_dismiss_button")
            ) {
                Icon(Icons.Default.Close, contentDescription = "Dismiss reminder", tint = TextMuted)
            }
        }
    }
}

@Composable
fun EpgTimelineModal(
    channels: List<Channel>,
    favorites: List<String>,
    streamHealthMap: Map<String, StreamHealthStatus>,
    epgProgramsByChannel: Map<String, List<EpgProgram>>,
    epgSources: List<EpgSource>,
    reminders: List<ShowReminder>,
    epgClockMs: Long,
    isLoadingEpg: Boolean,
    reminderIdResolver: (Channel, EpgProgram) -> String,
    onRefreshEpg: () -> Unit,
    onAddCustomXmltv: (String) -> Unit,
    onRemoveCustomXmltv: (String) -> Unit,
    onToggleReminder: (Channel, EpgProgram) -> Unit,
    onRemoveReminder: (String) -> Unit,
    onWatchChannel: (Channel) -> Unit,
    onTuneToReminder: (ShowReminder) -> Unit,
    onDismiss: () -> Unit
) {
    var searchText by remember { mutableStateOf("") }
    var selectedFilter by remember {
        mutableStateOf(
            if (epgProgramsByChannel.isNotEmpty()) EpgTimelineFilter.MATCHED else EpgTimelineFilter.ALL
        )
    }
    var showSourcesDrawer by remember { mutableStateOf(false) }
    var customUrlInput by remember { mutableStateOf("") }
    var selectedDetail by remember { mutableStateOf<Pair<Channel, EpgProgram>?>(null) }

    val timelineStartMs = remember(epgClockMs / 1_800_000L) {
        ((epgClockMs / 1_800_000L) * 1_800_000L) - 1_800_000L
    }
    val timelineEndMs = timelineStartMs + TIMELINE_WINDOW_HOURS * 3_600_000L
    val totalMinutes = (TIMELINE_WINDOW_HOURS * 60)
    val totalTrackWidth = (totalMinutes * DP_PER_MINUTE).dp
    val nowOffsetDp = (((epgClockMs - timelineStartMs).coerceAtLeast(0L) / 60_000f) * DP_PER_MINUTE).dp

    val hScrollState = rememberScrollState()
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    val jumpToNow: () -> Unit = {
        scope.launch {
            val targetPx = with(density) { (nowOffsetDp - 72.dp).coerceAtLeast(0.dp).toPx().toInt() }
            hScrollState.animateScrollTo(targetPx)
        }
    }

    LaunchedEffect(Unit) {
        val targetPx = with(density) { (nowOffsetDp - 48.dp).coerceAtLeast(0.dp).toPx().toInt() }
        hScrollState.scrollTo(targetPx)
    }

    val reminderIds = remember(reminders) { reminders.map { it.id }.toSet() }

    val filteredChannels = remember(
        channels,
        epgProgramsByChannel,
        favorites,
        searchText,
        selectedFilter,
        reminders,
        epgClockMs
    ) {
        val q = searchText.trim().lowercase(Locale.getDefault())
        channels.filter { ch ->
            if (ch.isMovie) return@filter false
            val key = XmltvRepository.channelMatchKey(ch)
            val progs = epgProgramsByChannel[key].orEmpty()
                .filter { it.endTimeMs >= timelineStartMs && it.startTimeMs <= timelineEndMs }

            val passesFilter = when (selectedFilter) {
                EpgTimelineFilter.ALL -> true
                EpgTimelineFilter.MATCHED -> progs.isNotEmpty()
                EpgTimelineFilter.SPORTS -> ch.group.contains("sport", ignoreCase = true) ||
                    progs.any { it.category.contains("sport", ignoreCase = true) }
                EpgTimelineFilter.FAVORITES -> favorites.any { it.equals(ch.name, ignoreCase = true) }
                EpgTimelineFilter.REMINDERS -> reminders.any {
                    it.streamUrl == ch.streamUrl || it.channelId == ch.id
                }
            }
            if (!passesFilter) return@filter false
            if (q.isEmpty()) return@filter true

            ch.name.lowercase(Locale.getDefault()).contains(q) ||
                ch.group.lowercase(Locale.getDefault()).contains(q) ||
                progs.any { it.title.lowercase(Locale.getDefault()).contains(q) }
        }.take(120)
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false
        )
    ) {
        BackHandler {
            if (selectedDetail != null) {
                selectedDetail = null
            } else {
                onDismiss()
            }
        }

        Surface(
            color = ObsidianBg,
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .testTag("epg_timeline_modal")
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Header
                Surface(
                    color = ElevatedSlate,
                    border = BorderStroke(1.dp, CardBorder)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Default.CalendarMonth,
                                contentDescription = null,
                                tint = ElectricCyan,
                                modifier = Modifier.size(22.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Column {
                                Text(
                                    text = stringResource(R.string.epg_timeline_title),
                                    style = MaterialTheme.typography.titleMedium,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${epgProgramsByChannel.size} channels matched • ${reminders.size} reminders",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (epgProgramsByChannel.isNotEmpty()) LiveEmerald else TextMuted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Surface(
                                color = BroadcastCrimson.copy(alpha = 0.2f),
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, BroadcastCrimson.copy(alpha = 0.6f)),
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable(onClick = jumpToNow)
                                    .testTag("epg_jump_now_button")
                            ) {
                                Text(
                                    text = stringResource(R.string.epg_jump_to_now),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
                                )
                            }

                            IconButton(
                                onClick = { showSourcesDrawer = !showSourcesDrawer },
                                modifier = Modifier
                                    .size(44.dp)
                                    .testTag("epg_sources_toggle_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.SettingsInputAntenna,
                                    contentDescription = stringResource(R.string.epg_sources_label),
                                    tint = if (showSourcesDrawer) ElectricCyan else TextMuted
                                )
                            }

                            IconButton(
                                onClick = onRefreshEpg,
                                modifier = Modifier
                                    .size(44.dp)
                                    .testTag("epg_refresh_button")
                            ) {
                                if (isLoadingEpg) {
                                    CircularProgressIndicator(
                                        color = ElectricCyan,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(18.dp)
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.Default.Refresh,
                                        contentDescription = "Refresh XMLTV Guide",
                                        tint = ElectricCyan
                                    )
                                }
                            }

                            IconButton(
                                onClick = onDismiss,
                                modifier = Modifier
                                    .size(48.dp)
                                    .testTag("epg_close_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Close TV Guide",
                                    tint = Color.White
                                )
                            }
                        }
                    }
                }

                // Collapsible EPG Sources Manager
                AnimatedVisibility(visible = showSourcesDrawer) {
                    EpgSourcesDrawer(
                        sources = epgSources,
                        urlInput = customUrlInput,
                        onUrlInputChange = { customUrlInput = it },
                        onAddUrl = {
                            if (customUrlInput.isNotBlank()) {
                                onAddCustomXmltv(customUrlInput)
                                customUrlInput = ""
                            }
                        },
                        onRemoveCustomUrl = onRemoveCustomXmltv
                    )
                }

                // Search & Filter Bar
                Column(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(ElevatedSlate.copy(alpha = 0.65f))
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                ) {
                    OutlinedTextField(
                        value = searchText,
                        onValueChange = { searchText = it },
                        placeholder = { Text("Search channel or show title...") },
                        leadingIcon = {
                            Icon(Icons.Default.Search, contentDescription = null, tint = TextMuted)
                        },
                        trailingIcon = {
                            if (searchText.isNotEmpty()) {
                                IconButton(onClick = { searchText = "" }) {
                                    Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextMuted)
                                }
                            }
                        },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = ElectricCyan,
                            unfocusedBorderColor = CardBorder,
                            focusedTextColor = Color.White,
                            unfocusedTextColor = Color.White,
                            focusedContainerColor = CardSlate,
                            unfocusedContainerColor = CardSlate
                        ),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("epg_search_input")
                    )

                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(EpgTimelineFilter.entries) { filter ->
                            val selected = selectedFilter == filter
                            val label = if (filter == EpgTimelineFilter.REMINDERS && reminders.isNotEmpty()) {
                                "${filter.label} (${reminders.size})"
                            } else {
                                filter.label
                            }
                            FilterChip(
                                selected = selected,
                                onClick = { selectedFilter = filter },
                                label = { Text(label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = CardSlate,
                                    labelColor = TextMuted,
                                    selectedContainerColor = NeonViolet,
                                    selectedLabelColor = Color.White
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = selected,
                                    borderColor = CardBorder,
                                    selectedBorderColor = ElectricCyan
                                ),
                                modifier = Modifier.testTag("epg_filter_${filter.name.lowercase()}")
                            )
                        }
                    }
                }

                if (selectedFilter == EpgTimelineFilter.REMINDERS) {
                    RemindersListPane(
                        reminders = reminders,
                        epgClockMs = epgClockMs,
                        onTune = onTuneToReminder,
                        onRemove = onRemoveReminder,
                        onBrowseGuide = { selectedFilter = EpgTimelineFilter.ALL }
                    )
                } else {
                    // Synchronized Timeline Ruler Header
                    TimelineRulerHeader(
                        timelineStartMs = timelineStartMs,
                        totalTrackWidth = totalTrackWidth,
                        nowOffsetDp = nowOffsetDp,
                        scrollState = hScrollState
                    )

                    if (filteredChannels.isEmpty()) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(24.dp)
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.CalendarMonth,
                                    contentDescription = null,
                                    tint = ElectricCyan,
                                    modifier = Modifier.size(42.dp)
                                )
                                Text(
                                    text = if (isLoadingEpg) {
                                        "Fetching XMLTV program schedules..."
                                    } else if (selectedFilter == EpgTimelineFilter.MATCHED && epgProgramsByChannel.isEmpty()) {
                                        "No XMLTV schedule matched yet. Switch to 'All' or tap EPG Sources to add an XMLTV link."
                                    } else {
                                        "No channels match your current filter."
                                    },
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextMuted
                                )
                                if (selectedFilter == EpgTimelineFilter.MATCHED && epgProgramsByChannel.isEmpty()) {
                                    OutlinedButton(onClick = { showSourcesDrawer = true }) {
                                        Text("Add Custom XMLTV Link", color = ElectricCyan)
                                    }
                                }
                            }
                        }
                    } else {
                        LazyColumn(modifier = Modifier.fillMaxSize()) {
                            items(
                                items = filteredChannels,
                                key = { ch -> XmltvRepository.channelMatchKey(ch) }
                            ) { channel ->
                                val key = XmltvRepository.channelMatchKey(channel)
                                val programs = epgProgramsByChannel[key].orEmpty()
                                    .filter { it.endTimeMs > timelineStartMs && it.startTimeMs < timelineEndMs }
                                TimelineChannelRow(
                                    channel = channel,
                                    healthStatus = streamHealthMap[channel.streamUrl],
                                    programs = programs,
                                    timelineStartMs = timelineStartMs,
                                    timelineEndMs = timelineEndMs,
                                    totalTrackWidth = totalTrackWidth,
                                    nowOffsetDp = nowOffsetDp,
                                    epgClockMs = epgClockMs,
                                    scrollState = hScrollState,
                                    isReminded = { prog -> reminderIds.contains(reminderIdResolver(channel, prog)) },
                                    onWatchChannel = { onWatchChannel(channel) },
                                    onSelectProgram = { prog -> selectedDetail = channel to prog }
                                )
                            }
                        }
                    }
                }
            }
        }

        val activeDetail = selectedDetail
        if (activeDetail != null) {
            val (ch, prog) = activeDetail
            val isArmed = reminderIds.contains(reminderIdResolver(ch, prog))
            EpgProgramDetailDialog(
                channel = ch,
                program = prog,
                nowMs = epgClockMs,
                isReminded = isArmed,
                onWatchChannel = {
                    selectedDetail = null
                    onWatchChannel(ch)
                },
                onToggleReminder = {
                    onToggleReminder(ch, prog)
                },
                onDismiss = { selectedDetail = null }
            )
        }
    }
}

@Composable
private fun EpgSourcesDrawer(
    sources: List<EpgSource>,
    urlInput: String,
    onUrlInputChange: (String) -> Unit,
    onAddUrl: () -> Unit,
    onRemoveCustomUrl: (String) -> Unit
) {
    Surface(
        color = CardSlate,
        border = BorderStroke(1.dp, CardBorder),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .testTag("epg_sources_drawer")
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(12.dp)
        ) {
            Text(
                text = "XMLTV Program Sources (.xml / .xml.gz)",
                style = MaterialTheme.typography.titleSmall,
                color = Color.White
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                OutlinedTextField(
                    value = urlInput,
                    onValueChange = onUrlInputChange,
                    placeholder = { Text("https://.../guide.xml or .xml.gz") },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = ElectricCyan,
                        unfocusedBorderColor = CardBorder,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("epg_custom_url_input")
                )
                Button(
                    onClick = onAddUrl,
                    colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("epg_custom_url_add_button")
                ) {
                    Icon(Icons.Default.Add, contentDescription = "Add XMLTV URL", modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Add")
                }
            }
            sources.take(6).forEach { src ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(ElevatedSlate)
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "${src.label} • ${src.origin.label}",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = src.statusText,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (src.isError) BroadcastCrimson else if (src.matchedChannelCount > 0) LiveEmerald else TextMuted
                        )
                    }
                    if (src.origin == EpgSourceOrigin.CUSTOM) {
                        IconButton(
                            onClick = { onRemoveCustomUrl(src.url) },
                            modifier = Modifier.size(36.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.DeleteOutline,
                                contentDescription = "Remove custom XMLTV URL",
                                tint = BroadcastCrimson,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TimelineRulerHeader(
    timelineStartMs: Long,
    totalTrackWidth: Dp,
    nowOffsetDp: Dp,
    scrollState: ScrollState
) {
    val slotFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }
    val slotCount = (TIMELINE_WINDOW_HOURS * 60) / TIMELINE_SLOT_MINUTES
    val slotWidth = (TIMELINE_SLOT_MINUTES * DP_PER_MINUTE).dp

    Surface(
        color = ElevatedSlate,
        border = BorderStroke(1.dp, CardBorder)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .height(34.dp)
        ) {
            Box(
                contentAlignment = Alignment.CenterStart,
                modifier = Modifier
                    .width(CHANNEL_RAIL_WIDTH)
                    .fillMaxHeight()
                    .background(ElevatedSlate)
                    .padding(horizontal = 10.dp)
            ) {
                Text(
                    text = "CHANNELS",
                    style = MaterialTheme.typography.labelSmall,
                    color = ElectricCyan,
                    fontWeight = FontWeight.Bold
                )
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .horizontalScroll(scrollState)
            ) {
                Box(
                    modifier = Modifier
                        .width(totalTrackWidth)
                        .fillMaxHeight()
                ) {
                    Row(modifier = Modifier.fillMaxSize()) {
                        for (i in 0 until slotCount) {
                            val slotMs = timelineStartMs + i * TIMELINE_SLOT_MINUTES * 60_000L
                            Box(
                                contentAlignment = Alignment.CenterStart,
                                modifier = Modifier
                                    .width(slotWidth)
                                    .fillMaxHeight()
                                    .border(0.5.dp, CardBorder.copy(alpha = 0.45f))
                                    .padding(horizontal = 6.dp)
                            ) {
                                Text(
                                    text = slotFmt.format(Date(slotMs)),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextMuted
                                )
                            }
                        }
                    }

                    // NOW Marker Pill
                    Surface(
                        color = BroadcastCrimson,
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier
                            .offset(x = (nowOffsetDp - 16.dp).coerceAtLeast(0.dp))
                            .align(Alignment.CenterStart)
                    ) {
                        Text(
                            text = "NOW",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun TimelineChannelRow(
    channel: Channel,
    healthStatus: StreamHealthStatus?,
    programs: List<EpgProgram>,
    timelineStartMs: Long,
    timelineEndMs: Long,
    totalTrackWidth: Dp,
    nowOffsetDp: Dp,
    epgClockMs: Long,
    scrollState: ScrollState,
    isReminded: (EpgProgram) -> Boolean,
    onWatchChannel: () -> Unit,
    onSelectProgram: (EpgProgram) -> Unit
) {
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }

    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .height(ROW_HEIGHT)
            .border(0.5.dp, CardBorder.copy(alpha = 0.45f))
    ) {
        // Sticky Channel Rail Cell
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier
                .width(CHANNEL_RAIL_WIDTH)
                .fillMaxHeight()
                .background(CardSlate.copy(alpha = 0.88f))
                .clickable(onClick = onWatchChannel)
                .padding(horizontal = 8.dp)
                .testTag("epg_channel_rail_${channel.id}")
        ) {
            Box(modifier = Modifier.size(30.dp)) {
                AsyncImage(
                    model = channel.logoUrl.ifBlank { M3uRepository.DEFAULT_CHANNEL_LOGO },
                    contentDescription = channel.name,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(RoundedCornerShape(6.dp))
                        .background(ObsidianBg)
                )
                val dotColor = when (healthStatus) {
                    StreamHealthStatus.LIVE -> LiveEmerald
                    StreamHealthStatus.OFFLINE -> BroadcastCrimson
                    StreamHealthStatus.MAINTENANCE -> AmberGold
                    else -> TextDim
                }
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(dotColor)
                        .align(Alignment.BottomEnd)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = channel.name,
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = channel.group,
                    style = MaterialTheme.typography.labelSmall,
                    color = TextDim,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Scrollable Programme Track
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .horizontalScroll(scrollState)
        ) {
            Box(
                modifier = Modifier
                    .width(totalTrackWidth)
                    .fillMaxHeight()
                    .background(ObsidianBg)
            ) {
                if (programs.isEmpty()) {
                    Box(
                        contentAlignment = Alignment.CenterStart,
                        modifier = Modifier
                            .offset(x = nowOffsetDp)
                            .width(240.dp)
                            .fillMaxHeight()
                            .padding(vertical = 8.dp, horizontal = 4.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(CardSlate.copy(alpha = 0.35f))
                            .border(1.dp, CardBorder.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                            .clickable(onClick = onWatchChannel)
                            .padding(horizontal = 10.dp)
                    ) {
                        Text(
                            text = "Live Stream • Tap to Watch",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextDim,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                } else {
                    programs.forEach { prog ->
                        val clampedStart = prog.startTimeMs.coerceAtLeast(timelineStartMs)
                        val clampedEnd = prog.endTimeMs.coerceAtMost(timelineEndMs)
                        val startMin = (clampedStart - timelineStartMs) / 60_000f
                        val durMin = ((clampedEnd - clampedStart).coerceAtLeast(300_000L)) / 60_000f
                        val xOffset = (startMin * DP_PER_MINUTE).dp
                        val blockWidth = (durMin * DP_PER_MINUTE).dp.coerceAtLeast(48.dp)

                        val isAiring = prog.isAiringAt(epgClockMs)
                        val armed = isReminded(prog)
                        val blockBg = when {
                            isAiring -> ElectricCyan.copy(alpha = 0.16f)
                            armed -> AmberGold.copy(alpha = 0.15f)
                            else -> CardSlateActive.copy(alpha = 0.72f)
                        }
                        val blockBorder = when {
                            isAiring -> ElectricCyan
                            armed -> AmberGold
                            else -> CardBorder
                        }

                        Box(
                            modifier = Modifier
                                .offset(x = xOffset)
                                .width(blockWidth)
                                .fillMaxHeight()
                                .padding(vertical = 5.dp, horizontal = 2.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(blockBg)
                                .border(1.dp, blockBorder, RoundedCornerShape(8.dp))
                                .clickable { onSelectProgram(prog) }
                                .testTag("epg_program_tile_${prog.id}")
                        ) {
                            Column(
                                verticalArrangement = Arrangement.Center,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    if (armed) {
                                        Icon(
                                            imageVector = Icons.Default.NotificationsActive,
                                            contentDescription = "Reminder set",
                                            tint = AmberGold,
                                            modifier = Modifier.size(12.dp)
                                        )
                                    }
                                    Text(
                                        text = prog.title,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = Color.White,
                                        fontWeight = if (isAiring) FontWeight.Bold else FontWeight.Medium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = "${timeFmt.format(Date(prog.startTimeMs))}–${timeFmt.format(Date(prog.endTimeMs))}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (isAiring) ElectricCyan else TextMuted,
                                    maxLines = 1
                                )
                            }
                            if (isAiring) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth(prog.progressAt(epgClockMs).coerceIn(0.04f, 1f))
                                        .height(3.dp)
                                        .align(Alignment.BottomStart)
                                        .background(Brush.horizontalGradient(listOf(ElectricCyan, NeonViolet)))
                                )
                            }
                        }
                    }
                }

                // Vertical NOW Laser Cursor
                Box(
                    modifier = Modifier
                        .offset(x = nowOffsetDp)
                        .width(2.dp)
                        .fillMaxHeight()
                        .background(BroadcastCrimson)
                )
            }
        }
    }
}

@Composable
private fun RemindersListPane(
    reminders: List<ShowReminder>,
    epgClockMs: Long,
    onTune: (ShowReminder) -> Unit,
    onRemove: (String) -> Unit,
    onBrowseGuide: () -> Unit
) {
    val timeFmt = remember { SimpleDateFormat("EEE HH:mm", Locale.getDefault()) }

    if (reminders.isEmpty()) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Notifications,
                    contentDescription = null,
                    tint = AmberGold,
                    modifier = Modifier.size(40.dp)
                )
                Text(
                    text = "No show reminders set yet.",
                    style = MaterialTheme.typography.titleSmall,
                    color = Color.White
                )
                Text(
                    text = "Tap any upcoming broadcast in the TV Guide timeline to set a 5-minute pre-show alert.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
                Button(
                    onClick = onBrowseGuide,
                    colors = ButtonDefaults.buttonColors(containerColor = NeonViolet, contentColor = Color.White)
                ) {
                    Text("Browse TV Guide")
                }
            }
        }
        return
    }

    LazyColumn(
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.fillMaxSize()
    ) {
        items(reminders, key = { it.id }) { r ->
            val minsLeft = ((r.startTimeMs - epgClockMs) / 60_000L).toInt()
            Surface(
                color = CardSlate,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, AmberGold.copy(alpha = 0.5f))
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp)
                ) {
                    AsyncImage(
                        model = r.channelLogo.ifBlank { M3uRepository.DEFAULT_CHANNEL_LOGO },
                        contentDescription = r.channelName,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(ObsidianBg)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = r.programTitle,
                            style = MaterialTheme.typography.titleSmall,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${r.channelName} • ${timeFmt.format(Date(r.startTimeMs))}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                        Text(
                            text = when {
                                epgClockMs >= r.startTimeMs && epgClockMs < r.endTimeMs -> "Live Now"
                                minsLeft > 0 -> "Starts in $minsLeft min (alert 5m before)"
                                else -> "Starting soon"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (minsLeft <= 5) LiveEmerald else AmberGold
                        )
                    }
                    IconButton(onClick = { onTune(r) }) {
                        Icon(Icons.Default.PlayArrow, contentDescription = "Watch channel", tint = LiveEmerald)
                    }
                    IconButton(onClick = { onRemove(r.id) }) {
                        Icon(Icons.Default.DeleteOutline, contentDescription = "Cancel reminder", tint = BroadcastCrimson)
                    }
                }
            }
        }
    }
}

@Composable
private fun EpgProgramDetailDialog(
    channel: Channel,
    program: EpgProgram,
    nowMs: Long,
    isReminded: Boolean,
    onWatchChannel: () -> Unit,
    onToggleReminder: () -> Unit,
    onDismiss: () -> Unit
) {
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }
    val isAiring = program.isAiringAt(nowMs)
    val isUpcoming = program.isUpcomingAt(nowMs)
    val minsUntilStart = ((program.startTimeMs - nowMs) / 60_000L).toInt().coerceAtLeast(0)

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            color = ElevatedSlate,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.55f)),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("epg_program_detail_dialog")
        ) {
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(16.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        AsyncImage(
                            model = channel.logoUrl.ifBlank { M3uRepository.DEFAULT_CHANNEL_LOGO },
                            contentDescription = channel.name,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(ObsidianBg)
                        )
                        Column {
                            Text(
                                text = channel.name,
                                style = MaterialTheme.typography.titleSmall,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${timeFmt.format(Date(program.startTimeMs))} – ${timeFmt.format(Date(program.endTimeMs))} • ${program.durationMinutes()} min",
                                style = MaterialTheme.typography.labelSmall,
                                color = ElectricCyan
                            )
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close details", tint = TextMuted)
                    }
                }

                Surface(
                    color = if (isAiring) LiveEmerald.copy(alpha = 0.16f) else AmberGold.copy(alpha = 0.16f),
                    shape = RoundedCornerShape(999.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Schedule,
                            contentDescription = null,
                            tint = if (isAiring) LiveEmerald else AmberGold,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = when {
                                isAiring -> "LIVE NOW • ${(program.progressAt(nowMs) * 100).toInt()}% elapsed"
                                isUpcoming -> "Starts in $minsUntilStart min"
                                else -> "Broadcast ended"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isAiring) LiveEmerald else AmberGold,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Text(
                    text = program.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )

                if (program.subtitle.isNotBlank() || program.category.isNotBlank()) {
                    Text(
                        text = listOf(program.category, program.subtitle).filter { it.isNotBlank() }.joinToString(" • "),
                        style = MaterialTheme.typography.labelMedium,
                        color = NeonViolet
                    )
                }

                if (program.description.isNotBlank()) {
                    Text(
                        text = program.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted,
                        maxLines = 5,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = onWatchChannel,
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricCyan, contentColor = Color(0xFF04101C)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("epg_watch_channel_button")
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Watch ${channel.name}", fontWeight = FontWeight.Bold)
                    }

                    if (isUpcoming) {
                        OutlinedButton(
                            onClick = onToggleReminder,
                            border = BorderStroke(1.dp, if (isReminded) LiveEmerald else AmberGold),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("epg_toggle_reminder_button")
                        ) {
                            Icon(
                                imageVector = if (isReminded) Icons.Default.NotificationsOff else Icons.Default.NotificationsActive,
                                contentDescription = null,
                                tint = if (isReminded) LiveEmerald else AmberGold
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = stringResource(
                                    if (isReminded) R.string.epg_reminder_armed else R.string.epg_remind_me_5m
                                ),
                                color = if (isReminded) LiveEmerald else AmberGold,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}
