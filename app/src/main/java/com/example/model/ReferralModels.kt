package com.example.model

data class ReferralWallet(
    val referralCode: String = "",
    val invitedCount: Int = 0,
    val successfulReferrals: Int = 0,
    val earnedPoints: Int = 0,
    val availablePoints: Int = 0,
    val pendingPoints: Int = 0,
    val bonusFreezes: Int = 0,
    val unlockedBadges: List<String> = emptyList(),
    val leaderboardOptOut: Boolean = false,
    val lastDailyClaimDate: String = ""
)

data class ReferralConfigSummary(
    val enabled: Boolean = true,
    val registrationPoints: Int = 50,
    val verificationPoints: Int = 50,
    val firstLoginPoints: Int = 50,
    val watchSession5mPoints: Int = 100,
    val activeDay3Points: Int = 100,
    val activeDay7Points: Int = 200,
    val inviteeWelcomePoints: Int = 50,
    val inviteeWelcomeAdFreeMinutes: Int = 1440,
    val dailyCheckInRewardPoints: Int = 25,
    val leaderboardEnabled: Boolean = true
)

data class ReferralCampaign(
    val campaignId: String = "",
    val title: String = "",
    val titleBn: String = "",
    val multiplier: Double = 1.0,
    val endsAt: String = ""
)

data class ReferralUrls(
    val code: String = "",
    val webUrl: String = "https://axtv.xup.workers.dev/WEB/",
    val portalUrl: String = "https://axtv.xup.workers.dev/",
    val telegramAppUrl: String = "https://t.me/ADMxTVBot",
    val androidDeepLink: String = "admxtv://ref"
)

data class ReferralMilestoneItem(
    val tier: Int,
    val title: String,
    val titleBn: String,
    val bonusPoints: Int,
    val badgeId: String,
    val icon: String,
    val progress: Int = 0,
    val unlocked: Boolean = false,
    val claimed: Boolean = false,
    val claimable: Boolean = false
)

data class ReferredFriendItem(
    val inviteeMasked: String = "U***r",
    val status: String = "registered",
    val source: String = "android",
    val earnedPoints: Int = 0,
    val heldPoints: Int = 0,
    val awardedStages: List<String> = emptyList(),
    val createdAt: String = ""
)

data class LeaderboardEntry(
    val rank: Int? = null,
    val displayName: String = "",
    val tierLabel: String = "Explorer",
    val qualifiedCount: Int = 0,
    val points: Int = 0,
    val isMe: Boolean = false
)

data class StoreCatalogItem(
    val id: String,
    val kind: String,
    val costPoints: Int,
    val bonusMinutes: Int = 0,
    val freezeCount: Int = 0,
    val badgeId: String = "",
    val title: String,
    val titleBn: String,
    val description: String,
    val descriptionBn: String,
    val icon: String
)

data class RewardTransactionItem(
    val txId: String = "",
    val type: String = "earn",
    val pointsDelta: Int = 0,
    val title: String = "",
    val detail: String = "",
    val status: String = "completed",
    val createdAt: String = ""
)

data class ReferralUiState(
    val isLoading: Boolean = false,
    val isBusy: Boolean = false,
    val pendingRefCode: String = "",
    val pendingWelcomePoints: Int = 50,
    val pendingWelcomeAdFreeMinutes: Int = 1440,
    val referredByCode: String = "",
    val tierLabel: String = "Explorer",
    val multiplier: Double = 1.0,
    val activeCampaign: ReferralCampaign? = null,
    val config: ReferralConfigSummary = ReferralConfigSummary(),
    val wallet: ReferralWallet = ReferralWallet(),
    val urls: ReferralUrls = ReferralUrls(),
    val milestones: List<ReferralMilestoneItem> = emptyList(),
    val referredFriends: List<ReferredFriendItem> = emptyList(),
    val leaderboardPeriod: String = "all",
    val leaderboardEntries: List<LeaderboardEntry> = emptyList(),
    val myLeaderboardRank: LeaderboardEntry? = null,
    val claimedDailyToday: Boolean = false,
    val adFreeActive: Boolean = false,
    val catalog: List<StoreCatalogItem> = emptyList(),
    val history: List<RewardTransactionItem> = emptyList(),
    val statusBanner: String? = null
)
