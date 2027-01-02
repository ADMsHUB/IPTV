package com.example

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircleOutline
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.credentials.CredentialManager
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.ai.ADMxTVAiRepository
import com.example.auth.TelegramOidcAuth
import com.example.auth.UnifiedAuthDialog
import com.example.auth.attemptAutoSignIn
import com.example.auth.authStateFlow
import com.example.auth.onGoogleSignInClicked
import com.example.auth.signOut
import com.example.data.ChannelStatsRepository
import com.example.data.FavoritesSyncRepository
import com.example.data.M3uRepository
import com.example.data.PreferencesRepository
import com.example.data.resolveFirestoreInstance
import com.example.epg.EpgReminderScheduler
import com.example.model.AppExperienceMode
import com.example.model.Channel
import com.example.model.EpgProgram
import com.example.model.PreviewPlacement
import com.example.player.ADMxTVPlayerManager
import com.example.player.ChannelPreviewPlayer
import com.example.ui.ADMxTVViewModel
import com.example.ui.components.AddAndSettingsDialog
import com.example.ui.components.AppUpdateBanner
import com.example.ui.components.ByokGeminiKeyDialog
import com.example.ui.components.CenterPreviewPopup
import com.example.ui.components.ChannelBrowserPanel
import com.example.ui.components.EpgTimelineModal
import com.example.ui.components.InAppShowReminderBanner
import com.example.ui.components.LiveTranslationSheet
import com.example.ui.components.NativePlayerStage
import com.example.ui.components.NowPlayingBroadcastBar
import com.example.ui.components.SleepTimerDialog
import com.example.ui.components.VideoAnalyzerSheet
import com.example.ui.components.WebSuiteView
import com.example.ui.theme.BroadcastCrimson
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSlate
import com.example.ui.theme.ElectricCyan
import com.example.ui.theme.ElevatedSlate
import com.example.ui.theme.LiveEmerald
import com.example.ui.theme.NeonViolet
import com.example.ui.theme.ObsidianBg
import com.example.ui.theme.TextMuted
import com.example.ui.theme.ADMxTVTheme
import com.example.data.LivePlatformConfigRepository
import com.example.data.ReferralRepository
import com.example.data.WatchStreakRepository
import com.example.ui.components.AdminConsoleDialog
import com.example.ui.components.GuestStreakPromptDialog
import com.example.ui.components.WatchStreakModal
import com.example.ui.theme.AmberGold
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.auth
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private var latestIntentState = mutableStateOf<Intent?>(null)

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        latestIntentState.value = intent
    }

    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Initialize Firebase App Check synchronously before any Firebase AI calls or ViewModels
        configureAppCheck(this, intent)
        latestIntentState.value = intent
        enableEdgeToEdge()

        setContent {
            val windowSizeClass = calculateWindowSizeClass(this)
            val isWideLayout = windowSizeClass.widthSizeClass != WindowWidthSizeClass.Compact

            ADMxTVTheme {
                val context = LocalContext.current
                val scope = rememberCoroutineScope()
                val credentialManager = remember(context) { CredentialManager.create(context) }
                val isFirebaseReady = remember(context) { FirebaseApp.getApps(context).isNotEmpty() }
                val currentUser by remember(isFirebaseReady) {
                    if (isFirebaseReady) Firebase.auth.authStateFlow() else flowOf<FirebaseUser?>(null)
                }.collectAsStateWithLifecycle(
                    initialValue = if (isFirebaseReady) Firebase.auth.currentUser else null
                )

                var isSigningIn by remember { mutableStateOf(false) }
                var isAuthDialogOpen by remember { mutableStateOf(false) }
                var authErrorMessage by remember { mutableStateOf<String?>(null) }
                var pendingWebAuthDeliver by remember { mutableStateOf<((String?, String?) -> Unit)?>(null) }

                LaunchedEffect(isFirebaseReady) {
                    if (isFirebaseReady && Firebase.auth.currentUser == null) {
                        attemptAutoSignIn(
                            context = context,
                            credentialManager = credentialManager,
                            onAuthSuccess = {},
                            onUnauthenticated = {},
                            scope = scope
                        )
                    }
                }

                // Handle Telegram OIDC PKCE callback deep link (admxtv://auth/telegram)
                val rootIntent by latestIntentState
                LaunchedEffect(rootIntent) {
                    val uri = rootIntent?.data ?: return@LaunchedEffect
                    if (TelegramOidcAuth.isTelegramCallbackUri(uri)) {
                        rootIntent?.data = null
                        isSigningIn = true
                        authErrorMessage = null
                        TelegramOidcAuth.handleCallback(
                            context = context,
                            uri = uri,
                            scope = scope,
                            onSuccess = {
                                isSigningIn = false
                                isAuthDialogOpen = false
                                pendingWebAuthDeliver?.invoke(null, null)
                                pendingWebAuthDeliver = null
                            },
                            onError = { msg ->
                                isSigningIn = false
                                authErrorMessage = msg
                                pendingWebAuthDeliver?.invoke(null, msg)
                                pendingWebAuthDeliver = null
                            }
                        )
                    }
                }

                val signedInUser = currentUser
                val userKey = signedInUser?.uid ?: "guest"

                val triggerSignIn = {
                    if (!isSigningIn) {
                        authErrorMessage = null
                        isAuthDialogOpen = true
                    }
                }

                if (isAuthDialogOpen) {
                    UnifiedAuthDialog(
                        credentialManager = credentialManager,
                        onDismiss = {
                            isAuthDialogOpen = false
                            pendingWebAuthDeliver?.invoke(null, null)
                            pendingWebAuthDeliver = null
                        },
                        onAuthSuccess = {
                            isAuthDialogOpen = false
                            authErrorMessage = null
                            pendingWebAuthDeliver?.invoke(null, null)
                            pendingWebAuthDeliver = null
                        },
                        onGoogleIdTokenReceived = { idToken ->
                            pendingWebAuthDeliver?.invoke(idToken, null)
                            pendingWebAuthDeliver = null
                        }
                    )
                }

                key(userKey) {
                    val viewModel: ADMxTVViewModel = viewModel(
                        key = userKey,
                        factory = viewModelFactory {
                            initializer {
                                val app = checkNotNull(this[APPLICATION_KEY])
                                val hasFirebase = FirebaseApp.getApps(app).isNotEmpty()
                                val db = resolveFirestoreInstance(app)
                                val auth = if (hasFirebase) Firebase.auth else null
                                ADMxTVViewModel(
                                    currentUserId = signedInUser?.uid,
                                    m3uRepo = M3uRepository(),
                                    prefsRepo = PreferencesRepository(app),
                                    favoritesSyncRepo = FavoritesSyncRepository(db, auth),
                                    aiRepo = ADMxTVAiRepository(),
                                    playerManager = ADMxTVPlayerManager(app),
                                    channelStatsRepo = ChannelStatsRepository(db),
                                    previewPlayer = ChannelPreviewPlayer(app),
                                    streamStatusAssetLoader = {
                                        runCatching {
                                            app.assets.open("web/data/stream-status.json")
                                                .bufferedReader()
                                                .use { it.readText() }
                                        }.getOrNull()
                                    },
                                    aiKnowledgeAssetLoader = {
                                        runCatching {
                                            app.assets.open("web/data/ai-knowledge.json")
                                                .bufferedReader()
                                                .use { it.readText() }
                                        }.getOrNull()
                                    },
                                    firestoreDb = db,
                                    appContext = app.applicationContext
                                )
                            }
                        }
                    )
                    val activeIntent by latestIntentState
                    LaunchedEffect(activeIntent, viewModel) {
                        val i = activeIntent ?: return@LaunchedEffect
                        val streamUrl = i.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_STREAM_URL)
                        val chId = i.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_ID)
                        val chName = i.getStringExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_NAME)
                        if (!streamUrl.isNullOrBlank() || !chId.isNullOrBlank() || !chName.isNullOrBlank()) {
                            viewModel.handleExternalTuneIntent(streamUrl, chId, chName)
                            i.removeExtra(EpgReminderScheduler.EXTRA_TUNE_STREAM_URL)
                            i.removeExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_ID)
                            i.removeExtra(EpgReminderScheduler.EXTRA_TUNE_CHANNEL_NAME)
                        }
                    }
                    val accountLabel = signedInUser?.email?.takeIf { it.isNotBlank() }
                        ?: signedInUser?.displayName?.takeIf { it.isNotBlank() }
                        ?: signedInUser?.uid?.takeIf { it.startsWith("tg_") }?.let { "Telegram ($it)" }
                    ADMxTVMainScreen(
                        viewModel = viewModel,
                        isSignedIn = signedInUser != null,
                        isSigningIn = isSigningIn,
                        authErrorMessage = authErrorMessage,
                        userEmail = accountLabel,
                        onSignIn = triggerSignIn,
                        onWebSignInRequested = { deliverResult ->
                            authErrorMessage = null
                            pendingWebAuthDeliver = deliverResult
                            isAuthDialogOpen = true
                        },
                        onSignOut = {
                            authErrorMessage = null
                            signOut(credentialManager, scope)
                        },
                        isWideLayout = isWideLayout,
                        latestIntentUri = rootIntent?.data
                    )
                }
            }
        }
    }
}

