package com.example.model

enum class EpgSourceOrigin(val label: String) {
    PLAYLIST_HEADER("Playlist Header"),
    PUBLIC_EPG("Public EPG"),
    CUSTOM("Custom")
}

data class EpgSource(
    val id: String,
    val label: String,
    val url: String,
    val origin: EpgSourceOrigin,
    val matchedChannelCount: Int = 0,
    val lastSyncedAtMs: Long = 0L,
    val statusText: String = "Pending",
    val isError: Boolean = false
)

data class EpgProgram(
    val id: String,
    val channelKey: String,
    val title: String,
    val subtitle: String = "",
    val description: String = "",
    val category: String = "",
    val startTimeMs: Long,
    val endTimeMs: Long
) {
    fun isAiringAt(nowMs: Long): Boolean = nowMs in startTimeMs until endTimeMs

    fun isUpcomingAt(nowMs: Long): Boolean = startTimeMs > nowMs

    fun progressAt(nowMs: Long): Float {
        val total = (endTimeMs - startTimeMs).coerceAtLeast(1L)
        if (nowMs <= startTimeMs) return 0f
        if (nowMs >= endTimeMs) return 1f
        return ((nowMs - startTimeMs).toFloat() / total.toFloat()).coerceIn(0f, 1f)
    }

    fun durationMinutes(): Int = ((endTimeMs - startTimeMs) / 60_000L).toInt().coerceAtLeast(1)
}

data class ShowReminder(
    val id: String,
    val channelId: String,
    val channelName: String,
    val channelLogo: String,
    val streamUrl: String,
    val programTitle: String,
    val startTimeMs: Long,
    val endTimeMs: Long,
    val notifyAtMs: Long,
    val triggered: Boolean = false,
    val channelKey: String = "",
    val isAutoChannelSub: Boolean = false,
    val isAlertDismissed: Boolean = false
)

enum class EpgTimelineFilter(val label: String) {
    ALL("All"),
    MATCHED("With Guide"),
    SPORTS("Live Sports"),
    FAVORITES("Favorites"),
    REMINDERS("Reminders")
}
