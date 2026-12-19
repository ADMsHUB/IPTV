package com.example.model

data class StreakMilestone(
    val day: Int = 1,
    val bonusMinutes: Int = 15,
    val label: String = "15 Min Ad-Free",
    val enabled: Boolean = true
)

data class StreakConfig(
    val enabled: Boolean = true,
    val minSessionSeconds: Int = 300,
    val timezonePolicy: String = "UTC",
    val freezeEnabled: Boolean = true,
    val weeklyFreezeLimit: Int = 1,
    val defaultClaimMode: String = "manual",
    val maxStackedHours: Int = 0,
    val milestones: List<StreakMilestone> = DEFAULT_MILESTONES
) {
    companion object {
        val DEFAULT_MILESTONES = listOf(
            StreakMilestone(1, 15, "15 Min Ad-Free", true),
            StreakMilestone(3, 60, "1 Hour Ad-Free", true),
            StreakMilestone(7, 360, "6 Hours Ad-Free", true),
            StreakMilestone(14, 720, "12 Hours Ad-Free", true),
            StreakMilestone(30, 1440, "24 Hours Ad-Free", true),
            StreakMilestone(60, 2880, "48 Hours Ad-Free", true),
            StreakMilestone(100, 4320, "72 Hours Ad-Free", true)
        )
    }
}

data class UserStreakState(
    val currentStreak: Int = 0,
    val longestStreak: Int = 0,
    val totalActiveDays: Int = 0,
    val lastCheckInDate: String = "",
    val freezeAvailable: Int = 1,
    val freezeWeekKey: String = "",
    val freezesUsedThisWeek: Int = 0,
    val lastFreezeDate: String = "",
    val preferredClaimMode: String = "manual",
    val timezonePolicy: String = "UTC",
    val status: String = "new"
)

data class StreakHistoryItem(
    val date: String = "",
    val status: String = "verified",
    val activeSeconds: Int = 0,
    val platform: String = "android",
    val streakAfter: Int = 0
)

data class RewardHistoryItem(
    val id: String = "",
    val milestoneDay: Int = 0,
    val bonusMinutes: Int = 0,
    val claimMode: String = "manual",
    val status: String = "pending",
    val streakCycleDate: String = "",
    val revokedReason: String = "",
    val stackedExpiresAtMs: Long = 0L
)

data class AdFreeEntitlementState(
    val active: Boolean = false,
    val expiresAtMs: Long = 0L,
    val totalBonusMinutesGranted: Int = 0,
    val source: String = "watch_streak"
)

data class StreakNotificationItem(
    val id: String = "",
    val type: String = "system",
    val title: String = "",
    val message: String = "",
    val read: Boolean = false
)

data class AdminNotificationItem(
    val id: String = "",
    val severity: String = "info",
    val type: String = "system",
    val title: String = "",
    val message: String = "",
    val targetUid: String = "",
    val read: Boolean = false,
    val telegramSent: Boolean = false
)

data class AdminStreakUserSummary(
    val uid: String = "",
    val currentStreak: Int = 0,
    val longestStreak: Int = 0,
    val totalActiveDays: Int = 0,
    val lastCheckInDate: String = "",
    val freezeAvailable: Int = 0,
    val status: String = "new",
    val preferredClaimMode: String = "manual"
)

data class StreakUiState(
    val config: StreakConfig = StreakConfig(),
    val streak: UserStreakState? = null,
    val history: List<StreakHistoryItem> = emptyList(),
    val rewards: List<RewardHistoryItem> = emptyList(),
    val entitlement: AdFreeEntitlementState = AdFreeEntitlementState(),
    val notifications: List<StreakNotificationItem> = emptyList(),
    val localActiveSeconds: Int = 0,
    val isSignedIn: Boolean = false,
    val isAdmin: Boolean = false,
    val isBusy: Boolean = false,
    val statusMessage: String? = null,
    val adminUsers: List<AdminStreakUserSummary> = emptyList(),
    val adminNotifications: List<AdminNotificationItem> = emptyList()
)