@Composable
private fun ADMxTVMainScreen(
    viewModel: ADMxTVViewModel,
    isSignedIn: Boolean,
    isSigningIn: Boolean,
    authErrorMessage: String?,
    userEmail: String?,
    onSignIn: () -> Unit,
    onWebSignInRequested: (onResult: (idToken: String?, error: String?) -> Unit) -> Unit,
    onSignOut: () -> Unit,
    isWideLayout: Boolean,
    latestIntentUri: Uri? = null
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val playerState by viewModel.playerState.collectAsStateWithLifecycle()
    val previewPlayerState by viewModel.previewPlayerState.collectAsStateWithLifecycle()
    val aiSearchState by viewModel.aiSearchState.collectAsStateWithLifecycle()
    val videoAnalysisState by viewModel.videoAnalysisState.collectAsStateWithLifecycle()
    val liveTranslationState by viewModel.liveTranslationState.collectAsStateWithLifecycle()
    val capturedFrame by viewModel.capturedFramePreview.collectAsStateWithLifecycle()

    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }
    var pendingReminderPair by remember { mutableStateOf<Pair<Channel, EpgProgram>?>(null) }
    var pendingNotifyToggleChannel by remember { mutableStateOf<Channel?>(null) }

    val streakRepo = remember(context) { WatchStreakRepository(context) }
    val streakUiState by streakRepo.state.collectAsStateWithLifecycle()
    val referralRepo = remember(context) { ReferralRepository(context) }
    val referralUiState by referralRepo.state.collectAsStateWithLifecycle()
    val livePlatformCfg by LivePlatformConfigRepository.platformConfig.collectAsStateWithLifecycle()
    var isStreakModalOpen by remember { mutableStateOf(false) }
    var isAdminConsoleOpen by remember { mutableStateOf(false) }
    var isGuestPromptOpen by remember { mutableStateOf(false) }
    var isAppForeground by remember { mutableStateOf(true) }

    val activeFirebaseUser = remember(isSignedIn, userEmail) {
        if (FirebaseApp.getApps(context).isNotEmpty()) Firebase.auth.currentUser else null
    }

    LaunchedEffect(Unit) {
        LivePlatformConfigRepository.start(context)
        LivePlatformConfigRepository.refreshFromWorker()
    }

    LaunchedEffect(latestIntentUri) {
        val refCode = referralRepo.capturePendingCodeFromUri(latestIntentUri)
        if (refCode.isNotEmpty()) {
            referralRepo.resolvePendingPublic()
            isStreakModalOpen = true
        }
    }

    LaunchedEffect(activeFirebaseUser?.uid) {
        streakRepo.bindUser(activeFirebaseUser)
        referralRepo.bindUser(activeFirebaseUser)
    }

    DisposableEffect(streakRepo) {
        onDispose { streakRepo.detachListeners() }
    }

    LaunchedEffect(isAppForeground, activeFirebaseUser?.uid) {
        var tickCount = 0
        while (isAppForeground) {
            delay(1000L)
            tickCount += 1
            val shouldPromptGuest = streakRepo.incrementLocalForegroundSecond()
            if (shouldPromptGuest) {
                isGuestPromptOpen = true
            }
            if (activeFirebaseUser != null && tickCount % 30 == 0) {
                streakRepo.sendHeartbeatIfActive(activeFirebaseUser)
            }
        }
    }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        val pair = pendingReminderPair
        pendingReminderPair = null
        if (pair != null) {
            viewModel.toggleProgramReminder(pair.first, pair.second, notificationPermissionGranted = granted)
        }
        val notifyCh = pendingNotifyToggleChannel
        pendingNotifyToggleChannel = null
        if (notifyCh != null) {
            viewModel.toggleChannelNotification(notifyCh, notificationPermissionGranted = granted)
        }
    }

    val requestToggleReminder: (Channel, EpgProgram) -> Unit = { ch, prog ->
        val id = viewModel.reminderIdFor(ch, prog)
        val alreadyExists = uiState.reminders.any { it.id == id }
        if (alreadyExists || EpgReminderScheduler.hasNotificationPermission(context)) {
            viewModel.toggleProgramReminder(
                channel = ch,
                program = prog,
                notificationPermissionGranted = EpgReminderScheduler.hasNotificationPermission(context)
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pendingReminderPair = ch to prog
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            viewModel.toggleProgramReminder(ch, prog, notificationPermissionGranted = true)
        }
    }

    val requestToggleChannelNotification: (Channel?) -> Unit = { ch ->
        if (ch != null) {
            val alreadySubscribed = viewModel.isChannelNotifyEnabled(ch, uiState)
            if (alreadySubscribed || EpgReminderScheduler.hasNotificationPermission(context)) {
                viewModel.toggleChannelNotification(
                    channel = ch,
                    notificationPermissionGranted = EpgReminderScheduler.hasNotificationPermission(context)
                )
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pendingNotifyToggleChannel = ch
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                viewModel.toggleChannelNotification(ch, notificationPermissionGranted = true)
            }
        }
    }

    val isCurrentChannelNotifyEnabled = remember(uiState.currentChannel, uiState.subscribedNotifyChannels) {
        viewModel.isChannelNotifyEnabled(uiState.currentChannel, uiState)
    }

    val isPreShowAlertActive = remember(
        uiState.activeInAppReminder,
        uiState.reminders,
        uiState.subscribedNotifyChannels,
        uiState.epgClockMs
    ) {
        viewModel.hasActivePreShowAlert(uiState, uiState.epgClockMs)
    }

    DisposableEffect(lifecycleOwner, viewModel) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_START -> {
                    isAppForeground = true
                    viewModel.onAppStart()
                }
                Lifecycle.Event.ON_STOP -> {
                    isAppForeground = false
                    viewModel.onAppStop()
                }
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    val openUpdateDownload: (com.example.data.AppUpdateInfo) -> Unit = { update ->
        val launched = runCatching {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(update.downloadUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }.isSuccess
        if (!launched) {
            runCatching {
                context.startActivity(
                    Intent(Intent.ACTION_VIEW, Uri.parse(update.releasePageUrl)).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                )
            }
        }
    }

    LaunchedEffect(uiState.toastMessage) {
        val msg = uiState.toastMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.consumeToast()
        }
    }

    LaunchedEffect(authErrorMessage) {
        if (!authErrorMessage.isNullOrBlank()) {
            snackbarHostState.showSnackbar(authErrorMessage)
        }
    }

    val filteredChannels = remember(
        uiState.liveChannels,
        uiState.mainChannels,
        uiState.movieChannels,
        uiState.customPlaylistChannels,
        uiState.selectedCategory,
        uiState.activeCustomPlaylistId,
        uiState.searchQuery,
        uiState.sortMode,
        uiState.favorites
    ) {
        viewModel.filteredChannelsFor(uiState)
    }

    val recentChannels = remember(
        uiState.recentNames,
        uiState.liveChannels,
        uiState.mainChannels,
        uiState.movieChannels
    ) {
        viewModel.recentChannels(uiState)
    }

    val upNextChannels = remember(
        uiState.currentChannel,
        filteredChannels
    ) {
        viewModel.upNextChannels(uiState)
    }

    val categoryCounts = remember(
        uiState.liveChannels,
        uiState.mainChannels,
        uiState.movieChannels,
        uiState.favorites,
        uiState.cloudFavorites,
        uiState.recentNames,
        uiState.customPlaylistChannels
    ) {
        viewModel.categoryCounts(uiState)
    }

    var isFsSuggestionsOpen by remember(uiState.isFullscreen) { mutableStateOf(false) }
    var isLiveChatOpen by remember { mutableStateOf(false) }

    val fsSuggestedPool = remember(
        filteredChannels,
        uiState.liveChannels,
        uiState.mainChannels,
        uiState.movieChannels
    ) {
        (filteredChannels + uiState.liveChannels + uiState.mainChannels + uiState.movieChannels)
            .distinctBy { "${it.name}|${it.streamUrl}" }
    }

    BackHandler(enabled = isLiveChatOpen && !uiState.isFullscreen) {
        isLiveChatOpen = false
    }
    BackHandler(enabled = uiState.isFullscreen) {
        if (isLiveChatOpen) {
            isLiveChatOpen = false
        } else if (isFsSuggestionsOpen) {
            isFsSuggestionsOpen = false
        } else {
            viewModel.setFullscreen(false)
        }
    }
    BackHandler(
        enabled = uiState.experienceMode == AppExperienceMode.NATIVE_PLAYER &&
            uiState.isPreviewPinned &&
            uiState.previewChannel != null
    ) {
        viewModel.clearSidebarPreview()
    }
    BackHandler(enabled = uiState.experienceMode == AppExperienceMode.WEB_SUITE && !uiState.isFullscreen) {
        viewModel.setExperienceMode(AppExperienceMode.NATIVE_PLAYER)
    }

    Scaffold(
        containerColor = ObsidianBg,
        contentWindowInsets = WindowInsets.safeDrawing,
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            if (!uiState.isFullscreen) {
                Column {
                    ADMxTVTopBar(
                        experienceMode = uiState.experienceMode,
                        sleepRemainingSec = uiState.sleepRemainingSec,
                        streakCount = streakUiState.streak?.currentStreak ?: 0,
                        isAdFreeActive = streakUiState.entitlement.active && streakUiState.entitlement.expiresAtMs > System.currentTimeMillis(),
                        onModeChange = viewModel::setExperienceMode,
                        onOpenStreak = { isStreakModalOpen = true },
                        onOpenTimer = { viewModel.setSleepTimerOpen(true) },
                        onOpenAddSettings = { viewModel.setAddSettingsOpen(true) }
                    )
                    val pendingUpdate = uiState.availableUpdate
                    if (pendingUpdate != null && !uiState.isUpdateBannerDismissed) {
                        AppUpdateBanner(
                            update = pendingUpdate,
                            onUpdateNow = { openUpdateDownload(pendingUpdate) },
                            onDismiss = viewModel::dismissUpdateBanner
                        )
                    }
                    val activeReminder = uiState.activeInAppReminder
                    if (activeReminder != null) {
                        InAppShowReminderBanner(
                            reminder = activeReminder,
                            onWatchNow = { viewModel.tuneToReminderChannel(activeReminder) },
                            onDismiss = viewModel::dismissInAppReminder
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(ObsidianBg)
        ) {
            if (uiState.experienceMode == AppExperienceMode.WEB_SUITE) {
                WebSuiteView(
                    userGeminiApiKey = uiState.settings.userGeminiApiKey,
                    onSaveUserGeminiKey = { key ->
                        viewModel.saveUserGeminiKey(key, runPendingSearch = false)
                    },
                    onAiSearchRequested = { query ->
                        viewModel.setExperienceMode(AppExperienceMode.NATIVE_PLAYER)
                        viewModel.runAiChannelSearch(query)
                    },
                    onAnalyzeChannelRequested = { name, group ->
                        viewModel.analyzeCurrentVideo(
                            overrideChannelName = name,
                            overrideChannelGroup = group
                        )
                    },
                    onOpenLiveTranslationRequested = {
                        viewModel.openLiveTranslation()
                    },
                    onGoogleSignInRequested = onWebSignInRequested,
                    onSwitchToCinema = {
                        viewModel.setExperienceMode(AppExperienceMode.NATIVE_PLAYER)
                    },
                    modifier = Modifier.fillMaxSize()
                )
            } else if (isWideLayout) {
                Row(modifier = Modifier.fillMaxSize()) {
                    Column(
                        modifier = Modifier
                            .weight(1.35f)
                            .fillMaxHeight()
                            .background(ObsidianBg)
                    ) {
                        NativePlayerStage(
                            playerManager = viewModel.playerManager,
                            playerState = playerState,
                            currentChannel = uiState.currentChannel,
                            settings = uiState.settings,
                            aspectFitMode = uiState.aspectFitMode,
                            sleepRemainingSec = uiState.sleepRemainingSec,
                            autoSkipCountdown = uiState.autoSkipCountdown,
                            isPinLocked = uiState.isPinLocked,
                            pinError = uiState.pinError,
                            isFullscreen = false,
                            onUnlockPin = viewModel::verifyPin,
                            onPrevChannel = viewModel::previousChannel,
                            onNextChannel = viewModel::nextChannel,
                            onRetry = viewModel::retryCurrentStream,
                            onCycleAspectFit = viewModel::cycleAspectFitMode,
                            onOpenSleepTimer = { viewModel.setSleepTimerOpen(true) },
                            isChannelNotifyEnabled = isCurrentChannelNotifyEnabled,
                            onToggleChannelNotify = { requestToggleChannelNotification(uiState.currentChannel) },
                            onOpenLiveTranslation = { viewModel.openLiveTranslation() },
                            onToggleFullscreen = { viewModel.setFullscreen(true) },
                            isLiveChatOpen = isLiveChatOpen,
                            onLiveChatOpenChange = { isLiveChatOpen = it },
                            liveChatUserId = activeFirebaseUser?.uid,
                            liveChatUserName = activeFirebaseUser?.displayName ?: userEmail,
                            liveChatUserPhotoUrl = activeFirebaseUser?.photoUrl?.toString(),
                            onLiveChatSignIn = onSignIn
                        )
                        NowPlayingBroadcastBar(
                            currentChannel = uiState.currentChannel,
                            channelCount = filteredChannels.size,
                            statsState = uiState.channelStatsState,
                            isPopoverOpen = uiState.isViewerStatsPopoverOpen,
                            onTogglePopover = viewModel::toggleViewerStatsPopover,
                            onDismissPopover = viewModel::dismissViewerStatsPopover
                        )
                    }

                    Box(
                        modifier = Modifier
                            .width(1.dp)
                            .fillMaxHeight()
                            .background(CardBorder)
                    )

                    ChannelBrowserPanel(
                        channels = filteredChannels,
                        currentChannel = uiState.currentChannel,
                        previewChannel = uiState.previewChannel,
                        isPreviewPinned = uiState.isPreviewPinned,
                        selectedCategory = uiState.selectedCategory,
                        activeCustomPlaylistId = uiState.activeCustomPlaylistId,
                        customPlaylists = uiState.customPlaylists,
                        recentChannels = recentChannels,
                        upNextChannels = upNextChannels,
                        categoryCounts = categoryCounts,
                        favorites = uiState.favorites,
                        favoritesSyncStatus = uiState.favoritesSyncStatus,
                        playbackPositions = uiState.playbackPositions,
                        searchQuery = uiState.searchQuery,
                        searchHistory = uiState.searchHistory,
                        streamHealthMap = uiState.streamHealthMap,
                        isPollingStreams = uiState.isPollingStreams,
                        lastStreamPollAtMs = uiState.lastStreamPollAtMs,
                        autoPlayEnabled = uiState.settings.autoPlay,
                        sortMode = uiState.sortMode,
                        isLoadingCatalog = uiState.isLoadingCatalog,
                        isLoadingMovies = uiState.isLoadingMovies,
                        aiSearchState = aiSearchState,
                        onSearchQueryChange = viewModel::updateSearchQuery,
                        onCommitSearchHistory = { viewModel.commitSearchHistory() },
                        onApplySearchHistory = viewModel::applySearchHistoryTerm,
                        onRemoveSearchHistory = viewModel::removeSearchHistoryTerm,
                        onClearSearchHistory = viewModel::clearSearchHistoryTerms,
                        onRunAiSearch = { viewModel.runAiChannelSearch() },
                        onDismissAiSearch = viewModel::clearAiSearch,
                        onSelectCategory = viewModel::selectCategory,
                        onSelectCustomPlaylist = viewModel::selectCustomPlaylist,
                        onDeleteCustomPlaylist = viewModel::deleteCustomPlaylist,
                        onSelectChannel = { viewModel.selectChannel(it) },
                        onToggleAutoPlay = { enabled ->
                            viewModel.updateSetting { it.copy(autoPlay = enabled) }
                        },
                        onPollVisibleChannels = { list ->
                            viewModel.updateVisiblePollingTargets(list, pollIfUnseeded = true)
                        },
                        onForcePollVisibleChannels = { list ->
                            viewModel.pollVisibleChannelsNow(list, force = true)
                        },
                        onHoverPreview = viewModel::onHoverChannelPreview,
                        onHoverClear = viewModel::onClearHoverChannelPreview,
                        onFocusPreview = viewModel::onFocusChannelPreview,
                        onPinPreview = viewModel::onPinChannelPreview,
                        onClearPreview = viewModel::clearSidebarPreview,
                        previewPlacement = uiState.settings.previewPlacement,
                        previewPlayer = viewModel.previewPlayer,
                        previewPlayerState = previewPlayerState,
                        onTogglePreviewMute = viewModel::togglePreviewMute,
                        onPreviewPanelHoverChanged = viewModel::onPreviewPanelHoverChanged,
                        onToggleFavorite = viewModel::toggleFavorite,
                        isSigningIn = isSigningIn,
                        onSignInClick = onSignIn,
                        onCycleSort = viewModel::cycleSortMode,
                        onRefresh = { viewModel.loadAllPlaylists(forceRefresh = true) },
                        epgProgramsByChannel = uiState.epgProgramsByChannel,
                        epgClockMs = uiState.epgClockMs,
                        activeReminderCount = uiState.reminders.size,
                        isPreShowAlertActive = isPreShowAlertActive,
                        isLoadingEpg = uiState.isLoadingEpg,
                        onOpenEpgTimeline = { viewModel.setEpgTimelineOpen(true) },
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                    )
                }
            } else {
                Column(modifier = Modifier.fillMaxSize()) {
                    NativePlayerStage(
                        playerManager = viewModel.playerManager,
                        playerState = playerState,
                        currentChannel = uiState.currentChannel,
                        settings = uiState.settings,
                        aspectFitMode = uiState.aspectFitMode,
                        sleepRemainingSec = uiState.sleepRemainingSec,
                        autoSkipCountdown = uiState.autoSkipCountdown,
                        isPinLocked = uiState.isPinLocked,
                        pinError = uiState.pinError,
                        isFullscreen = false,
                        onUnlockPin = viewModel::verifyPin,
                        onPrevChannel = viewModel::previousChannel,
                        onNextChannel = viewModel::nextChannel,
                        onRetry = viewModel::retryCurrentStream,
                        onCycleAspectFit = viewModel::cycleAspectFitMode,
                        onOpenSleepTimer = { viewModel.setSleepTimerOpen(true) },
                        isChannelNotifyEnabled = isCurrentChannelNotifyEnabled,
                        onToggleChannelNotify = { requestToggleChannelNotification(uiState.currentChannel) },
                        onOpenLiveTranslation = { viewModel.openLiveTranslation() },
                        onToggleFullscreen = { viewModel.setFullscreen(true) },
                        isLiveChatOpen = isLiveChatOpen,
                        onLiveChatOpenChange = { isLiveChatOpen = it },
                        liveChatUserId = activeFirebaseUser?.uid,
                        liveChatUserName = activeFirebaseUser?.displayName ?: userEmail,
                        liveChatUserPhotoUrl = activeFirebaseUser?.photoUrl?.toString(),
                        onLiveChatSignIn = onSignIn
                    )
                    NowPlayingBroadcastBar(
                        currentChannel = uiState.currentChannel,
                        channelCount = filteredChannels.size,
                        statsState = uiState.channelStatsState,
                        isPopoverOpen = uiState.isViewerStatsPopoverOpen,
                        onTogglePopover = viewModel::toggleViewerStatsPopover,
                        onDismissPopover = viewModel::dismissViewerStatsPopover
                    )
                    ChannelBrowserPanel(
                        channels = filteredChannels,
                        currentChannel = uiState.currentChannel,
                        previewChannel = uiState.previewChannel,
                        isPreviewPinned = uiState.isPreviewPinned,
                        selectedCategory = uiState.selectedCategory,
                        activeCustomPlaylistId = uiState.activeCustomPlaylistId,
                        customPlaylists = uiState.customPlaylists,
                        recentChannels = recentChannels,
                        upNextChannels = upNextChannels,
                        categoryCounts = categoryCounts,
                        favorites = uiState.favorites,
                        favoritesSyncStatus = uiState.favoritesSyncStatus,
                        playbackPositions = uiState.playbackPositions,
                        searchQuery = uiState.searchQuery,
                        searchHistory = uiState.searchHistory,
                        streamHealthMap = uiState.streamHealthMap,
                        isPollingStreams = uiState.isPollingStreams,
                        lastStreamPollAtMs = uiState.lastStreamPollAtMs,
                        autoPlayEnabled = uiState.settings.autoPlay,
                        sortMode = uiState.sortMode,
                        isLoadingCatalog = uiState.isLoadingCatalog,
                        isLoadingMovies = uiState.isLoadingMovies,
                        aiSearchState = aiSearchState,
                        onSearchQueryChange = viewModel::updateSearchQuery,
                        onCommitSearchHistory = { viewModel.commitSearchHistory() },
                        onApplySearchHistory = viewModel::applySearchHistoryTerm,
                        onRemoveSearchHistory = viewModel::removeSearchHistoryTerm,
                        onClearSearchHistory = viewModel::clearSearchHistoryTerms,
                        onRunAiSearch = { viewModel.runAiChannelSearch() },
                        onDismissAiSearch = viewModel::clearAiSearch,
                        onSelectCategory = viewModel::selectCategory,
                        onSelectCustomPlaylist = viewModel::selectCustomPlaylist,
                        onDeleteCustomPlaylist = viewModel::deleteCustomPlaylist,
                        onSelectChannel = { viewModel.selectChannel(it) },
                        onToggleAutoPlay = { enabled ->
                            viewModel.updateSetting { it.copy(autoPlay = enabled) }
                        },
                        onPollVisibleChannels = { list ->
                            viewModel.updateVisiblePollingTargets(list, pollIfUnseeded = true)
                        },
                        onForcePollVisibleChannels = { list ->
                            viewModel.pollVisibleChannelsNow(list, force = true)
                        },
                        onHoverPreview = viewModel::onHoverChannelPreview,
                        onHoverClear = viewModel::onClearHoverChannelPreview,
                        onFocusPreview = viewModel::onFocusChannelPreview,
                        onPinPreview = viewModel::onPinChannelPreview,
                        onClearPreview = viewModel::clearSidebarPreview,
                        previewPlacement = uiState.settings.previewPlacement,
                        previewPlayer = viewModel.previewPlayer,
                        previewPlayerState = previewPlayerState,
                        onTogglePreviewMute = viewModel::togglePreviewMute,
                        onPreviewPanelHoverChanged = viewModel::onPreviewPanelHoverChanged,
                        onToggleFavorite = viewModel::toggleFavorite,
                        isSigningIn = isSigningIn,
                        onSignInClick = onSignIn,
                        onCycleSort = viewModel::cycleSortMode,
                        onRefresh = { viewModel.loadAllPlaylists(forceRefresh = true) },
                        epgProgramsByChannel = uiState.epgProgramsByChannel,
                        epgClockMs = uiState.epgClockMs,
                        activeReminderCount = uiState.reminders.size,
                        isPreShowAlertActive = isPreShowAlertActive,
                        isLoadingEpg = uiState.isLoadingEpg,
                        onOpenEpgTimeline = { viewModel.setEpgTimelineOpen(true) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }

    if (uiState.isFullscreen) {
        Dialog(
            onDismissRequest = {
                if (isLiveChatOpen) {
                    isLiveChatOpen = false
                } else if (isFsSuggestionsOpen) {
                    isFsSuggestionsOpen = false
                } else {
                    viewModel.setFullscreen(false)
                }
            },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false
            )
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black)
            ) {
                NativePlayerStage(
                    playerManager = viewModel.playerManager,
                    playerState = playerState,
                    currentChannel = uiState.currentChannel,
                    settings = uiState.settings,
                    aspectFitMode = uiState.aspectFitMode,
                    sleepRemainingSec = uiState.sleepRemainingSec,
                    autoSkipCountdown = uiState.autoSkipCountdown,
                    isPinLocked = uiState.isPinLocked,
                    pinError = uiState.pinError,
                    isFullscreen = true,
                    onUnlockPin = viewModel::verifyPin,
                    onPrevChannel = viewModel::previousChannel,
                    onNextChannel = viewModel::nextChannel,
                    onRetry = viewModel::retryCurrentStream,
                    onCycleAspectFit = viewModel::cycleAspectFitMode,
                    onOpenSleepTimer = { viewModel.setSleepTimerOpen(true) },
                    isChannelNotifyEnabled = isCurrentChannelNotifyEnabled,
                    onToggleChannelNotify = { requestToggleChannelNotification(uiState.currentChannel) },
                    onOpenLiveTranslation = { viewModel.openLiveTranslation() },
                    onToggleFullscreen = { viewModel.setFullscreen(false) },
                    suggestedChannels = fsSuggestedPool,
                    favoriteNames = uiState.favorites.toSet(),
                    isSuggestionsOpen = isFsSuggestionsOpen,
                    onSuggestionsOpenChange = { open ->
                        if (!open) viewModel.clearSidebarPreview()
                        isFsSuggestionsOpen = open
                    },
                    onSelectChannel = { viewModel.selectChannel(it) },
                    previewChannel = uiState.previewChannel,
                    isPreviewPinned = uiState.isPreviewPinned,
                    previewPlayer = viewModel.previewPlayer,
                    previewPlayerState = previewPlayerState,
                    onHoverPreview = viewModel::onHoverChannelPreview,
                    onHoverClear = viewModel::onClearHoverChannelPreview,
                    onPinPreview = viewModel::onPinChannelPreview,
                    onClearPreview = viewModel::clearSidebarPreview,
                    onTogglePreviewMute = viewModel::togglePreviewMute,
                    isLiveChatOpen = isLiveChatOpen,
                    onLiveChatOpenChange = { isLiveChatOpen = it },
                    liveChatUserId = activeFirebaseUser?.uid,
                    liveChatUserName = activeFirebaseUser?.displayName ?: userEmail,
                    liveChatUserPhotoUrl = activeFirebaseUser?.photoUrl?.toString(),
                    onLiveChatSignIn = onSignIn
                )
            }
        }
    }

    if (uiState.isVideoAnalyzerOpen) {
        VideoAnalyzerSheet(
            currentChannel = uiState.currentChannel,
            capturedFrame = capturedFrame,
            analysisState = videoAnalysisState,
            onAskQuestion = { q -> viewModel.analyzeCurrentVideo(userQuestion = q) },
            onDismiss = viewModel::dismissVideoAnalyzer
        )
    }

    if (uiState.isLiveTranslationOpen) {
        LiveTranslationSheet(
            state = liveTranslationState,
            currentChannel = uiState.currentChannel,
            onConfigChange = viewModel::updateLiveTranslationConfig,
            onStart = viewModel::startLiveTranslation,
            onStop = viewModel::stopLiveTranslation,
            onClear = viewModel::clearLiveTranslationTranscripts,
            onDismiss = viewModel::dismissLiveTranslation
        )
    }

    if (uiState.isAddSettingsOpen) {
        AddAndSettingsDialog(
            settings = uiState.settings,
            isSignedIn = isSignedIn,
            isSigningIn = isSigningIn,
            authErrorMessage = authErrorMessage,
            userEmail = userEmail,
            isCheckingUpdate = uiState.isCheckingUpdate,
            availableUpdate = uiState.availableUpdate,
            globalKnowledgeCount = uiState.globalKnowledgeCount,
            onCheckUpdates = { viewModel.checkForAppUpdate(manual = true) },
            onUpdateNow = openUpdateDownload,
            onSaveUserGeminiKey = { key -> viewModel.saveUserGeminiKey(key, runPendingSearch = false) },
            onClearUserGeminiKey = viewModel::clearUserGeminiKey,
            onAddPlaylist = viewModel::addCustomPlaylist,
            onPlayUrl = viewModel::playSingleStreamUrl,
            onUpdateSettings = viewModel::updateSetting,
            onSetPin = viewModel::setParentalPin,
            onDisablePin = viewModel::disableParentalLock,
            onClearHistory = viewModel::clearHistory,
            onSignIn = onSignIn,
            onSignOut = onSignOut,
            onDismiss = { viewModel.setAddSettingsOpen(false) }
        )
    }

    if (uiState.isByokPromptOpen) {
        ByokGeminiKeyDialog(
            pendingQuery = uiState.pendingAiQuery,
            onSaveAndSearch = { key ->
                viewModel.saveUserGeminiKey(key, runPendingSearch = true)
            },
            onSkipWithFreeSmartSearch = { dontAskAgain ->
                viewModel.skipByokPrompt(dontAskAgain)
            },
            onDismiss = viewModel::dismissByokPrompt
        )
    }

    if (uiState.isSleepTimerOpen) {
        SleepTimerDialog(
            remainingSec = uiState.sleepRemainingSec,
            onSelectMinutes = viewModel::startSleepTimer,
            onDismiss = { viewModel.setSleepTimerOpen(false) }
        )
    }

    if (uiState.isEpgTimelineOpen) {
        val timelinePool = remember(
            uiState.liveChannels,
            uiState.mainChannels,
            uiState.customPlaylistChannels,
            uiState.activeCustomPlaylistId
        ) {
            if (uiState.activeCustomPlaylistId != null) {
                uiState.customPlaylistChannels[uiState.activeCustomPlaylistId].orEmpty()
            } else {
                (uiState.liveChannels + uiState.mainChannels).distinctBy { it.streamUrl }
            }
        }
        EpgTimelineModal(
            channels = timelinePool,
            favorites = uiState.favorites,
            streamHealthMap = uiState.streamHealthMap,
            epgProgramsByChannel = uiState.epgProgramsByChannel,
            epgSources = uiState.epgSources,
            reminders = uiState.reminders,
            epgClockMs = uiState.epgClockMs,
            isLoadingEpg = uiState.isLoadingEpg,
            reminderIdResolver = viewModel::reminderIdFor,
            onRefreshEpg = { viewModel.refreshEpgNow(silent = false) },
            onAddCustomXmltv = viewModel::addCustomXmltvSource,
            onRemoveCustomXmltv = viewModel::removeCustomXmltvSource,
            onToggleReminder = requestToggleReminder,
            onRemoveReminder = viewModel::removeReminderById,
            onWatchChannel = { ch ->
                viewModel.setEpgTimelineOpen(false)
                viewModel.selectChannel(ch, fromUser = true)
            },
            onTuneToReminder = viewModel::tuneToReminderChannel,
            onDismiss = { viewModel.setEpgTimelineOpen(false) }
        )
    }

    if (isGuestPromptOpen && !isSignedIn) {
        GuestStreakPromptDialog(
            onSignInClick = {
                isGuestPromptOpen = false
                onSignIn()
            },
            onDismiss = { isGuestPromptOpen = false }
        )
    }

    if (isStreakModalOpen) {
        WatchStreakModal(
            state = streakUiState,
            referralState = referralUiState,
            initialTab = "refer",
            todayUtcKey = streakRepo.todayUtcKey(),
            onSignInClick = {
                isStreakModalOpen = false
                onSignIn()
            },
            onVerifyCheckIn = {
                scope.launch {
                    val res = streakRepo.verifyCheckIn(activeFirebaseUser)
                    referralRepo.refreshAll(activeFirebaseUser)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Check-in failed" })
                }
            },
            onClaimReward = { rewardId ->
                scope.launch {
                    val res = streakRepo.claimPendingReward(activeFirebaseUser, rewardId)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Claim failed" })
                }
            },
            onChangeClaimMode = { mode ->
                scope.launch { streakRepo.setPreferredClaimMode(activeFirebaseUser, mode) }
            },
            onMarkNotificationRead = { notifId ->
                scope.launch { streakRepo.markNotificationRead(activeFirebaseUser, notifId) }
            },
            onClaimDailyReward = {
                scope.launch {
                    val res = referralRepo.claimDailyReward(activeFirebaseUser)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Daily claim failed" })
                }
            },
            onApplyReferralCode = { code ->
                scope.launch {
                    val res = referralRepo.applyReferralCode(activeFirebaseUser, code)
                    if (res.isSuccess) streakRepo.bindUser(activeFirebaseUser)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Could not apply code" })
                }
            },
            onClaimReferralMilestone = { tier ->
                scope.launch {
                    val res = referralRepo.claimMilestoneTier(activeFirebaseUser, tier)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Milestone claim failed" })
                }
            },
            onSelectLeaderboardPeriod = { period ->
                scope.launch { referralRepo.loadLeaderboard(activeFirebaseUser, period) }
            },
            onToggleLeaderboardOptOut = { optOut ->
                scope.launch {
                    val res = referralRepo.setLeaderboardOptOut(activeFirebaseUser, optOut)
                    if (res.isSuccess) {
                        snackbarHostState.showSnackbar(if (optOut) "Hidden from public leaderboard" else "Visible on public leaderboard")
                    }
                }
            },
            onRedeemStoreItem = { itemId ->
                scope.launch {
                    val res = referralRepo.redeemItem(activeFirebaseUser, itemId)
                    if (res.isSuccess) streakRepo.bindUser(activeFirebaseUser)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Redemption failed" })
                }
            },
            onToastMessage = { msg ->
                scope.launch { snackbarHostState.showSnackbar(msg) }
            },
            onOpenAdminConsole = {
                isStreakModalOpen = false
                scope.launch { streakRepo.refreshAdminData(activeFirebaseUser) }
                isAdminConsoleOpen = true
            },
            onDismiss = { isStreakModalOpen = false }
        )
    }

    if (isAdminConsoleOpen && streakUiState.isAdmin) {
        AdminConsoleDialog(
            state = streakUiState,
            todayUtcKey = streakRepo.todayUtcKey(),
            onRefresh = {
                scope.launch { streakRepo.refreshAdminData(activeFirebaseUser) }
            },
            onSaveConfig = { cfg ->
                scope.launch {
                    val res = streakRepo.saveAdminConfig(activeFirebaseUser, cfg)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Save failed" })
                }
            },
            onRevokeReward = { targetUid, rewardId, reason ->
                scope.launch {
                    val res = streakRepo.revokeAdminReward(activeFirebaseUser, targetUid, rewardId, reason)
                    snackbarHostState.showSnackbar(res.getOrElse { it.message ?: "Revoke failed" })
                }
            },
            onMarkAdminNotifRead = { notifId ->
                scope.launch {
                    streakRepo.markAdminNotificationRead(notifId)
                    streakRepo.refreshAdminData(activeFirebaseUser)
                }
            },
            onDismiss = { isAdminConsoleOpen = false }
        )
    }

    var maintNowMs by remember { mutableStateOf(System.currentTimeMillis()) }
    LaunchedEffect(
        livePlatformCfg.maintenanceMode,
        livePlatformCfg.maintenanceStartMs,
        livePlatformCfg.maintenanceUntilMs
    ) {
        maintNowMs = System.currentTimeMillis()
        if (livePlatformCfg.maintenanceMode &&
            (livePlatformCfg.maintenanceStartMs > maintNowMs || livePlatformCfg.maintenanceUntilMs > maintNowMs)
        ) {
            while (livePlatformCfg.maintenanceMode) {
                kotlinx.coroutines.delay(1000L)
                maintNowMs = System.currentTimeMillis()
                if (livePlatformCfg.maintenanceUntilMs > 0L && maintNowMs >= livePlatformCfg.maintenanceUntilMs) {
                    break
                }
            }
        }
    }
    val isMaintActive = livePlatformCfg.maintenanceMode &&
        (livePlatformCfg.maintenanceStartMs <= 0L || maintNowMs >= livePlatformCfg.maintenanceStartMs) &&
        (livePlatformCfg.maintenanceUntilMs <= 0L || maintNowMs < livePlatformCfg.maintenanceUntilMs)

    if (isMaintActive && !streakUiState.isAdmin) {
        val maintRemainingMs = (livePlatformCfg.maintenanceUntilMs - maintNowMs).coerceAtLeast(0L)
        val maintCountdownText = if (livePlatformCfg.maintenanceUntilMs > maintNowMs) {
            val totalSec = ((maintRemainingMs + 999L) / 1000L)
            val days = totalSec / 86400L
            val hrs = (totalSec % 86400L) / 3600L
            val mins = (totalSec % 3600L) / 60L
            val secs = totalSec % 60L
            if (days > 0L) {
                "Ends in %dd %02d:%02d:%02d".format(days, hrs, mins, secs)
            } else {
                "Ends in %02d:%02d:%02d".format(hrs, mins, secs)
            }
        } else {
            ""
        }
        Dialog(
            onDismissRequest = {},
            properties = DialogProperties(
                dismissOnBackPress = false,
                dismissOnClickOutside = false,
                usePlatformDefaultWidth = false
            )
        ) {
            Surface(
                color = ElevatedSlate,
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, CardBorder),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.padding(24.dp)
                ) {
                    Text(
                        text = "MAINTENANCE MODE",
                        style = MaterialTheme.typography.labelSmall,
                        color = AmberGold
                    )
                    Text(
                        text = "ADMxTV is temporarily offline",
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White
                    )
                    Text(
                        text = livePlatformCfg.maintenanceMessage.ifBlank {
                            "Scheduled updates are in progress. Please check back shortly."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted
                    )
                    if (maintCountdownText.isNotEmpty()) {
                        Surface(
                            color = ElectricCyan.copy(alpha = 0.12f),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, ElectricCyan.copy(alpha = 0.35f))
                        ) {
                            Text(
                                text = maintCountdownText,
                                style = MaterialTheme.typography.labelMedium,
                                color = ElectricCyan,
                                modifier = Modifier
                                    .padding(horizontal = 14.dp, vertical = 8.dp)
                                    .testTag("maintenance_countdown_text")
                            )
                        }
                    }
                    Button(
                        onClick = { scope.launch { LivePlatformConfigRepository.refreshFromWorker() } },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("maintenance_retry_button")
                    ) {
                        Text("Check Again")
                    }
                }
            }
        }
    }
}

@Composable
private fun ADMxTVTopBar(
    experienceMode: AppExperienceMode,
    sleepRemainingSec: Int,
    streakCount: Int,
    isAdFreeActive: Boolean,
    onModeChange: (AppExperienceMode) -> Unit,
    onOpenStreak: () -> Unit,
    onOpenTimer: () -> Unit,
    onOpenAddSettings: () -> Unit
) {
    Surface(
        color = ElevatedSlate,
        border = BorderStroke(1.dp, CardBorder)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.admxtv_official_logo),
                    contentDescription = "ADMxTV logo",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .height(34.dp)
                        .aspectRatio(1.5f)
                        .clip(RoundedCornerShape(8.dp))
                )
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "ADM",
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = "xTV",
                            style = MaterialTheme.typography.titleMedium,
                            color = ElectricCyan,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                    Text(
                        text = "LIVE • MOVIES • CLOUD SYNC",
                        style = MaterialTheme.typography.labelSmall,
                        color = LiveEmerald,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Surface(
                    color = CardSlate,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, CardBorder)
                ) {
                    Row(modifier = Modifier.padding(3.dp)) {
                        ModePill(
                            label = "Cinema",
                            icon = Icons.Default.Tv,
                            selected = experienceMode == AppExperienceMode.NATIVE_PLAYER,
                            onClick = { onModeChange(AppExperienceMode.NATIVE_PLAYER) },
                            testTag = "mode_cinema_button"
                        )
                        ModePill(
                            label = "Web",
                            icon = Icons.Default.Public,
                            selected = experienceMode == AppExperienceMode.WEB_SUITE,
                            onClick = { onModeChange(AppExperienceMode.WEB_SUITE) },
                            testTag = "mode_web_button"
                        )
                    }
                }

                IconButton(
                    onClick = onOpenStreak,
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("top_streak_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.LocalFireDepartment,
                        contentDescription = if (streakCount > 0) "Watch streak $streakCount days" else "Daily Watch Streak",
                        tint = if (isAdFreeActive) LiveEmerald else if (streakCount > 0) AmberGold else TextMuted
                    )
                }

                IconButton(
                    onClick = onOpenTimer,
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("top_timer_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Bedtime,
                        contentDescription = "Sleep timer",
                        tint = if (sleepRemainingSec > 0) ElectricCyan else TextMuted
                    )
                }

                IconButton(
                    onClick = onOpenAddSettings,
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("top_settings_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.AddCircleOutline,
                        contentDescription = "Playlists and settings",
                        tint = Color.White
                    )
                }
            }
        }
    }
}

@Composable
private fun ModePill(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    testTag: String
) {
    Surface(
        color = if (selected) NeonViolet else Color.Transparent,
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .testTag(testTag)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (selected) Color.White else TextMuted,
                modifier = Modifier.size(15.dp)
            )
            Spacer(modifier = Modifier.width(4.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = if (selected) Color.White else TextMuted
            )
        }
    }
}
