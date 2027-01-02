package com.example.ui

import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.ai.ADMxTVAiRepository
import com.example.ai.AiChannelSearchResult
import com.example.ai.AiKnowledgeEngine
import com.example.ai.AiKnowledgeSnapshot
import com.example.ai.LiveTranslationEngine
import com.example.data.AppUpdateInfo
import com.example.data.AppUpdateRepository
import com.example.data.ChannelStatsRepository
import com.example.data.ChannelStatsUtils
import com.example.data.FavoriteChannel
import com.example.data.FavoritesSyncRepository
import com.example.data.M3uRepository
import com.example.data.PreferencesRepository
import com.example.data.XmltvRepository
import com.example.epg.EpgReminderScheduler
import com.example.model.AiSearchUiState
import com.example.model.AppExperienceMode
import com.example.model.AppSettings
import com.example.model.AspectFitMode
import com.example.model.Channel
import com.example.model.ChannelCategory
import com.example.model.ChannelStatsUiState
import com.example.model.CustomPlaylist
import com.example.model.EpgProgram
import com.example.model.EpgSource
import com.example.model.LearnedAiQueryEntry
import com.example.model.LiveTranslationUiState
import com.example.model.PlaybackPosition
import com.example.model.ShowReminder
import com.example.model.SortMode
import com.example.model.StreamHealthStatus
import com.example.model.VideoAnalysisUiState
import com.example.player.ADMxTVPlayerManager
import com.example.player.ChannelPreviewPlayer
import com.example.player.PlayerRuntimeState
import com.example.player.PreviewPlayerState
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import org.json.JSONObject

private const val TAG = "ADMxTVViewModel"
private const val STOP_TIMEOUT_MILLIS = 5_000L
private const val STREAM_POLL_INTERVAL_MS = 60_000L
private const val STREAM_POLL_COOLDOWN_MS = 50_000L

sealed interface FavoritesSyncUiState {
    data object SignedOut : FavoritesSyncUiState
    data object Loading : FavoritesSyncUiState
    data class Synced(val items: List<FavoriteChannel>) : FavoritesSyncUiState
    data class Error(val message: String) : FavoritesSyncUiState
}

data class ADMxTVUiState(
    val isLoadingCatalog: Boolean = true,
    val isLoadingMovies: Boolean = false,
    val experienceMode: AppExperienceMode = AppExperienceMode.NATIVE_PLAYER,
    val selectedCategory: ChannelCategory = ChannelCategory.LIVE,
    val activeCustomPlaylistId: String? = null,
    val sortMode: SortMode = SortMode.DEFAULT,
    val searchQuery: String = "",
    val aspectFitMode: AspectFitMode = AspectFitMode.FIT,
    val currentChannel: Channel? = null,
    val liveChannels: List<Channel> = emptyList(),
    val mainChannels: List<Channel> = emptyList(),
    val movieChannels: List<Channel> = emptyList(),
    val customPlaylistChannels: Map<String, List<Channel>> = emptyMap(),
    val favorites: List<String> = emptyList(),
    val cloudFavorites: List<FavoriteChannel> = emptyList(),
    val favoritesSyncStatus: FavoritesSyncUiState = FavoritesSyncUiState.SignedOut,
    val recentNames: List<String> = emptyList(),
    val customPlaylists: List<CustomPlaylist> = emptyList(),
    val playbackPositions: Map<String, PlaybackPosition> = emptyMap(),
    val settings: AppSettings = AppSettings(),
    val isPinLocked: Boolean = false,
    val pinError: String? = null,
    val sleepRemainingSec: Int = 0,
    val autoSkipCountdown: Int = 0,
    val isFullscreen: Boolean = false,
    val isAddSettingsOpen: Boolean = false,
    val isSleepTimerOpen: Boolean = false,
    val isVideoAnalyzerOpen: Boolean = false,
    val isLiveTranslationOpen: Boolean = false,
    val availableUpdate: AppUpdateInfo? = null,
    val isCheckingUpdate: Boolean = false,
    val isUpdateBannerDismissed: Boolean = false,
    val channelStatsState: ChannelStatsUiState = ChannelStatsUiState.Idle,
    val isViewerStatsPopoverOpen: Boolean = false,
    val previewChannel: Channel? = null,
    val isPreviewPinned: Boolean = false,
    val searchHistory: List<String> = emptyList(),
    val streamHealthMap: Map<String, StreamHealthStatus> = emptyMap(),
    val isPollingStreams: Boolean = false,
    val lastStreamPollAtMs: Long = 0L,
    val isByokPromptOpen: Boolean = false,
    val pendingAiQuery: String? = null,
    val globalKnowledgeCount: Int = 0,
    val epgProgramsByChannel: Map<String, List<EpgProgram>> = emptyMap(),
    val epgSources: List<EpgSource> = emptyList(),
    val customXmltvUrls: List<String> = emptyList(),
    val reminders: List<ShowReminder> = emptyList(),
    val subscribedNotifyChannels: Set<String> = emptySet(),
    val isLoadingEpg: Boolean = false,
    val isEpgTimelineOpen: Boolean = false,
    val epgClockMs: Long = System.currentTimeMillis(),
    val activeInAppReminder: ShowReminder? = null,
    val toastMessage: String? = null
)

