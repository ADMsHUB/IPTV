package com.example.model

enum class AppExperienceMode {
    NATIVE_PLAYER,
    WEB_SUITE
}

enum class SortMode(val label: String) {
    DEFAULT("Default"),
    NAME_ASC("A-Z"),
    NAME_DESC("Z-A")
}

enum class AspectFitMode(val label: String) {
    FIT("Fit"),
    ZOOM("Fill"),
    STRETCH("Stretch")
}

enum class StreamHealthStatus(val label: String) {
    LIVE("Live"),
    OFFLINE("Offline"),
    MAINTENANCE("Maintenance"),
    CHECKING("Checking")
}

enum class ChannelCategory(val key: String, val label: String) {
    LIVE("live", "Live"),
    MOVIES("movies", "Movies"),
    SPORTS("Sports", "Sports"),
    NEWS("News", "News"),
    ENTERTAINMENT("Entertainment", "Entertainment"),
    KIDS("Kids", "Kids"),
    REGIONAL("Bangla", "Regional"),
    FAVORITES("favorites", "Favorites"),
    HISTORY("history", "History")
}

data class Channel(
    val id: String,
    val name: String,
    val logoUrl: String,
    val streamUrl: String,
    val group: String,
    val isLive: Boolean,
    val isMovie: Boolean,
    val tmdbYear: String = "",
    val tmdbRating: String = "",
    val playlistId: String? = null,
    val userAgent: String? = null,
    val referrer: String? = null,
    val tvgId: String = "",
    val tvgName: String = ""
)

data class CustomPlaylist(
    val id: String,
    val name: String,
    val url: String,
    val imageUrl: String = ""
)

data class PlaybackPosition(
    val positionMs: Long,
    val durationMs: Long
)

enum class PreviewPlacement(val key: String, val label: String, val shortLabel: String) {
    TOP_OF_CHANNELS("top", "Top of Channels", "Above List"),
    CENTER_POPUP("popup", "Center Popup", "Center Popup"),
    CARD_LOGO("logo", "In Card Logo", "In Logo");

    companion object {
        fun fromKey(raw: String?): PreviewPlacement =
            entries.firstOrNull { it.key == raw } ?: TOP_OF_CHANNELS
    }
}

data class AppSettings(
    val autoPlay: Boolean = true,
    val autoSkipOnError: Boolean = false,
    val lowDataMode: Boolean = false,
    val showWatermark: Boolean = true,
    val showClock: Boolean = false,
    val parentalLockEnabled: Boolean = false,
    val parentalPin: String = "",
    val previewPlacement: PreviewPlacement = PreviewPlacement.TOP_OF_CHANNELS,
    val userGeminiApiKey: String = "",
    val byokPromptDismissed: Boolean = false
)

data class LearnedAiQueryEntry(
    val normalizedQuery: String,
    val keywords: List<String>,
    val matchedChannels: List<String>,
    val source: String = "local",
    val updatedAt: Long = 0L
)

data class AiChannelMatch(
    val channelName: String,
    val reason: String
)

sealed interface AiSearchUiState {
    data object Idle : AiSearchUiState
    data object Loading : AiSearchUiState
    data class Results(
        val query: String,
        val summary: String,
        val matchedChannels: List<Channel>,
        val sourceBadge: String = "Local Smart"
    ) : AiSearchUiState
    data class Error(val message: String) : AiSearchUiState
}

sealed interface VideoAnalysisUiState {
    data object Idle : VideoAnalysisUiState
    data object Loading : VideoAnalysisUiState
    data class Streaming(val text: String) : VideoAnalysisUiState
    data class Success(val text: String) : VideoAnalysisUiState
    data class Error(val message: String) : VideoAnalysisUiState
}

sealed interface ChannelStatsUiState {
    data object Idle : ChannelStatsUiState
    data object Loading : ChannelStatsUiState
    data class Live(
        val channelKey: String,
        val channelName: String,
        val group: String,
        val mediaType: String,
        val activeViewers: Long,
        val totalViews: Long,
        val peakViewers: Long,
        val androidViewers: Long,
        val webViewers: Long,
        val desktopViewers: Long,
        val isRealtimeConnected: Boolean = true
    ) : ChannelStatsUiState
    data class Unavailable(val reason: String) : ChannelStatsUiState
}

enum class LiveTranslationStatus {
    IDLE,
    CONNECTING,
    LISTENING,
    TRANSLATING,
    ERROR
}

data class LiveTranslationUiState(
    val status: LiveTranslationStatus = LiveTranslationStatus.IDLE,
    val sourceLanguage: String = "Auto",
    val targetLanguage: String = "Bengali",
    val voiceName: String = "Aoede",
    val inputTranscript: String = "",
    val outputTranscript: String = "",
    val statusDetail: String = "Tap Start to begin real-time voice translation.",
    val errorMessage: String? = null,
    val wasInterrupted: Boolean = false
)