class ADMxTVViewModel(
    private val currentUserId: String?,
    private val m3uRepo: M3uRepository,
    private val prefsRepo: PreferencesRepository,
    private val favoritesSyncRepo: FavoritesSyncRepository,
    private val aiRepo: ADMxTVAiRepository,
    val playerManager: ADMxTVPlayerManager,
    private val updateRepo: AppUpdateRepository = AppUpdateRepository(),
    private val channelStatsRepo: ChannelStatsRepository = ChannelStatsRepository(null),
    val previewPlayer: ChannelPreviewPlayer? = null,
    private val streamStatusAssetLoader: (() -> String?)? = null,
    private val aiKnowledgeAssetLoader: (() -> String?)? = null,
    private val firestoreDb: FirebaseFirestore? = null,
    private val xmltvRepo: XmltvRepository = XmltvRepository(),
    private val appContext: Context? = null
) : ViewModel() {

    val playerState: StateFlow<PlayerRuntimeState> = playerManager.state
    val previewPlayerState: StateFlow<PreviewPlayerState> =
        previewPlayer?.state ?: MutableStateFlow(PreviewPlayerState()).asStateFlow()

    val cloudFavoritesState: StateFlow<FavoritesSyncUiState> = if (currentUserId.isNullOrBlank()) {
        MutableStateFlow<FavoritesSyncUiState>(FavoritesSyncUiState.SignedOut).asStateFlow()
    } else {
        favoritesSyncRepo
            .observeFavorites(currentUserId)
            .map<List<FavoriteChannel>, FavoritesSyncUiState> { FavoritesSyncUiState.Synced(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, "Error observing cloud favorites", rootError)
                emit(FavoritesSyncUiState.Error(rootError.localizedMessage ?: "Failed to sync favorites"))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = FavoritesSyncUiState.Loading
            )
    }

    private val _uiState = MutableStateFlow(ADMxTVUiState())
    val uiState: StateFlow<ADMxTVUiState> = combine(
        _uiState,
        prefsRepo.favoritesFlow,
        cloudFavoritesState,
        prefsRepo.recentFlow,
        prefsRepo.customPlaylistsFlow,
        prefsRepo.positionsFlow,
        prefsRepo.settingsFlow,
        prefsRepo.searchHistoryFlow,
        prefsRepo.customXmltvUrlsFlow,
        prefsRepo.remindersFlow,
        prefsRepo.subscribedNotifyChannelsFlow
    ) { values ->
        val base = values[0] as ADMxTVUiState
        @Suppress("UNCHECKED_CAST")
        val localFavorites = values[1] as List<String>
        val cloudSyncState = values[2] as FavoritesSyncUiState
        @Suppress("UNCHECKED_CAST")
        val recent = values[3] as List<String>
        @Suppress("UNCHECKED_CAST")
        val playlists = values[4] as List<CustomPlaylist>
        @Suppress("UNCHECKED_CAST")
        val positions = values[5] as Map<String, PlaybackPosition>
        val settings = values[6] as AppSettings
        @Suppress("UNCHECKED_CAST")
        val searchHistory = values[7] as List<String>
        @Suppress("UNCHECKED_CAST")
        val customXmltv = values[8] as List<String>
        @Suppress("UNCHECKED_CAST")
        val savedReminders = values[9] as List<ShowReminder>
        @Suppress("UNCHECKED_CAST")
        val subscribedNotify = values[10] as Set<String>

        val syncedItems = (cloudSyncState as? FavoritesSyncUiState.Synced)?.items.orEmpty()
        val effectiveFavorites = if (cloudSyncState is FavoritesSyncUiState.Synced) {
            syncedItems.map { it.channelName }
        } else {
            localFavorites
        }

        base.copy(
            favorites = effectiveFavorites,
            cloudFavorites = syncedItems,
            favoritesSyncStatus = cloudSyncState,
            recentNames = recent,
            customPlaylists = playlists,
            playbackPositions = positions,
            settings = settings,
            searchHistory = searchHistory,
            customXmltvUrls = customXmltv,
            reminders = savedReminders,
            subscribedNotifyChannels = subscribedNotify
        )
    }.stateIn(viewModelScope, SharingStarted.Eagerly, ADMxTVUiState())

    private val _aiSearchState = MutableStateFlow<AiSearchUiState>(AiSearchUiState.Idle)
    val aiSearchState: StateFlow<AiSearchUiState> = _aiSearchState.asStateFlow()

    private val _videoAnalysisState = MutableStateFlow<VideoAnalysisUiState>(VideoAnalysisUiState.Idle)
    val videoAnalysisState: StateFlow<VideoAnalysisUiState> = _videoAnalysisState.asStateFlow()

    private val _capturedFramePreview = MutableStateFlow<Bitmap?>(null)
    val capturedFramePreview: StateFlow<Bitmap?> = _capturedFramePreview.asStateFlow()

    private val liveTranslationEngine = LiveTranslationEngine(viewModelScope)
    val liveTranslationState: StateFlow<LiveTranslationUiState> = liveTranslationEngine.state

    private var sleepTimerJob: Job? = null
    private var autoSkipJob: Job? = null
    private var videoAnalysisJob: Job? = null
    private var statsObserveJob: Job? = null
    private var hoverClearJob: Job? = null
    private var previewStartJob: Job? = null
    private var streamPollingJob: Job? = null
    private var manualPollJob: Job? = null
    private var epgLoadJob: Job? = null
    private var epgTickerJob: Job? = null
    private var pendingExternalTune: Triple<String, String, String>? = null
    private val visiblePollingTargets = MutableStateFlow<List<Channel>>(emptyList())
    private val clientPolledAtMs = ConcurrentHashMap<String, Long>()
    @Volatile
    private var isAppForeground = true
    private var isPointerInsidePreviewPanel = false
    private val statsSessionMutex = Mutex()
    @Volatile
    private var activeStatsSessionKey: String? = null
    private var initialPinChecked = false
    private var initialAutoPlayDone = false
    private var startupProbeRemaining = 0
    private var localMigrationAttempted = false
    @Volatile
    private var globalKnowledgeSnapshot = AiKnowledgeSnapshot()
    @Volatile
    private var localLearnedQueries: Map<String, LearnedAiQueryEntry> = emptyMap()

    init {
        observeSettingsEffects()
        observeLearnedAiQueries()
        observePlayerErrors()
        observeCloudMirror()
        startProgressPolling()
        startEpgClockAndReminderTicker()
        loadInitialStreamStatusSnapshot()
        loadGlobalAiKnowledge()
        startPeriodicStreamHealthPolling()
        loadAllPlaylists()
        checkForAppUpdate(manual = false)
    }

    fun checkForAppUpdate(manual: Boolean = false) {
        if (_uiState.value.isCheckingUpdate) return
        _uiState.value = _uiState.value.copy(isCheckingUpdate = true)
        viewModelScope.launch {
            val result = updateRepo.checkForUpdate()
            result.onSuccess { info ->
                _uiState.value = _uiState.value.copy(
                    isCheckingUpdate = false,
                    availableUpdate = info,
                    isUpdateBannerDismissed = if (manual && info != null) false else _uiState.value.isUpdateBannerDismissed,
                    toastMessage = when {
                        manual && info != null -> "Update v${info.versionName} available!"
                        manual -> "You're already on the latest version."
                        else -> _uiState.value.toastMessage
                    }
                )
            }.onFailure {
                _uiState.value = _uiState.value.copy(
                    isCheckingUpdate = false,
                    toastMessage = if (manual) "Unable to check for updates right now." else _uiState.value.toastMessage
                )
            }
        }
    }

    fun dismissUpdateBanner() {
        _uiState.value = _uiState.value.copy(isUpdateBannerDismissed = true)
    }

    private fun observeSettingsEffects() {
        viewModelScope.launch {
            prefsRepo.settingsFlow.collect { settings ->
                playerManager.setLowDataMode(settings.lowDataMode)
                if (!initialPinChecked) {
                    initialPinChecked = true
                    if (settings.parentalLockEnabled && settings.parentalPin.length == 4) {
                        _uiState.value = _uiState.value.copy(isPinLocked = true)
                    }
                }
            }
        }
    }

    private fun observeLearnedAiQueries() {
        viewModelScope.launch {
            prefsRepo.learnedAiQueriesFlow.collect { map ->
                localLearnedQueries = map
            }
        }
    }

    private fun loadGlobalAiKnowledge() {
        viewModelScope.launch(Dispatchers.IO) {
            val bundledRaw = aiKnowledgeAssetLoader?.invoke()
            if (!bundledRaw.isNullOrBlank()) {
                val parsed = AiKnowledgeEngine.parseKnowledgeJson(bundledRaw)
                globalKnowledgeSnapshot = parsed
                _uiState.value = _uiState.value.copy(globalKnowledgeCount = parsed.learnedQueries.size)
            }
            val remoteRaw = runCatching {
                val conn = (URL("https://admshub.github.io/IPTV/data/ai-knowledge.json").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 4000
                    readTimeout = 4000
                }
                if (conn.responseCode in 200..299) {
                    conn.inputStream.bufferedReader().use { it.readText() }
                } else {
                    null
                }
            }.getOrNull()
            if (!remoteRaw.isNullOrBlank()) {
                val remoteParsed = AiKnowledgeEngine.parseKnowledgeJson(remoteRaw)
                if (remoteParsed.synonyms.isNotEmpty() || remoteParsed.learnedQueries.isNotEmpty()) {
                    globalKnowledgeSnapshot = remoteParsed
                    _uiState.value = _uiState.value.copy(globalKnowledgeCount = remoteParsed.learnedQueries.size)
                }
            }
        }
    }

    private fun observeCloudMirror() {
        val uid = currentUserId?.takeIf { it.isNotBlank() } ?: return
        viewModelScope.launch {
            favoritesSyncRepo.registerSignedInUserTelemetry(uid)
        }
        viewModelScope.launch {
            cloudFavoritesState.collect { syncState ->
                if (syncState is FavoritesSyncUiState.Synced) {
                    prefsRepo.replaceFavorites(syncState.items.map { it.channelName })
                }
            }
        }
    }

    private fun observePlayerErrors() {
        viewModelScope.launch {
            playerState.collect { pState ->
                val current = _uiState.value.currentChannel
                if (pState.isPlaying) {
                    startupProbeRemaining = 0
                    if (current != null && _uiState.value.streamHealthMap[current.streamUrl] != StreamHealthStatus.LIVE) {
                        val updated = _uiState.value.streamHealthMap.toMutableMap()
                        updated[current.streamUrl] = StreamHealthStatus.LIVE
                        _uiState.value = _uiState.value.copy(streamHealthMap = updated)
                    }
                }
                if (pState.hasError) {
                    if (current != null && _uiState.value.streamHealthMap[current.streamUrl] != StreamHealthStatus.OFFLINE) {
                        val updated = _uiState.value.streamHealthMap.toMutableMap()
                        updated[current.streamUrl] = StreamHealthStatus.OFFLINE
                        _uiState.value = _uiState.value.copy(streamHealthMap = updated)
                    }
                    if (startupProbeRemaining > 0) {
                        startupProbeRemaining--
                        val allLive = _uiState.value.liveChannels + _uiState.value.mainChannels
                        if (allLive.isNotEmpty()) {
                            val nextChannel = if (current != null && _uiState.value.liveChannels.contains(current) && startupProbeRemaining <= 4 && _uiState.value.mainChannels.isNotEmpty()) {
                                _uiState.value.mainChannels.first()
                            } else {
                                val idx = allLive.indexOfFirst { it.id == current?.id }
                                allLive[(idx + 1) % allLive.size]
                            }
                            selectChannel(nextChannel, fromUser = false)
                        }
                    } else if (uiState.value.settings.autoSkipOnError) {
                        if (autoSkipJob?.isActive != true) {
                            startAutoSkipCountdown()
                        }
                    }
                } else {
                    autoSkipJob?.cancel()
                    if (_uiState.value.autoSkipCountdown != 0) {
                        _uiState.value = _uiState.value.copy(autoSkipCountdown = 0)
                    }
                }
            }
        }
    }

    private fun startProgressPolling() {
        viewModelScope.launch {
            var tick = 0
            while (isActive) {
                delay(1000L)
                val state = uiState.value
                val ch = state.currentChannel
                if (state.experienceMode == AppExperienceMode.NATIVE_PLAYER && ch != null) {
                    playerManager.pollProgress()
                    tick++
                    if (ch.isMovie && tick % 5 == 0) {
                        val p = playerManager.state.value
                        if (p.currentPositionMs > 5_000L && p.durationMs > 0L) {
                            prefsRepo.savePlaybackPosition(ch.streamUrl, p.currentPositionMs, p.durationMs)
                        }
                    }
                }
            }
        }
    }

    fun loadAllPlaylists(forceRefresh: Boolean = false) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoadingCatalog = true)
            try {
                val (live, main) = m3uRepo.loadCorePlaylists()
                _uiState.value = _uiState.value.copy(
                    liveChannels = live,
                    mainChannels = main,
                    isLoadingCatalog = false
                )
                refreshEpgNow(silent = true)

                val extTune = pendingExternalTune
                if (extTune != null) {
                    pendingExternalTune = null
                    handleExternalTuneIntent(extTune.first, extTune.second, extTune.third)
                }

                if ((!initialAutoPlayDone || forceRefresh) && !_uiState.value.isPinLocked && extTune == null) {
                    val candidates = (live.take(4) + main.take(6))
                    val playableFirst = candidates.firstOrNull { ch ->
                        playerManager.isChannelPlayable(ch.streamUrl, ch.userAgent, ch.referrer)
                    } ?: main.firstOrNull() ?: live.firstOrNull()
                    if (playableFirst != null && (_uiState.value.currentChannel == null || forceRefresh)) {
                        initialAutoPlayDone = true
                        startupProbeRemaining = 6
                        selectChannel(playableFirst, fromUser = false)
                    }
                }

                // Load Movies & enrich posters asynchronously
                _uiState.value = _uiState.value.copy(isLoadingMovies = true)
                val movies = m3uRepo.loadMoviesPlaylist()
                _uiState.value = _uiState.value.copy(
                    movieChannels = movies,
                    isLoadingMovies = false
                )

                if (!localMigrationAttempted) {
                    localMigrationAttempted = true
                    migrateLocalFavoritesIfNeeded(live + main + movies)
                }

                if (movies.isNotEmpty()) {
                    val enriched = m3uRepo.enrichMoviesWithTmdb(movies, maxLookups = 50)
                    _uiState.value = _uiState.value.copy(movieChannels = enriched)
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed loading playlists", e)
                _uiState.value = _uiState.value.copy(
                    isLoadingCatalog = false,
                    isLoadingMovies = false,
                    toastMessage = "Could not load channel list. Tap Refresh to retry."
                )
            }
        }
    }

    private suspend fun migrateLocalFavoritesIfNeeded(catalog: List<Channel>) {
        val uid = currentUserId?.takeIf { it.isNotBlank() } ?: return
        val localNames = prefsRepo.favoritesFlow.first()
        if (localNames.isEmpty()) return
        val matched = localNames.mapNotNull { name ->
            catalog.firstOrNull { it.name.equals(name, ignoreCase = true) }
        }
        if (matched.isNotEmpty()) {
            favoritesSyncRepo.syncLocalChannelsToCloud(uid, matched)
        }
    }

    fun filteredChannelsFor(state: ADMxTVUiState): List<Channel> {
        val baseList: List<Channel> = when {
            state.activeCustomPlaylistId != null ->
                state.customPlaylistChannels[state.activeCustomPlaylistId].orEmpty()

            state.selectedCategory == ChannelCategory.LIVE ->
                state.liveChannels + state.mainChannels

            state.selectedCategory == ChannelCategory.MOVIES ->
                state.movieChannels

            state.selectedCategory == ChannelCategory.FAVORITES -> {
                val all = (state.liveChannels + state.mainChannels + state.movieChannels + state.customPlaylistChannels.values.flatten())
                    .distinctBy { it.name.lowercase() }
                if (state.cloudFavorites.isNotEmpty()) {
                    state.cloudFavorites.map { fav ->
                        all.firstOrNull { it.name.equals(fav.channelName, ignoreCase = true) }
                            ?: fav.toChannel()
                    }
                } else {
                    all.filter { ch -> state.favorites.any { it.equals(ch.name, ignoreCase = true) } }
                }
            }

            state.selectedCategory == ChannelCategory.HISTORY -> {
                val all = (state.liveChannels + state.mainChannels + state.movieChannels + state.customPlaylistChannels.values.flatten())
                    .distinctBy { it.name.lowercase() }
                state.recentNames.mapNotNull { recentName ->
                    all.firstOrNull { it.name.equals(recentName, ignoreCase = true) }
                }
            }

            else -> {
                val key = state.selectedCategory.key.lowercase()
                (state.liveChannels + state.mainChannels).filter { ch ->
                    ch.group.lowercase().contains(key) ||
                        (key == "bangla" && (
                            ch.name.lowercase().contains("bangla") ||
                                ch.group.lowercase().contains("bd") ||
                                ch.name.lowercase().contains("somoy") ||
                                ch.name.lowercase().contains("jamuna") ||
                                ch.name.lowercase().contains("channel i")
                            ))
                }
            }
        }

        val query = state.searchQuery.trim().lowercase()
        val searched = if (query.isEmpty()) {
            baseList
        } else {
            val pool = if (state.activeCustomPlaylistId != null) {
                baseList
            } else {
                (state.liveChannels + state.mainChannels + state.movieChannels + state.cloudFavorites.map { it.toChannel() })
                    .distinctBy { "${it.name}_${it.streamUrl}" }
            }
            pool.filter {
                it.name.lowercase().contains(query) || it.group.lowercase().contains(query)
            }
        }

        return when (state.sortMode) {
            SortMode.DEFAULT -> searched
            SortMode.NAME_ASC -> searched.sortedBy { it.name.lowercase() }
            SortMode.NAME_DESC -> searched.sortedByDescending { it.name.lowercase() }
        }
    }

    fun categoryCounts(state: ADMxTVUiState): Map<ChannelCategory, Int> {
        val livePool = state.liveChannels + state.mainChannels
        val allCatalog = (livePool + state.movieChannels + state.customPlaylistChannels.values.flatten())
            .distinctBy { it.name.lowercase() }
        val favCount = if (state.cloudFavorites.isNotEmpty()) {
            state.cloudFavorites.size
        } else {
            allCatalog.count { ch -> state.favorites.any { it.equals(ch.name, ignoreCase = true) } }
        }
        val histCount = state.recentNames.count { recentName ->
            allCatalog.any { it.name.equals(recentName, ignoreCase = true) }
        }
        return ChannelCategory.entries.associateWith { cat ->
            when (cat) {
                ChannelCategory.LIVE -> livePool.size
                ChannelCategory.MOVIES -> state.movieChannels.size
                ChannelCategory.FAVORITES -> favCount
                ChannelCategory.HISTORY -> histCount
                else -> {
                    val key = cat.key.lowercase()
                    livePool.count { ch ->
                        ch.group.lowercase().contains(key) ||
                            (key == "bangla" && (
                                ch.name.lowercase().contains("bangla") ||
                                    ch.group.lowercase().contains("bd") ||
                                    ch.name.lowercase().contains("somoy") ||
                                    ch.name.lowercase().contains("jamuna") ||
                                    ch.name.lowercase().contains("channel i")
                                ))
                    }
                }
            }
        }
    }

    fun fullCatalog(): List<Channel> {
        val s = uiState.value
        val customAll = s.customPlaylistChannels.values.flatten()
        return (s.liveChannels + s.mainChannels + s.movieChannels + customAll)
            .distinctBy { "${it.name}_${it.streamUrl}" }
    }

    fun recentChannels(state: ADMxTVUiState): List<Channel> {
        val all = (state.liveChannels + state.mainChannels + state.movieChannels + state.customPlaylistChannels.values.flatten())
        return state.recentNames.mapNotNull { name -> all.firstOrNull { it.name.equals(name, ignoreCase = true) } }
    }

    fun upNextChannels(state: ADMxTVUiState, limit: Int = 6): List<Channel> {
        val pool = filteredChannelsFor(state).ifEmpty {
            state.liveChannels + state.mainChannels
        }
        if (pool.isEmpty()) return emptyList()
        val current = state.currentChannel ?: return pool.take(limit)
        val idx = pool.indexOfFirst { it.streamUrl == current.streamUrl }
        if (idx < 0) return pool.filter { it.streamUrl != current.streamUrl }.take(limit)
        val rotated = buildList {
            for (offset in 1 until pool.size) {
                val ch = pool[(idx + offset) % pool.size]
                if (ch.streamUrl != current.streamUrl) {
                    add(ch)
                    if (size >= limit) break
                }
            }
        }
        return rotated
    }

    fun updateVisiblePollingTargets(channels: List<Channel>, pollIfUnseeded: Boolean = false) {
        val subset = channels.distinctBy { it.streamUrl }.take(18)
        visiblePollingTargets.value = subset
        if (pollIfUnseeded && subset.isNotEmpty()) {
            val now = System.currentTimeMillis()
            val needsProbe = subset.any { ch ->
                val url = ch.streamUrl
                !_uiState.value.streamHealthMap.containsKey(url) ||
                    (now - (clientPolledAtMs[url] ?: 0L)) >= STREAM_POLL_COOLDOWN_MS
            }
            if (needsProbe) {
                pollVisibleChannelsNow(subset, force = false)
            }
        }
    }

    fun pollVisibleChannelsNow(
        channels: List<Channel> = visiblePollingTargets.value,
        force: Boolean = true
    ) {
        val targets = channels.ifEmpty { filteredChannelsFor(_uiState.value).take(18) }
            .distinctBy { it.streamUrl }
            .take(18)
        if (targets.isEmpty()) return
        manualPollJob?.cancel()
        manualPollJob = viewModelScope.launch {
            runStreamHealthBatch(targets, force = force)
        }
    }

    private fun loadInitialStreamStatusSnapshot() {
        viewModelScope.launch {
            refreshStreamStatusSnapshot()
        }
    }

    private suspend fun refreshStreamStatusSnapshot() {
        val raw = withContext(Dispatchers.IO) {
            runCatching {
                val conn = (URL("https://admshub.github.io/IPTV/data/stream-status.json").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 3500
                    readTimeout = 3500
                }
                if (conn.responseCode in 200..299) {
                    conn.inputStream.bufferedReader().use { it.readText() }
                } else {
                    null
                }
            }.getOrNull() ?: streamStatusAssetLoader?.invoke()
        }

        if (!raw.isNullOrBlank()) {
            val (parsed, snapshotCheckedAt) = parseStreamStatusSnapshot(raw)
            if (parsed.isNotEmpty()) {
                val now = System.currentTimeMillis()
                val merged = _uiState.value.streamHealthMap.toMutableMap()
                parsed.forEach { (url, st) ->
                    val clientAge = now - (clientPolledAtMs[url] ?: 0L)
                    if (clientAge > STREAM_POLL_COOLDOWN_MS) {
                        merged[url] = st
                    }
                }
                _uiState.value = _uiState.value.copy(
                    streamHealthMap = merged,
                    lastStreamPollAtMs = maxOf(_uiState.value.lastStreamPollAtMs, snapshotCheckedAt)
                )
            }
        }
    }

    private fun parseStreamStatusSnapshot(raw: String): Pair<Map<String, StreamHealthStatus>, Long> {
        return try {
            val root = JSONObject(raw)
            val checkedAtRaw = root.optString("checkedAt", "")
            val checkedAtMs = if (checkedAtRaw.isNotBlank()) {
                runCatching { java.time.Instant.parse(checkedAtRaw).toEpochMilli() }.getOrDefault(0L)
            } else {
                0L
            }
            val statuses = root.optJSONObject("channels")
                ?: root.optJSONObject("statuses")
                ?: return emptyMap<String, StreamHealthStatus>() to checkedAtMs
            val map = buildMap {
                statuses.keys().forEach { url ->
                    val statusValue = when (statuses.opt(url)) {
                        is JSONObject -> statuses.optJSONObject(url)?.optString("status")
                        else -> statuses.optString(url)
                    }?.lowercase()?.trim()
                    val mapped = when (statusValue) {
                        "live" -> StreamHealthStatus.LIVE
                        "offline" -> StreamHealthStatus.OFFLINE
                        "maintenance" -> StreamHealthStatus.MAINTENANCE
                        else -> null
                    }
                    if (mapped != null) put(url, mapped)
                }
            }
            map to checkedAtMs
        } catch (_: Exception) {
            emptyMap<String, StreamHealthStatus>() to 0L
        }
    }

    private fun startPeriodicStreamHealthPolling() {
        streamPollingJob?.cancel()
        streamPollingJob = viewModelScope.launch {
            delay(2_500L)
            while (isActive && isAppForeground) {
                refreshStreamStatusSnapshot()
                val targets = visiblePollingTargets.value.ifEmpty {
                    filteredChannelsFor(_uiState.value).take(16)
                }.distinctBy { it.streamUrl }.take(16)
                if (targets.isNotEmpty() && isAppForeground) {
                    runStreamHealthBatch(targets, force = false)
                }
                delay(STREAM_POLL_INTERVAL_MS)
            }
        }
    }

    private suspend fun runStreamHealthBatch(
        targets: List<Channel>,
        force: Boolean = false
    ) {
        if (targets.isEmpty()) return
        val now = System.currentTimeMillis()
        val dueTargets = if (force) {
            targets
        } else {
            targets.filter { ch ->
                val url = ch.streamUrl
                !_uiState.value.streamHealthMap.containsKey(url) ||
                    (now - (clientPolledAtMs[url] ?: 0L)) >= STREAM_POLL_COOLDOWN_MS
            }
        }
        if (dueTargets.isEmpty()) return
        _uiState.value = _uiState.value.copy(isPollingStreams = true)
        try {
            val semaphore = Semaphore(4)
            val results = coroutineScope {
                dueTargets.map { ch ->
                    async(Dispatchers.IO) {
                        semaphore.withPermit {
                            ch.streamUrl to probeStreamUrl(ch)
                        }
                    }
                }.awaitAll()
            }
            val finishedAt = System.currentTimeMillis()
            val updated = _uiState.value.streamHealthMap.toMutableMap()
            results.forEach { (url, status) ->
                updated[url] = status
                clientPolledAtMs[url] = finishedAt
            }
            _uiState.value = _uiState.value.copy(
                streamHealthMap = updated,
                isPollingStreams = false,
                lastStreamPollAtMs = finishedAt
            )
        } catch (ce: CancellationException) {
            _uiState.value = _uiState.value.copy(isPollingStreams = false)
            throw ce
        } catch (_: Exception) {
            _uiState.value = _uiState.value.copy(isPollingStreams = false)
        }
    }

    private fun probeStreamUrl(channel: Channel): StreamHealthStatus {
        val url = channel.streamUrl.trim()
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            return StreamHealthStatus.OFFLINE
        }
        val lower = url.lowercase()
        if (lower.contains("maintenance") || lower.contains("offline_slate")) {
            return StreamHealthStatus.MAINTENANCE
        }
        return try {
            var code = executeProbeRequest(url, "HEAD", channel.userAgent, channel.referrer, withRange = false)
            if (code == 405 || code == 501 || code == 403 || code == 400) {
                code = executeProbeRequest(url, "GET", channel.userAgent, channel.referrer, withRange = true)
            }
            when {
                code in 200..399 -> StreamHealthStatus.LIVE
                code == 429 || code == 502 || code == 503 -> StreamHealthStatus.MAINTENANCE
                else -> StreamHealthStatus.OFFLINE
            }
        } catch (_: Exception) {
            StreamHealthStatus.OFFLINE
        }
    }

    private fun executeProbeRequest(
        urlStr: String,
        method: String,
        userAgent: String?,
        referrer: String?,
        withRange: Boolean
    ): Int {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 3200
                readTimeout = 3200
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", userAgent?.takeIf { it.isNotBlank() } ?: "ADMxTV/1.1.02")
                if (!referrer.isNullOrBlank()) {
                    setRequestProperty("Referer", referrer)
                }
                if (withRange) {
                    setRequestProperty("Range", "bytes=0-1")
                }
            }
            conn.responseCode
        } finally {
            conn?.disconnect()
        }
    }

    fun selectCategory(category: ChannelCategory) {
        _uiState.value = _uiState.value.copy(
            selectedCategory = category,
            activeCustomPlaylistId = null
        )
    }

    fun selectCustomPlaylist(playlist: CustomPlaylist) {
        _uiState.value = _uiState.value.copy(activeCustomPlaylistId = playlist.id)
        if (_uiState.value.customPlaylistChannels[playlist.id].isNullOrEmpty()) {
            viewModelScope.launch {
                val loaded = m3uRepo.loadCustomPlaylist(playlist.url, playlist.id)
                val map = _uiState.value.customPlaylistChannels.toMutableMap()
                map[playlist.id] = loaded
                _uiState.value = _uiState.value.copy(
                    customPlaylistChannels = map,
                    toastMessage = if (loaded.isEmpty()) "No playable channels found in ${playlist.name}" else "${playlist.name}: ${loaded.size} channels loaded"
                )
                if (loaded.isNotEmpty()) {
                    refreshEpgNow(silent = true)
                }
            }
        }
    }

    fun updateSearchQuery(query: String) {
        _uiState.value = _uiState.value.copy(searchQuery = query)
        if (query.isBlank() && _aiSearchState.value !is AiSearchUiState.Idle) {
            _aiSearchState.value = AiSearchUiState.Idle
        }
    }

    fun commitSearchHistory(rawQuery: String? = null) {
        val term = (rawQuery ?: _uiState.value.searchQuery).trim()
        if (term.length < 2) return
        viewModelScope.launch {
            prefsRepo.addSearchHistory(term)
        }
    }

    fun applySearchHistoryTerm(term: String) {
        _uiState.value = _uiState.value.copy(searchQuery = term)
        commitSearchHistory(term)
    }

    fun removeSearchHistoryTerm(term: String) {
        viewModelScope.launch {
            prefsRepo.removeSearchHistory(term)
        }
    }

    fun clearSearchHistoryTerms() {
        viewModelScope.launch {
            prefsRepo.clearSearchHistory()
        }
    }

    fun cycleSortMode() {
        val next = when (_uiState.value.sortMode) {
            SortMode.DEFAULT -> SortMode.NAME_ASC
            SortMode.NAME_ASC -> SortMode.NAME_DESC
            SortMode.NAME_DESC -> SortMode.DEFAULT
        }
        _uiState.value = _uiState.value.copy(sortMode = next)
    }

    fun cycleAspectFitMode() {
        val next = when (_uiState.value.aspectFitMode) {
            AspectFitMode.FIT -> AspectFitMode.ZOOM
            AspectFitMode.ZOOM -> AspectFitMode.STRETCH
            AspectFitMode.STRETCH -> AspectFitMode.FIT
        }
        _uiState.value = _uiState.value.copy(aspectFitMode = next)
    }

    fun setExperienceMode(mode: AppExperienceMode) {
        if (mode == _uiState.value.experienceMode) return
        _uiState.value = _uiState.value.copy(
            experienceMode = mode,
            isViewerStatsPopoverOpen = false
        )
        if (mode == AppExperienceMode.WEB_SUITE) {
            hoverClearJob?.cancel()
            previewStartJob?.cancel()
            previewPlayer?.stopPreview()
            playerManager.stop()
            switchStatsPresence(null)
        } else if (mode == AppExperienceMode.NATIVE_PLAYER) {
            val ch = _uiState.value.currentChannel
            if (ch != null) {
                if (uiState.value.settings.autoPlay && !_uiState.value.isPinLocked) {
                    retryCurrentStream()
                }
                switchStatsPresence(ch)
            }
        }
    }

    fun selectChannel(channel: Channel, fromUser: Boolean = true) {
        if (_uiState.value.isPinLocked) {
            _uiState.value = _uiState.value.copy(toastMessage = "Unlock Parental PIN to switch channels.")
            return
        }
        if (fromUser) {
            startupProbeRemaining = 0
            hoverClearJob?.cancel()
            previewStartJob?.cancel()
            isPointerInsidePreviewPanel = false
            previewPlayer?.stopPreview()
        }
        autoSkipJob?.cancel()
        _uiState.value = _uiState.value.copy(
            currentChannel = channel,
            autoSkipCountdown = 0,
            previewChannel = if (fromUser) null else _uiState.value.previewChannel,
            isPreviewPinned = if (fromUser) false else _uiState.value.isPreviewPinned
        )

        val savedPos = if (channel.isMovie) {
            uiState.value.playbackPositions[channel.streamUrl]?.positionMs ?: 0L
        } else {
            0L
        }

        playerManager.playStream(
            url = channel.streamUrl,
            autoPlay = uiState.value.settings.autoPlay,
            resumeMs = savedPos,
            userAgent = channel.userAgent,
            referrer = channel.referrer
        )
        switchStatsPresence(channel)
        val activeSearch = _uiState.value.searchQuery.trim()
        viewModelScope.launch {
            prefsRepo.addRecent(channel.name)
            if (activeSearch.length >= 2) {
                prefsRepo.addSearchHistory(activeSearch)
            }
        }
    }

    fun retryCurrentStream() {
        val ch = _uiState.value.currentChannel ?: return
        startupProbeRemaining = 0
        autoSkipJob?.cancel()
        _uiState.value = _uiState.value.copy(autoSkipCountdown = 0)
        playerManager.playStream(
            url = ch.streamUrl,
            autoPlay = true,
            userAgent = ch.userAgent,
            referrer = ch.referrer
        )
    }

    fun nextChannel() {
        val list = filteredChannelsFor(uiState.value)
        if (list.isEmpty()) return
        val current = _uiState.value.currentChannel
        val idx = list.indexOfFirst { it.id == current?.id }
        val next = list[(idx + 1) % list.size]
        selectChannel(next)
    }

    fun previousChannel() {
        val list = filteredChannelsFor(uiState.value)
        if (list.isEmpty()) return
        val current = _uiState.value.currentChannel
        val idx = list.indexOfFirst { it.id == current?.id }
        val prev = if (idx <= 0) list.last() else list[idx - 1]
        selectChannel(prev)
    }

    private fun startAutoSkipCountdown() {
        autoSkipJob?.cancel()
        autoSkipJob = viewModelScope.launch {
            for (sec in 3 downTo 1) {
                _uiState.value = _uiState.value.copy(autoSkipCountdown = sec)
                delay(1000L)
            }
            _uiState.value = _uiState.value.copy(autoSkipCountdown = 0)
            nextChannel()
        }
    }

    fun toggleFavorite(channel: Channel) {
        val currentlyFav = uiState.value.favorites.any { it.equals(channel.name, ignoreCase = true) }
        val targetFav = !currentlyFav
        val uid = currentUserId?.takeIf { it.isNotBlank() }
        viewModelScope.launch {
            if (uid == null) {
                val added = prefsRepo.toggleFavorite(channel.name)
                _uiState.value = _uiState.value.copy(
                    toastMessage = if (added) {
                        "Saved ${channel.name} to Favorites (sign in to cloud sync)"
                    } else {
                        "Removed ${channel.name} from Favorites"
                    }
                )
            } else {
                val result = favoritesSyncRepo.setFavorite(uid, channel, favorited = targetFav)
                if (result.isSuccess) {
                    _uiState.value = _uiState.value.copy(
                        toastMessage = if (targetFav) {
                            "Saved ${channel.name} to Cloud Favorites"
                        } else {
                            "Removed ${channel.name} from Cloud Favorites"
                        }
                    )
                } else {
                    val errMsg = result.exceptionOrNull()?.localizedMessage ?: "Cloud sync failed"
                    _uiState.value = _uiState.value.copy(
                        toastMessage = "Could not sync favorite: $errMsg"
                    )
                }
            }
        }
    }

    fun playSingleStreamUrl(url: String, title: String) {
        val cleanUrl = url.trim()
        if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
            _uiState.value = _uiState.value.copy(toastMessage = "Please enter a valid http:// or https:// stream URL.")
            return
        }
        val customChannel = Channel(
            id = "custom_${cleanUrl.hashCode()}",
            name = title.trim().ifBlank { "Custom Stream" },
            logoUrl = M3uRepository.DEFAULT_CHANNEL_LOGO,
            streamUrl = cleanUrl,
            group = "Custom",
            isLive = true,
            isMovie = cleanUrl.endsWith(".mp4", true) || cleanUrl.endsWith(".mkv", true)
        )
        _uiState.value = _uiState.value.copy(isAddSettingsOpen = false)
        selectChannel(customChannel)
    }

    fun addCustomPlaylist(name: String, url: String, imageUrl: String) {
        val cleanName = name.trim()
        val cleanUrl = url.trim()
        if (cleanName.isBlank() || (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://"))) {
            _uiState.value = _uiState.value.copy(toastMessage = "Enter a playlist name and a valid http(s) M3U URL.")
            return
        }
        val playlist = CustomPlaylist(
            id = "pl_${System.currentTimeMillis()}",
            name = cleanName,
            url = cleanUrl,
            imageUrl = imageUrl.trim()
        )
        viewModelScope.launch {
            prefsRepo.saveCustomPlaylist(playlist)
            _uiState.value = _uiState.value.copy(
                isAddSettingsOpen = false,
                toastMessage = "Saved playlist \"$cleanName\""
            )
            selectCustomPlaylist(playlist)
        }
    }

    fun deleteCustomPlaylist(id: String) {
        viewModelScope.launch {
            prefsRepo.deleteCustomPlaylist(id)
            if (_uiState.value.activeCustomPlaylistId == id) {
                _uiState.value = _uiState.value.copy(activeCustomPlaylistId = null)
            }
            _uiState.value = _uiState.value.copy(toastMessage = "Playlist deleted")
        }
    }

    fun startSleepTimer(minutes: Int) {
        sleepTimerJob?.cancel()
        _uiState.value = _uiState.value.copy(isSleepTimerOpen = false)
        if (minutes <= 0) {
            _uiState.value = _uiState.value.copy(
                sleepRemainingSec = 0,
                toastMessage = "Sleep timer cancelled"
            )
            return
        }
        sleepTimerJob = viewModelScope.launch {
            var remaining = minutes * 60
            _uiState.value = _uiState.value.copy(
                sleepRemainingSec = remaining,
                toastMessage = "Sleep timer set for $minutes min"
            )
            while (remaining > 0 && isActive) {
                delay(1000L)
                remaining--
                _uiState.value = _uiState.value.copy(sleepRemainingSec = remaining)
            }
            if (remaining == 0) {
                playerManager.pause()
                _uiState.value = _uiState.value.copy(toastMessage = "Sleep timer ended — playback paused")
            }
        }
    }

    fun verifyPin(pin: String) {
        val savedPin = uiState.value.settings.parentalPin
        if (pin == savedPin || savedPin.isBlank()) {
            _uiState.value = _uiState.value.copy(
                isPinLocked = false,
                pinError = null
            )
            if (_uiState.value.currentChannel == null) {
                val first = _uiState.value.liveChannels.firstOrNull() ?: _uiState.value.mainChannels.firstOrNull()
                if (first != null) selectChannel(first)
            }
        } else {
            _uiState.value = _uiState.value.copy(pinError = "Incorrect PIN. Try again.")
        }
    }

    fun updateSetting(transform: (AppSettings) -> AppSettings) {
        viewModelScope.launch {
            prefsRepo.updateSettings(transform)
        }
    }

    fun setParentalPin(pin: String) {
        if (pin.length != 4 || !pin.all { it.isDigit() }) {
            _uiState.value = _uiState.value.copy(toastMessage = "PIN must be 4 digits.")
            return
        }
        viewModelScope.launch {
            prefsRepo.updateSettings {
                it.copy(parentalLockEnabled = true, parentalPin = pin)
            }
            _uiState.value = _uiState.value.copy(toastMessage = "Parental PIN enabled")
        }
    }

    fun disableParentalLock() {
        viewModelScope.launch {
            prefsRepo.updateSettings {
                it.copy(parentalLockEnabled = false, parentalPin = "")
            }
            _uiState.value = _uiState.value.copy(
                isPinLocked = false,
                toastMessage = "Parental Lock disabled"
            )
        }
    }

    fun clearHistory() {
        viewModelScope.launch {
            prefsRepo.clearHistory()
            _uiState.value = _uiState.value.copy(toastMessage = "Watch history cleared")
        }
    }

    fun setFullscreen(enabled: Boolean) {
        _uiState.value = _uiState.value.copy(isFullscreen = enabled)
    }

    fun setAddSettingsOpen(open: Boolean) {
        _uiState.value = _uiState.value.copy(isAddSettingsOpen = open)
    }

    fun setSleepTimerOpen(open: Boolean) {
        _uiState.value = _uiState.value.copy(isSleepTimerOpen = open)
    }

    fun dismissVideoAnalyzer() {
        videoAnalysisJob?.cancel()
        _uiState.value = _uiState.value.copy(isVideoAnalyzerOpen = false)
    }

    fun openLiveTranslation() {
        _uiState.value = _uiState.value.copy(isLiveTranslationOpen = true)
    }

    fun dismissLiveTranslation() {
        liveTranslationEngine.stop()
        _uiState.value = _uiState.value.copy(isLiveTranslationOpen = false)
    }

    fun updateLiveTranslationConfig(
        sourceLanguage: String? = null,
        targetLanguage: String? = null,
        voiceName: String? = null
    ) {
        liveTranslationEngine.updateConfig(
            sourceLanguage = sourceLanguage,
            targetLanguage = targetLanguage,
            voiceName = voiceName
        )
    }

    fun startLiveTranslation() {
        liveTranslationEngine.start(channelContextName = _uiState.value.currentChannel?.name)
    }

    fun stopLiveTranslation() {
        liveTranslationEngine.stop()
    }

    fun clearLiveTranslationTranscripts() {
        liveTranslationEngine.clearTranscripts()
    }

    fun clearAiSearch() {
        _aiSearchState.value = AiSearchUiState.Idle
    }

    fun consumeToast() {
        _uiState.value = _uiState.value.copy(toastMessage = null)
    }

    fun saveUserGeminiKey(rawKey: String, runPendingSearch: Boolean = false) {
        val rawTrimmed = rawKey.trim()
        val clean = ADMxTVAiRepository.normalizeApiKey(rawKey)
        if (rawTrimmed.isNotEmpty() && clean.isEmpty()) {
            _uiState.value = _uiState.value.copy(
                toastMessage = ADMxTVAiRepository.explainValidationError(rawKey)
            )
            return
        }
        val pendingQuery = _uiState.value.pendingAiQuery
        _uiState.value = _uiState.value.copy(
            isByokPromptOpen = false,
            pendingAiQuery = null
        )
        viewModelScope.launch {
            prefsRepo.setUserGeminiApiKey(clean)
            if (clean.isNotEmpty()) {
                prefsRepo.setByokPromptDismissed(false)
            }
            _uiState.value = _uiState.value.copy(
                toastMessage = if (clean.isNotEmpty()) {
                    "Personal Gemini key saved on this device."
                } else {
                    "Personal Gemini key removed."
                }
            )
            if (runPendingSearch && !pendingQuery.isNullOrBlank()) {
                runAiChannelSearch(
                    rawQuery = pendingQuery,
                    skipPrompt = true,
                    forceByok = clean.isNotEmpty()
                )
            }
        }
    }

    fun clearUserGeminiKey() {
        viewModelScope.launch {
            prefsRepo.setUserGeminiApiKey("")
            _uiState.value = _uiState.value.copy(toastMessage = "Personal Gemini key cleared.")
        }
    }

    fun skipByokPrompt(dontAskAgain: Boolean) {
        val pendingQuery = _uiState.value.pendingAiQuery
        _uiState.value = _uiState.value.copy(
            isByokPromptOpen = false,
            pendingAiQuery = null
        )
        viewModelScope.launch {
            if (dontAskAgain) {
                prefsRepo.setByokPromptDismissed(true)
            }
            if (!pendingQuery.isNullOrBlank()) {
                runAiChannelSearch(rawQuery = pendingQuery, skipPrompt = true, forceByok = false)
            }
        }
    }

    fun dismissByokPrompt() {
        _uiState.value = _uiState.value.copy(
            isByokPromptOpen = false,
            pendingAiQuery = null
        )
    }

    // 4-Tier AI Channel Discovery: Local/Global Knowledge (0 credits) -> User BYOK -> Firebase AI Logic Fallback
    fun runAiChannelSearch(
        rawQuery: String? = null,
        skipPrompt: Boolean = false,
        forceByok: Boolean = false
    ) {
        val query = (rawQuery ?: _uiState.value.searchQuery).trim()
        if (query.isBlank()) {
            _uiState.value = _uiState.value.copy(toastMessage = "Type a genre, sport, language, or channel to search with AI.")
            return
        }
        val catalog = fullCatalog()
        if (catalog.isEmpty()) {
            _uiState.value = _uiState.value.copy(toastMessage = "Channel catalog is still loading. Try again in a moment.")
            return
        }

        _uiState.value = _uiState.value.copy(searchQuery = query)
        commitSearchHistory(query)

        val activeSettings = uiState.value.settings
        val userKey = activeSettings.userGeminiApiKey.trim()
        if (!skipPrompt && userKey.isEmpty() && !activeSettings.byokPromptDismissed) {
            _uiState.value = _uiState.value.copy(
                isByokPromptOpen = true,
                pendingAiQuery = query
            )
            return
        }

        // Tier 1: Zero-Credit Local Smart Search + Global Knowledge Base
        val tier1Result: AiChannelSearchResult? = if (!forceByok) {
            AiKnowledgeEngine.searchLocalAndGlobal(
                rawQuery = query,
                catalog = catalog,
                localLearned = localLearnedQueries,
                globalKnowledge = globalKnowledgeSnapshot
            )
        } else {
            null
        }

        val tokenCount = AiKnowledgeEngine.tokenizeQuery(query).size
        if (tier1Result != null && (userKey.isEmpty() || tokenCount < 3)) {
            val matched = AiKnowledgeEngine.resolveChannelsByNames(tier1Result.matchedNames, catalog)
            if (matched.isNotEmpty()) {
                _aiSearchState.value = AiSearchUiState.Results(
                    query = query,
                    summary = tier1Result.summary,
                    matchedChannels = matched,
                    sourceBadge = tier1Result.sourceBadge
                )
                return
            }
        }

        _aiSearchState.value = AiSearchUiState.Loading
        viewModelScope.launch {
            try {
                // Tier 3: User's Personal Gemini Key (BYOK — 0 developer credits)
                if (userKey.isNotEmpty()) {
                    try {
                        val tier3 = aiRepo.searchWithUserByokGemini(query, catalog, userKey)
                        val matchedByok = AiKnowledgeEngine.resolveChannelsByNames(tier3.matchedNames, catalog)
                        if (matchedByok.isNotEmpty()) {
                            persistAndShareAiDiscovery(query, tier3.keywords, matchedByok, tier3.sourceKey)
                            _aiSearchState.value = AiSearchUiState.Results(
                                query = query,
                                summary = tier3.summary,
                                matchedChannels = matchedByok,
                                sourceBadge = tier3.sourceBadge
                            )
                            return@launch
                        }
                    } catch (ce: CancellationException) {
                        throw ce
                    } catch (byokErr: Exception) {
                        Log.w(TAG, "User BYOK search failed, checking fallback", byokErr)
                        _uiState.value = _uiState.value.copy(
                            toastMessage = byokErr.localizedMessage ?: "Your Gemini key failed; trying free fallback"
                        )
                    }
                    if (tier1Result != null) {
                        val matchedTier1 = AiKnowledgeEngine.resolveChannelsByNames(tier1Result.matchedNames, catalog)
                        if (matchedTier1.isNotEmpty()) {
                            _aiSearchState.value = AiSearchUiState.Results(
                                query = query,
                                summary = tier1Result.summary,
                                matchedChannels = matchedTier1,
                                sourceBadge = tier1Result.sourceBadge
                            )
                            return@launch
                        }
                    }
                }

                // Tier 4: Automatic Firebase AI Logic Fallback ONLY on 0 local matches (teaches global index)
                val tier4 = aiRepo.searchChannelsWithFirebaseAi(query, catalog)
                val matchedCloud = AiKnowledgeEngine.resolveChannelsByNames(tier4.matchedNames, catalog)
                if (matchedCloud.isNotEmpty()) {
                    persistAndShareAiDiscovery(query, tier4.keywords, matchedCloud, tier4.sourceKey)
                    _aiSearchState.value = AiSearchUiState.Results(
                        query = query,
                        summary = tier4.summary,
                        matchedChannels = matchedCloud,
                        sourceBadge = tier4.sourceBadge
                    )
                    _uiState.value = _uiState.value.copy(
                        toastMessage = "Learned new AI search intent for global catalog!"
                    )
                } else {
                    val fallbackMatched = tier1Result?.let {
                        AiKnowledgeEngine.resolveChannelsByNames(it.matchedNames, catalog)
                    }.orEmpty()
                    _aiSearchState.value = AiSearchUiState.Results(
                        query = query,
                        summary = if (fallbackMatched.isNotEmpty()) tier1Result?.summary.orEmpty() else "No exact catalog match for \"$query\"",
                        matchedChannels = fallbackMatched,
                        sourceBadge = tier1Result?.sourceBadge ?: "Local Smart"
                    )
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                Log.e(TAG, "AI channel search error", e)
                if (tier1Result != null) {
                    val fallbackMatched = AiKnowledgeEngine.resolveChannelsByNames(tier1Result.matchedNames, catalog)
                    if (fallbackMatched.isNotEmpty()) {
                        _aiSearchState.value = AiSearchUiState.Results(
                            query = query,
                            summary = tier1Result.summary,
                            matchedChannels = fallbackMatched,
                            sourceBadge = tier1Result.sourceBadge
                        )
                        return@launch
                    }
                }
                _aiSearchState.value = AiSearchUiState.Error(
                    e.localizedMessage ?: "AI channel search failed. Please check your connection and try again."
                )
            }
        }
    }

    private fun persistAndShareAiDiscovery(
        rawQuery: String,
        keywords: List<String>,
        matchedChannels: List<Channel>,
        source: String
    ) {
        val names = matchedChannels.map { it.name }.distinct().take(12)
        if (names.isEmpty()) return
        val normalized = rawQuery.trim().lowercase()
        viewModelScope.launch {
            prefsRepo.saveLearnedAiQuery(
                normalizedQuery = normalized,
                keywords = keywords,
                matchedChannels = names,
                source = source
            )
            AiKnowledgeEngine.recordDiscoveryToFirestore(
                db = firestoreDb,
                rawQuery = rawQuery,
                keywords = keywords,
                matchedNames = names,
                source = source
            )
        }
    }

    // Live Video Content Analyzer (prefers User BYOK if saved, otherwise Firebase AI Logic)
    fun analyzeCurrentVideo(
        userQuestion: String? = null,
        overrideChannelName: String? = null,
        overrideChannelGroup: String? = null
    ) {
        val activeChannel = _uiState.value.currentChannel ?: overrideChannelName?.let {
            Channel(
                id = "web_${it.hashCode()}",
                name = it,
                logoUrl = M3uRepository.DEFAULT_CHANNEL_LOGO,
                streamUrl = "",
                group = overrideChannelGroup ?: "Live TV",
                isLive = true,
                isMovie = false
            )
        }
        val frame = if (_uiState.value.experienceMode == AppExperienceMode.NATIVE_PLAYER) {
            playerManager.captureCurrentFrame()
        } else {
            null
        }
        _capturedFramePreview.value = frame
        _uiState.value = _uiState.value.copy(isVideoAnalyzerOpen = true)
        _videoAnalysisState.value = VideoAnalysisUiState.Loading

        val userByokKey = uiState.value.settings.userGeminiApiKey
        videoAnalysisJob?.cancel()
        videoAnalysisJob = viewModelScope.launch {
            try {
                var finalText = ""
                aiRepo.analyzeVideoContentStream(
                    capturedFrame = frame,
                    channel = activeChannel,
                    userQuestion = userQuestion,
                    userGeminiApiKey = userByokKey
                ).collect { partial ->
                    finalText = partial
                    _videoAnalysisState.value = VideoAnalysisUiState.Streaming(partial)
                }
                _videoAnalysisState.value = VideoAnalysisUiState.Success(finalText)
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                Log.e(TAG, "Video analysis error", e)
                _videoAnalysisState.value = VideoAnalysisUiState.Error(
                    e.localizedMessage ?: "Unable to analyze video content right now."
                )
            }
        }
    }

    fun toggleViewerStatsPopover() {
        _uiState.value = _uiState.value.copy(
            isViewerStatsPopoverOpen = !_uiState.value.isViewerStatsPopoverOpen
        )
    }

    fun dismissViewerStatsPopover() {
        if (_uiState.value.isViewerStatsPopoverOpen) {
            _uiState.value = _uiState.value.copy(isViewerStatsPopoverOpen = false)
        }
    }

    private fun schedulePreviewPlayback(channel: Channel?, delayMs: Long) {
        previewStartJob?.cancel()
        if (channel == null ||
            channel.streamUrl.isBlank() ||
            channel.streamUrl == _uiState.value.currentChannel?.streamUrl
        ) {
            previewPlayer?.stopPreview()
            return
        }
        previewStartJob = viewModelScope.launch {
            if (delayMs > 0L) delay(delayMs)
            if (_uiState.value.experienceMode == AppExperienceMode.NATIVE_PLAYER &&
                _uiState.value.previewChannel?.id == channel.id
            ) {
                previewPlayer?.startPreview(channel)
            }
        }
    }

    fun onHoverChannelPreview(channel: Channel) {
        hoverClearJob?.cancel()
        if (!_uiState.value.isPreviewPinned) {
            _uiState.value = _uiState.value.copy(previewChannel = channel)
            schedulePreviewPlayback(channel, 220L)
        }
    }

    fun onPreviewPanelHoverChanged(hovered: Boolean) {
        isPointerInsidePreviewPanel = hovered
        if (hovered) {
            hoverClearJob?.cancel()
        } else if (!_uiState.value.isPreviewPinned && _uiState.value.previewChannel != null) {
            val currentPreviewId = _uiState.value.previewChannel?.id
            hoverClearJob?.cancel()
            hoverClearJob = viewModelScope.launch {
                delay(400L)
                if (!isPointerInsidePreviewPanel &&
                    !_uiState.value.isPreviewPinned &&
                    _uiState.value.previewChannel?.id == currentPreviewId
                ) {
                    _uiState.value = _uiState.value.copy(previewChannel = null)
                    previewPlayer?.stopPreview()
                }
            }
        }
    }

    fun onClearHoverChannelPreview(channel: Channel) {
        if (_uiState.value.isPreviewPinned || _uiState.value.previewChannel?.id != channel.id) {
            return
        }
        hoverClearJob?.cancel()
        hoverClearJob = viewModelScope.launch {
            delay(400L)
            if (!isPointerInsidePreviewPanel &&
                !_uiState.value.isPreviewPinned &&
                _uiState.value.previewChannel?.id == channel.id
            ) {
                _uiState.value = _uiState.value.copy(previewChannel = null)
                previewPlayer?.stopPreview()
            }
        }
    }

    fun onFocusChannelPreview(channel: Channel) {
        hoverClearJob?.cancel()
        if (!_uiState.value.isPreviewPinned) {
            _uiState.value = _uiState.value.copy(previewChannel = channel)
            schedulePreviewPlayback(channel, 250L)
        }
    }

    fun onPinChannelPreview(channel: Channel) {
        hoverClearJob?.cancel()
        _uiState.value = _uiState.value.copy(
            previewChannel = channel,
            isPreviewPinned = true
        )
        schedulePreviewPlayback(channel, 0L)
    }

    fun togglePreviewMute() {
        previewPlayer?.toggleMute()
    }

    fun clearSidebarPreview() {
        hoverClearJob?.cancel()
        previewStartJob?.cancel()
        isPointerInsidePreviewPanel = false
        _uiState.value = _uiState.value.copy(
            previewChannel = null,
            isPreviewPinned = false
        )
        previewPlayer?.stopPreview()
    }

    fun onAppStart() {
        isAppForeground = true
        if (streamPollingJob?.isActive != true) {
            startPeriodicStreamHealthPolling()
        }
        if ((System.currentTimeMillis() - _uiState.value.lastStreamPollAtMs) >= STREAM_POLL_COOLDOWN_MS) {
            pollVisibleChannelsNow(force = false)
        }
        val current = _uiState.value.currentChannel
        if (_uiState.value.experienceMode == AppExperienceMode.NATIVE_PLAYER &&
            current != null &&
            activeStatsSessionKey == null
        ) {
            switchStatsPresence(current)
        }
    }

    fun onAppStop() {
        isAppForeground = false
        streamPollingJob?.cancel()
        manualPollJob?.cancel()
        liveTranslationEngine.stop()
        previewStartJob?.cancel()
        previewPlayer?.stopPreview()
        if (activeStatsSessionKey != null) {
            switchStatsPresence(null)
        }
    }

    private fun switchStatsPresence(target: Channel?) {
        statsObserveJob?.cancel()
        if (target == null) {
            _uiState.value = _uiState.value.copy(
                channelStatsState = ChannelStatsUiState.Idle,
                isViewerStatsPopoverOpen = false
            )
        } else if (!channelStatsRepo.isConfigured) {
            _uiState.value = _uiState.value.copy(
                channelStatsState = ChannelStatsUiState.Unavailable(
                    "Firebase config not active in this build; live counters are offline."
                )
            )
        } else {
            _uiState.value = _uiState.value.copy(channelStatsState = ChannelStatsUiState.Loading)
        }

        viewModelScope.launch {
            statsSessionMutex.withLock {
                val previousKey = activeStatsSessionKey
                if (previousKey != null) {
                    activeStatsSessionKey = null
                    channelStatsRepo.leaveChannelSession(previousKey)
                }

                if (target == null ||
                    !channelStatsRepo.isConfigured ||
                    _uiState.value.experienceMode != AppExperienceMode.NATIVE_PLAYER ||
                    _uiState.value.currentChannel?.streamUrl != target.streamUrl
                ) {
                    return@withLock
                }

                val targetKey = ChannelStatsUtils.channelKey(target.streamUrl, target.name)
                statsObserveJob = viewModelScope.launch {
                    channelStatsRepo.observeChannelStats(target)
                        .catch { err ->
                            _uiState.value = _uiState.value.copy(
                                channelStatsState = ChannelStatsUiState.Unavailable(
                                    err.localizedMessage ?: "Live stats temporarily unavailable"
                                )
                            )
                        }
                        .collect { stats ->
                            if (_uiState.value.currentChannel?.streamUrl == target.streamUrl) {
                                _uiState.value = _uiState.value.copy(
                                    channelStatsState = if (stats != null) {
                                        ChannelStatsUiState.Live(
                                            channelKey = targetKey,
                                            channelName = stats.channelName.ifBlank { target.name },
                                            group = stats.group.ifBlank { target.group.ifBlank { "General" } },
                                            mediaType = stats.mediaType,
                                            activeViewers = stats.activeViewers,
                                            totalViews = stats.totalViews,
                                            peakViewers = stats.peakViewers,
                                            androidViewers = stats.androidViewers,
                                            webViewers = stats.webViewers,
                                            desktopViewers = stats.desktopViewers,
                                            isRealtimeConnected = true
                                        )
                                    } else {
                                        ChannelStatsUiState.Live(
                                            channelKey = targetKey,
                                            channelName = target.name,
                                            group = target.group.ifBlank { "General" },
                                            mediaType = if (target.isMovie) "movie" else "live",
                                            activeViewers = 1L,
                                            totalViews = 1L,
                                            peakViewers = 1L,
                                            androidViewers = 1L,
                                            webViewers = 0L,
                                            desktopViewers = 0L,
                                            isRealtimeConnected = true
                                        )
                                    }
                                )
                            }
                        }
                }

                val enterResult = channelStatsRepo.enterChannelSession(target)
                if (enterResult.isSuccess) {
                    activeStatsSessionKey = enterResult.getOrNull()
                } else if (_uiState.value.channelStatsState is ChannelStatsUiState.Loading) {
                    _uiState.value = _uiState.value.copy(
                        channelStatsState = ChannelStatsUiState.Unavailable(
                            enterResult.exceptionOrNull()?.localizedMessage ?: "Unable to connect live stats"
                        )
                    )
                }
            }
        }
    }

    fun setEpgTimelineOpen(open: Boolean) {
        _uiState.value = _uiState.value.copy(
            isEpgTimelineOpen = open,
            epgClockMs = System.currentTimeMillis()
        )
        if (open && _uiState.value.epgProgramsByChannel.isEmpty() && !_uiState.value.isLoadingEpg) {
            refreshEpgNow(silent = false)
        }
    }

    fun refreshEpgNow(silent: Boolean = false) {
        val catalog = (_uiState.value.liveChannels +
            _uiState.value.mainChannels +
            _uiState.value.customPlaylistChannels.values.flatten())
            .distinctBy { XmltvRepository.channelMatchKey(it) }
        if (catalog.isEmpty()) return

        epgLoadJob?.cancel()
        epgLoadJob = viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoadingEpg = true)
            val customUrls = prefsRepo.customXmltvUrlsFlow.first()
            val headerUrls = m3uRepo.discoveredEpgUrls.value
            val result = runCatching {
                xmltvRepo.loadEpgForCatalog(
                    catalog = catalog,
                    playlistHeaderUrls = headerUrls,
                    customUrls = customUrls,
                    nowMs = System.currentTimeMillis()
                )
            }.getOrNull()

            if (result != null) {
                _uiState.value = _uiState.value.copy(
                    epgProgramsByChannel = result.programsByChannelKey,
                    epgSources = result.sources,
                    isLoadingEpg = false,
                    epgClockMs = System.currentTimeMillis(),
                    toastMessage = if (!silent) {
                        "TV Guide synced (${result.programsByChannelKey.size} channels matched)"
                    } else {
                        _uiState.value.toastMessage
                    }
                )
                syncAutoRemindersForSubscribedChannels(result.programsByChannelKey)
            } else {
                _uiState.value = _uiState.value.copy(
                    isLoadingEpg = false,
                    toastMessage = if (!silent) "Could not refresh XMLTV guide right now." else _uiState.value.toastMessage
                )
            }
        }
    }

    fun addCustomXmltvSource(rawUrl: String) {
        val clean = rawUrl.trim()
        if (!clean.startsWith("http://", ignoreCase = true) && !clean.startsWith("https://", ignoreCase = true)) {
            _uiState.value = _uiState.value.copy(toastMessage = "Enter a valid http:// or https:// XMLTV (.xml / .xml.gz) URL.")
            return
        }
        viewModelScope.launch {
            prefsRepo.addCustomXmltvUrl(clean)
            _uiState.value = _uiState.value.copy(toastMessage = "Added custom XMLTV source. Syncing guide...")
            refreshEpgNow(silent = false)
        }
    }

    fun removeCustomXmltvSource(url: String) {
        viewModelScope.launch {
            prefsRepo.removeCustomXmltvUrl(url)
            _uiState.value = _uiState.value.copy(toastMessage = "Removed custom XMLTV source.")
            refreshEpgNow(silent = true)
        }
    }

    fun channelNotifyKey(channel: Channel): String {
        return XmltvRepository.channelMatchKey(channel).ifBlank { channel.name.trim() }
    }

    fun isChannelNotifyEnabled(channel: Channel?, state: ADMxTVUiState = uiState.value): Boolean {
        if (channel == null) return false
        return state.subscribedNotifyChannels.contains(channelNotifyKey(channel))
    }

    fun hasActivePreShowAlert(state: ADMxTVUiState = uiState.value, nowMs: Long = System.currentTimeMillis()): Boolean {
        if (state.activeInAppReminder != null) return true
        return state.reminders.any { r ->
            val allowedByChannel = !r.isAutoChannelSub ||
                state.subscribedNotifyChannels.contains(
                    r.channelKey.ifBlank { r.streamUrl.ifBlank { r.channelId } }
                )
            allowedByChannel &&
                !r.isAlertDismissed &&
                nowMs >= r.notifyAtMs &&
                nowMs < r.endTimeMs
        }
    }

    fun toggleChannelNotification(channel: Channel?, notificationPermissionGranted: Boolean = true) {
        if (channel == null) return
        val chKey = channelNotifyKey(channel)
        viewModelScope.launch {
            val enabled = prefsRepo.toggleSubscribedNotifyChannel(chKey)
            if (!enabled) {
                val removedIds = prefsRepo.removeAutoRemindersForChannel(
                    channelKey = chKey,
                    streamUrl = channel.streamUrl,
                    channelId = channel.id
                )
                appContext?.let { ctx ->
                    removedIds.forEach { EpgReminderScheduler.cancelReminder(ctx, it) }
                }
                val active = _uiState.value.activeInAppReminder
                if (active != null && active.isAutoChannelSub && (
                        active.channelKey == chKey ||
                            active.streamUrl == channel.streamUrl ||
                            active.channelId == channel.id
                        )
                ) {
                    _uiState.value = _uiState.value.copy(activeInAppReminder = null)
                }
                _uiState.value = _uiState.value.copy(
                    toastMessage = "Notifications OFF for ${channel.name}"
                )
            } else {
                val armedCount = syncAutoRemindersForChannel(
                    channel = channel,
                    channelKey = chKey,
                    epgMap = _uiState.value.epgProgramsByChannel,
                    notificationPermissionGranted = notificationPermissionGranted
                )
                val msg = when {
                    armedCount > 0 && notificationPermissionGranted ->
                        "Notifications ON for ${channel.name} ($armedCount shows armed)"
                    armedCount > 0 ->
                        "In-app notifications ON for ${channel.name} ($armedCount shows armed)"
                    else ->
                        "Notifications ON for ${channel.name} • waiting for XMLTV schedule"
                }
                _uiState.value = _uiState.value.copy(toastMessage = msg)
            }
        }
    }

    private suspend fun syncAutoRemindersForSubscribedChannels(
        epgMap: Map<String, List<EpgProgram>> = _uiState.value.epgProgramsByChannel
    ) {
        val subscribed = prefsRepo.subscribedNotifyChannelsFlow.first()
        val purgedIds = prefsRepo.purgeUnsubscribedAutoReminders(subscribed)
        appContext?.let { ctx ->
            purgedIds.forEach { EpgReminderScheduler.cancelReminder(ctx, it) }
        }
        if (subscribed.isEmpty() || epgMap.isEmpty()) return

        val catalogByKey = fullCatalog().associateBy { channelNotifyKey(it) }
        subscribed.forEach { chKey ->
            val channel = catalogByKey[chKey] ?: return@forEach
            syncAutoRemindersForChannel(
                channel = channel,
                channelKey = chKey,
                epgMap = epgMap,
                notificationPermissionGranted = appContext?.let {
                    EpgReminderScheduler.hasNotificationPermission(it)
                } ?: true
            )
        }
    }

    private suspend fun syncAutoRemindersForChannel(
        channel: Channel,
        channelKey: String,
        epgMap: Map<String, List<EpgProgram>>,
        notificationPermissionGranted: Boolean
    ): Int {
        val now = System.currentTimeMillis()
        val matchKey = XmltvRepository.channelMatchKey(channel)
        val programs = epgMap[matchKey].orEmpty()
            .filter { it.startTimeMs > now && it.startTimeMs <= now + 24 * 3_600_000L }
            .take(12)
        if (programs.isEmpty()) return 0

        val existingById = uiState.value.reminders.associateBy { it.id }
        val built = programs.map { prog ->
            val id = reminderIdFor(channel, prog)
            val notifyAt = prog.startTimeMs - 5 * 60_000L
            val prev = existingById[id]
            ShowReminder(
                id = id,
                channelId = channel.id,
                channelName = channel.name,
                channelLogo = channel.logoUrl,
                streamUrl = channel.streamUrl,
                programTitle = prog.title,
                startTimeMs = prog.startTimeMs,
                endTimeMs = prog.endTimeMs,
                notifyAtMs = notifyAt,
                triggered = prev?.triggered ?: false,
                channelKey = channelKey,
                isAutoChannelSub = true,
                isAlertDismissed = prev?.isAlertDismissed ?: false
            )
        }

        prefsRepo.mergeAutoRemindersForChannel(channelKey, built)
        appContext?.let { ctx ->
            built.forEach { r ->
                if (!r.triggered && r.notifyAtMs > now) {
                    EpgReminderScheduler.scheduleReminder(ctx, r)
                } else if (!r.triggered && !r.isAlertDismissed && r.notifyAtMs <= now && r.startTimeMs > now) {
                    prefsRepo.markReminderTriggered(r.id)
                    _uiState.value = _uiState.value.copy(activeInAppReminder = r.copy(triggered = true))
                    if (notificationPermissionGranted) {
                        EpgReminderScheduler.postReminderNotification(
                            context = ctx,
                            reminderId = r.id,
                            channelId = r.channelId,
                            channelName = r.channelName,
                            streamUrl = r.streamUrl,
                            programTitle = r.programTitle,
                            startTimeMs = r.startTimeMs
                        )
                    }
                }
            }
        }
        return built.size
    }

    fun reminderIdFor(channel: Channel, program: EpgProgram): String {
        val key = XmltvRepository.channelMatchKey(channel)
        return "${key.hashCode()}_${program.startTimeMs}_${program.title.hashCode()}"
    }

    fun toggleProgramReminder(channel: Channel, program: EpgProgram, notificationPermissionGranted: Boolean = true) {
        val id = reminderIdFor(channel, program)
        val existing = uiState.value.reminders.firstOrNull { it.id == id }
        val now = System.currentTimeMillis()

        if (existing != null) {
            appContext?.let { EpgReminderScheduler.cancelReminder(it, id) }
            viewModelScope.launch {
                prefsRepo.removeReminder(id)
                _uiState.value = _uiState.value.copy(toastMessage = "Reminder cancelled for ${program.title}")
            }
            return
        }

        if (program.endTimeMs <= now) {
            _uiState.value = _uiState.value.copy(toastMessage = "This broadcast has already ended.")
            return
        }

        val notifyAt = program.startTimeMs - 5 * 60_000L
        val alreadyDue = notifyAt <= now
        val reminder = ShowReminder(
            id = id,
            channelId = channel.id,
            channelName = channel.name,
            channelLogo = channel.logoUrl,
            streamUrl = channel.streamUrl,
            programTitle = program.title,
            startTimeMs = program.startTimeMs,
            endTimeMs = program.endTimeMs,
            notifyAtMs = notifyAt,
            triggered = alreadyDue,
            channelKey = channelNotifyKey(channel),
            isAutoChannelSub = false,
            isAlertDismissed = false
        )

        viewModelScope.launch {
            prefsRepo.saveReminder(reminder)
            if (alreadyDue) {
                _uiState.value = _uiState.value.copy(
                    activeInAppReminder = reminder,
                    toastMessage = "${program.title} starts very soon on ${channel.name}!"
                )
                appContext?.let { ctx ->
                    EpgReminderScheduler.postReminderNotification(
                        context = ctx,
                        reminderId = reminder.id,
                        channelId = reminder.channelId,
                        channelName = reminder.channelName,
                        streamUrl = reminder.streamUrl,
                        programTitle = reminder.programTitle,
                        startTimeMs = reminder.startTimeMs
                    )
                }
            } else {
                appContext?.let { EpgReminderScheduler.scheduleReminder(it, reminder) }
                _uiState.value = _uiState.value.copy(
                    toastMessage = if (notificationPermissionGranted) {
                        "Reminder set 5 min before \"${program.title}\""
                    } else {
                        "In-app reminder set 5 min before \"${program.title}\" (notifications off)"
                    }
                )
            }
        }
    }

    fun removeReminderById(reminderId: String) {
        appContext?.let { EpgReminderScheduler.cancelReminder(it, reminderId) }
        viewModelScope.launch {
            prefsRepo.removeReminder(reminderId)
            if (_uiState.value.activeInAppReminder?.id == reminderId) {
                _uiState.value = _uiState.value.copy(activeInAppReminder = null)
            }
            _uiState.value = _uiState.value.copy(toastMessage = "Reminder removed")
        }
    }

    fun dismissInAppReminder() {
        val currentActive = _uiState.value.activeInAppReminder
        _uiState.value = _uiState.value.copy(activeInAppReminder = null)
        viewModelScope.launch {
            if (currentActive != null) {
                prefsRepo.markReminderAlertDismissed(currentActive.id)
            }
            val now = System.currentTimeMillis()
            uiState.value.reminders.filter {
                !it.isAlertDismissed && now >= it.notifyAtMs && now < it.endTimeMs
            }.forEach { prefsRepo.markReminderAlertDismissed(it.id) }
        }
    }

    fun tuneToReminderChannel(reminder: ShowReminder) {
        _uiState.value = _uiState.value.copy(
            activeInAppReminder = null,
            isEpgTimelineOpen = false,
            experienceMode = AppExperienceMode.NATIVE_PLAYER
        )
        viewModelScope.launch {
            prefsRepo.markReminderAlertDismissed(reminder.id)
        }
        handleExternalTuneIntent(reminder.streamUrl, reminder.channelId, reminder.channelName)
    }

    fun handleExternalTuneIntent(streamUrl: String?, channelId: String?, channelName: String?) {
        val cleanUrl = streamUrl?.trim().orEmpty()
        val cleanId = channelId?.trim().orEmpty()
        val cleanName = channelName?.trim().orEmpty()
        if (cleanUrl.isEmpty() && cleanId.isEmpty() && cleanName.isEmpty()) return

        val catalog = fullCatalog()
        if (catalog.isEmpty()) {
            pendingExternalTune = Triple(cleanUrl, cleanId, cleanName)
            return
        }

        val match = catalog.firstOrNull {
            (cleanUrl.isNotEmpty() && it.streamUrl == cleanUrl) ||
                (cleanId.isNotEmpty() && it.id == cleanId) ||
                (cleanName.isNotEmpty() && it.name.equals(cleanName, ignoreCase = true))
        }
        if (match != null) {
            _uiState.value = _uiState.value.copy(
                experienceMode = AppExperienceMode.NATIVE_PLAYER,
                isEpgTimelineOpen = false,
                activeInAppReminder = null
            )
            selectChannel(match, fromUser = true)
        } else if (cleanUrl.startsWith("http://", ignoreCase = true) || cleanUrl.startsWith("https://", ignoreCase = true)) {
            playSingleStreamUrl(cleanUrl, cleanName.ifBlank { "Scheduled Broadcast" })
        }
    }

    private fun startEpgClockAndReminderTicker() {
        epgTickerJob?.cancel()
        epgTickerJob = viewModelScope.launch {
            while (isActive) {
                val now = System.currentTimeMillis()
                if (kotlin.math.abs(now - _uiState.value.epgClockMs) >= 30_000L) {
                    _uiState.value = _uiState.value.copy(epgClockMs = now)
                }
                val currentState = uiState.value
                val due = currentState.reminders.firstOrNull { r ->
                    val allowedByChannel = !r.isAutoChannelSub ||
                        currentState.subscribedNotifyChannels.contains(
                            r.channelKey.ifBlank { r.streamUrl.ifBlank { r.channelId } }
                        )
                    allowedByChannel &&
                        !r.triggered &&
                        now >= r.notifyAtMs &&
                        now < r.endTimeMs
                }
                if (due != null) {
                    prefsRepo.markReminderTriggered(due.id)
                    _uiState.value = _uiState.value.copy(activeInAppReminder = due.copy(triggered = true))
                    appContext?.let { ctx ->
                        EpgReminderScheduler.postReminderNotification(
                            context = ctx,
                            reminderId = due.id,
                            channelId = due.channelId,
                            channelName = due.channelName,
                            streamUrl = due.streamUrl,
                            programTitle = due.programTitle,
                            startTimeMs = due.startTimeMs
                        )
                    }
                }
                delay(15_000L)
            }
        }
    }

    override fun onCleared() {
        sleepTimerJob?.cancel()
        autoSkipJob?.cancel()
        videoAnalysisJob?.cancel()
        statsObserveJob?.cancel()
        hoverClearJob?.cancel()
        previewStartJob?.cancel()
        streamPollingJob?.cancel()
        manualPollJob?.cancel()
        epgLoadJob?.cancel()
        epgTickerJob?.cancel()
        liveTranslationEngine.release()
        val keyToLeave = activeStatsSessionKey
        activeStatsSessionKey = null
        if (keyToLeave != null) {
            CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
                channelStatsRepo.leaveChannelSession(keyToLeave)
            }
        }
        previewPlayer?.release()
        playerManager.release()
        super.onCleared()
    }
}
