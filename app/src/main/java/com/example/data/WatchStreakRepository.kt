package com.example.data

import android.content.Context
import com.example.model.AdFreeEntitlementState
import com.example.model.AdminNotificationItem
import com.example.model.AdminStreakUserSummary
import com.example.model.RewardHistoryItem
import com.example.model.StreakConfig
import com.example.model.StreakHistoryItem
import com.example.model.StreakMilestone
import com.example.model.StreakNotificationItem
import com.example.model.StreakUiState
import com.example.model.UserStreakState
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.Query
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

private const val ADMIN_EMAIL = "hotgirlbybbc@gmail.com"
private const val DEFAULT_STREAK_API = "https://asia-southeast1-gen-lang-client-0569752142.cloudfunctions.net/streakApi"

class WatchStreakRepository(context: Context) {
    private val appContext = context.applicationContext
    private val db: FirebaseFirestore? = resolveFirestoreInstance(appContext)
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val _state = MutableStateFlow(StreakUiState())
    val state: StateFlow<StreakUiState> = _state.asStateFlow()

    private var activeUid: String? = null
    private var activeSessionId: String? = null
    private val registrations = mutableListOf<ListenerRegistration>()

    fun todayUtcKey(nowMs: Long = System.currentTimeMillis()): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        return sdf.format(Date(nowMs))
    }

    fun detachListeners() {
        registrations.forEach { runCatching { it.remove() } }
        registrations.clear()
        activeSessionId = null
        activeUid = null
    }

    suspend fun bindUser(user: FirebaseUser?) {
        detachListeners()
        if (user == null || db == null || FirebaseApp.getApps(appContext).isEmpty()) {
            _state.update {
                it.copy(
                    isSignedIn = false,
                    isAdmin = false,
                    streak = null,
                    history = emptyList(),
                    rewards = emptyList(),
                    entitlement = AdFreeEntitlementState(),
                    notifications = emptyList(),
                    adminUsers = emptyList(),
                    adminNotifications = emptyList()
                )
            }
            loadPublicConfig()
            return
        }

        activeUid = user.uid
        val adminOk = checkIsAdmin(user)
        _state.update { it.copy(isSignedIn = true, isAdmin = adminOk) }
        loadPublicConfig()
        attachUserSnapshots(user.uid)
        startServerSession(user)
        if (adminOk) {
            refreshAdminData(user)
        }
    }

    private suspend fun checkIsAdmin(user: FirebaseUser): Boolean {
        if (user.email.equals(ADMIN_EMAIL, ignoreCase = false) && user.isEmailVerified) {
            return true
        }
        val firestore = db ?: return false
        return try {
            firestore.collection("admins").document(user.uid).get().await().exists()
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            false
        }
    }

    suspend fun loadPublicConfig() {
        val firestore = db ?: return
        try {
            val snap = firestore.collection("systemConfig").document("streakRewards").get().await()
            if (snap.exists()) {
                val data = snap.data ?: return
                val milestones = parseMilestones(data["milestones"])
                val cfg = StreakConfig(
                    enabled = data["enabled"] as? Boolean ?: true,
                    minSessionSeconds = (data["minSessionSeconds"] as? Number)?.toInt() ?: 300,
                    timezonePolicy = "UTC",
                    freezeEnabled = data["freezeEnabled"] as? Boolean ?: true,
                    weeklyFreezeLimit = (data["weeklyFreezeLimit"] as? Number)?.toInt() ?: 1,
                    defaultClaimMode = if (data["defaultClaimMode"] == "auto") "auto" else "manual",
                    maxStackedHours = (data["maxStackedHours"] as? Number)?.toInt() ?: 0,
                    milestones = milestones
                )
                _state.update { it.copy(config = cfg) }
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            // Keep default config schema if unavailable
        }
    }

    private fun parseMilestones(raw: Any?): List<StreakMilestone> {
        val list = raw as? List<*> ?: return StreakConfig.DEFAULT_MILESTONES
        val parsed = list.mapNotNull { item ->
            val map = item as? Map<*, *> ?: return@mapNotNull null
            val day = (map["day"] as? Number)?.toInt() ?: return@mapNotNull null
            val bonus = (map["bonusMinutes"] as? Number)?.toInt() ?: return@mapNotNull null
            StreakMilestone(
                day = day,
                bonusMinutes = bonus,
                label = (map["label"] as? String).orEmpty().ifBlank { "${bonus}m Ad-Free" },
                enabled = map["enabled"] as? Boolean ?: true
            )
        }
        return if (parsed.isNotEmpty()) parsed.sortedBy { it.day } else StreakConfig.DEFAULT_MILESTONES
    }

    private fun attachUserSnapshots(uid: String) {
        val firestore = db ?: return
        val userRef = firestore.collection("users").document(uid)

        registrations += userRef.collection("engagement").document("streak")
            .addSnapshotListener { snap, _ ->
                if (snap == null || !snap.exists()) {
                    _state.update { it.copy(streak = null) }
                    return@addSnapshotListener
                }
                val d = snap.data ?: return@addSnapshotListener
                val stateObj = UserStreakState(
                    currentStreak = (d["currentStreak"] as? Number)?.toInt() ?: 0,
                    longestStreak = (d["longestStreak"] as? Number)?.toInt() ?: 0,
                    totalActiveDays = (d["totalActiveDays"] as? Number)?.toInt() ?: 0,
                    lastCheckInDate = (d["lastCheckInDate"] as? String).orEmpty(),
                    freezeAvailable = (d["freezeAvailable"] as? Number)?.toInt() ?: 0,
                    freezeWeekKey = (d["freezeWeekKey"] as? String).orEmpty(),
                    freezesUsedThisWeek = (d["freezesUsedThisWeek"] as? Number)?.toInt() ?: 0,
                    lastFreezeDate = (d["lastFreezeDate"] as? String).orEmpty(),
                    preferredClaimMode = if (d["preferredClaimMode"] == "auto") "auto" else "manual",
                    timezonePolicy = "UTC",
                    status = (d["status"] as? String).orEmpty().ifBlank { "new" }
                )
                _state.update { it.copy(streak = stateObj) }
            }

        registrations += userRef.collection("entitlements").document("adFree")
            .addSnapshotListener { snap, _ ->
                val d = snap?.data
                val expMs = (d?.get("expiresAtMs") as? Number)?.toLong() ?: 0L
                _state.update {
                    it.copy(
                        entitlement = AdFreeEntitlementState(
                            active = expMs > System.currentTimeMillis(),
                            expiresAtMs = expMs,
                            totalBonusMinutesGranted = (d?.get("totalBonusMinutesGranted") as? Number)?.toInt() ?: 0,
                            source = (d?.get("source") as? String).orEmpty().ifBlank { "watch_streak" }
                        )
                    )
                }
            }

        registrations += userRef.collection("streakHistory")
            .orderBy("date", Query.Direction.DESCENDING)
            .limit(35)
            .addSnapshotListener { snap, _ ->
                val items = snap?.documents?.map { doc ->
                    val d = doc.data ?: emptyMap()
                    StreakHistoryItem(
                        date = (d["date"] as? String).orEmpty().ifBlank { doc.id },
                        status = (d["status"] as? String).orEmpty().ifBlank { "verified" },
                        activeSeconds = (d["activeSeconds"] as? Number)?.toInt() ?: 0,
                        platform = (d["platform"] as? String).orEmpty().ifBlank { "android" },
                        streakAfter = (d["streakAfter"] as? Number)?.toInt() ?: 0
                    )
                }.orEmpty()
                _state.update { it.copy(history = items) }
            }

        registrations += userRef.collection("rewardHistory")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(25)
            .addSnapshotListener { snap, _ ->
                val items = snap?.documents?.map { doc ->
                    val d = doc.data ?: emptyMap()
                    RewardHistoryItem(
                        id = doc.id,
                        milestoneDay = (d["milestoneDay"] as? Number)?.toInt() ?: 0,
                        bonusMinutes = (d["bonusMinutes"] as? Number)?.toInt() ?: 0,
                        claimMode = (d["claimMode"] as? String).orEmpty().ifBlank { "manual" },
                        status = (d["status"] as? String).orEmpty().ifBlank { "pending" },
                        streakCycleDate = (d["streakCycleDate"] as? String).orEmpty(),
                        revokedReason = (d["revokedReason"] as? String).orEmpty(),
                        stackedExpiresAtMs = (d["stackedExpiresAtMs"] as? Number)?.toLong() ?: 0L
                    )
                }.orEmpty()
                _state.update { it.copy(rewards = items) }
            }

        registrations += userRef.collection("notifications")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(20)
            .addSnapshotListener { snap, _ ->
                val items = snap?.documents?.map { doc ->
                    val d = doc.data ?: emptyMap()
                    StreakNotificationItem(
                        id = doc.id,
                        type = (d["type"] as? String).orEmpty().ifBlank { "system" },
                        title = (d["title"] as? String).orEmpty(),
                        message = (d["message"] as? String).orEmpty(),
                        read = d["read"] as? Boolean ?: false
                    )
                }.orEmpty()
                _state.update { it.copy(notifications = items) }
            }
    }

    fun incrementLocalForegroundSecond(): Boolean {
        val current = _state.value
        val req = current.config.minSessionSeconds
        if (current.streak?.lastCheckInDate == todayUtcKey()) return false
        val nextSec = (current.localActiveSeconds + 1).coerceAtMost(req)
        _state.update { it.copy(localActiveSeconds = nextSec) }
        return !current.isSignedIn && current.localActiveSeconds < req && nextSec >= req
    }

    private suspend fun apiPost(user: FirebaseUser, path: String, payload: JSONObject): Result<JSONObject> {
        return withContext(Dispatchers.IO) {
            try {
                val token = user.getIdToken(false).await().token
                    ?: return@withContext Result.failure(IllegalStateException("Auth token unavailable"))
                val req = Request.Builder()
                    .url("$DEFAULT_STREAK_API$path")
                    .addHeader("Authorization", "Bearer $token")
                    .post(payload.toString().toRequestBody(jsonMediaType))
                    .build()
                httpClient.newCall(req).execute().use { res ->
                    val body = res.body?.string().orEmpty()
                    val json = runCatching { JSONObject(body) }.getOrElse { JSONObject().put("ok", false).put("error", "HTTP ${res.code}") }
                    if (!res.isSuccessful || !json.optBoolean("ok", false)) {
                        Result.failure(IllegalStateException(json.optString("error", "Request failed (${res.code})")))
                    } else {
                        Result.success(json)
                    }
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Result.failure(e)
            }
        }
    }

    suspend fun startServerSession(user: FirebaseUser) {
        val res = apiPost(user, "/session/start", JSONObject().put("platform", "android"))
        res.onSuccess { json ->
            activeSessionId = json.optString("sessionId").takeIf { it.isNotBlank() }
            _state.update { it.copy(statusMessage = null) }
        }.onFailure { err ->
            _state.update {
                it.copy(statusMessage = err.message ?: "Deploy Cloud Functions (streakApi) to activate verified check-ins.")
            }
        }
    }

    suspend fun sendHeartbeatIfActive(user: FirebaseUser?) {
        val u = user ?: return
        val sid = activeSessionId ?: return
        if (_state.value.streak?.lastCheckInDate == todayUtcKey()) return
        apiPost(u, "/session/heartbeat", JSONObject().put("sessionId", sid)).onSuccess { json ->
            val acc = json.optInt("accumulatedSeconds", _state.value.localActiveSeconds)
            _state.update { it.copy(localActiveSeconds = maxOf(it.localActiveSeconds, acc)) }
        }
    }

    suspend fun verifyCheckIn(user: FirebaseUser?): Result<String> {
        val u = user ?: return Result.failure(IllegalStateException("Sign in required"))
        _state.update { it.copy(isBusy = true) }
        if (activeSessionId == null) {
            startServerSession(u)
        }
        val sid = activeSessionId
        if (sid.isNullOrBlank()) {
            val msg = "Streak backend function is not yet active. Deploy functions:streakApi to verify check-ins."
            _state.update { it.copy(isBusy = false, statusMessage = msg) }
            return Result.failure(IllegalStateException(msg))
        }
        val res = apiPost(u, "/check-in", JSONObject().put("sessionId", sid))
        return res.fold(
            onSuccess = { json ->
                activeSessionId = null
                val streakDay = json.optJSONObject("streak")?.optInt("currentStreak", 1) ?: 1
                val msg = if (json.optString("outcome") == "freeze_saved") {
                    "Weekly Streak Freeze protected your streak! Day $streakDay active."
                } else {
                    "Day $streakDay check-in verified!"
                }
                _state.update { it.copy(isBusy = false, statusMessage = msg) }
                Result.success(msg)
            },
            onFailure = { err ->
                val msg = err.message ?: "Unable to verify check-in."
                _state.update { it.copy(isBusy = false, statusMessage = msg) }
                Result.failure(err)
            }
        )
    }

    suspend fun claimPendingReward(user: FirebaseUser?, rewardId: String): Result<String> {
        val u = user ?: return Result.failure(IllegalStateException("Sign in required"))
        _state.update { it.copy(isBusy = true) }
        return apiPost(u, "/claim-reward", JSONObject().put("rewardId", rewardId)).fold(
            onSuccess = { json ->
                val mins = json.optInt("bonusMinutes", 0)
                val msg = "Claimed +${mins}m Ad-Free Pass!"
                _state.update { it.copy(isBusy = false, statusMessage = msg) }
                Result.success(msg)
            },
            onFailure = { err ->
                val msg = err.message ?: "Unable to claim reward."
                _state.update { it.copy(isBusy = false, statusMessage = msg) }
                Result.failure(err)
            }
        )
    }

    suspend fun setPreferredClaimMode(user: FirebaseUser?, mode: String) {
        val u = user ?: return
        val safeMode = if (mode == "auto") "auto" else "manual"
        val res = apiPost(u, "/claim-mode", JSONObject().put("mode", safeMode))
        if (res.isFailure) {
            val firestore = db ?: return
            runCatching {
                firestore.collection("users").document(u.uid)
                    .collection("engagement").document("streak")
                    .update(mapOf("preferredClaimMode" to safeMode, "updatedAt" to FieldValue.serverTimestamp()))
                    .await()
            }
        }
    }

    suspend fun markNotificationRead(user: FirebaseUser?, notificationId: String) {
        val u = user ?: return
        val firestore = db ?: return
        runCatching {
            firestore.collection("users").document(u.uid)
                .collection("notifications").document(notificationId)
                .update("read", true)
                .await()
        }
    }

    suspend fun refreshAdminData(user: FirebaseUser?) {
        val u = user ?: return
        if (!_state.value.isAdmin) return
        val firestore = db ?: return
        try {
            val sSnap = firestore.collectionGroup("engagement").limit(100).get().await()
            val users = sSnap.documents.map { doc ->
                val d = doc.data ?: emptyMap()
                AdminStreakUserSummary(
                    uid = doc.reference.parent.parent?.id.orEmpty(),
                    currentStreak = (d["currentStreak"] as? Number)?.toInt() ?: 0,
                    longestStreak = (d["longestStreak"] as? Number)?.toInt() ?: 0,
                    totalActiveDays = (d["totalActiveDays"] as? Number)?.toInt() ?: 0,
                    lastCheckInDate = (d["lastCheckInDate"] as? String).orEmpty(),
                    freezeAvailable = (d["freezeAvailable"] as? Number)?.toInt() ?: 0,
                    status = (d["status"] as? String).orEmpty().ifBlank { "new" },
                    preferredClaimMode = (d["preferredClaimMode"] as? String).orEmpty().ifBlank { "manual" }
                )
            }
            val nSnap = firestore.collection("adminNotifications")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(30)
                .get()
                .await()
            val notifs = nSnap.documents.map { doc ->
                val d = doc.data ?: emptyMap()
                AdminNotificationItem(
                    id = doc.id,
                    severity = (d["severity"] as? String).orEmpty().ifBlank { "info" },
                    type = (d["type"] as? String).orEmpty().ifBlank { "system" },
                    title = (d["title"] as? String).orEmpty(),
                    message = (d["message"] as? String).orEmpty(),
                    targetUid = (d["targetUid"] as? String).orEmpty(),
                    read = d["read"] as? Boolean ?: false,
                    telegramSent = d["telegramSent"] as? Boolean ?: false
                )
            }
            _state.update { it.copy(adminUsers = users, adminNotifications = notifs) }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            // Keep existing empty/real state without fake records
        }
    }

    suspend fun saveAdminConfig(user: FirebaseUser?, config: StreakConfig): Result<String> {
        val u = user ?: return Result.failure(IllegalStateException("Admin sign-in required"))
        val firestore = db ?: return Result.failure(IllegalStateException("Firestore unavailable"))
        return try {
            val milestonesJson = JSONArray()
            config.milestones.forEach { m ->
                milestonesJson.put(
                    JSONObject()
                        .put("day", m.day)
                        .put("bonusMinutes", m.bonusMinutes)
                        .put("label", m.label)
                        .put("enabled", m.enabled)
                )
            }
            val payload = JSONObject()
                .put("enabled", config.enabled)
                .put("minSessionSeconds", config.minSessionSeconds)
                .put("timezonePolicy", "UTC")
                .put("freezeEnabled", config.freezeEnabled)
                .put("weeklyFreezeLimit", config.weeklyFreezeLimit)
                .put("defaultClaimMode", config.defaultClaimMode)
                .put("maxStackedHours", config.maxStackedHours)
                .put("milestones", milestonesJson)

            val apiRes = apiPost(u, "/admin/config", payload)
            if (apiRes.isFailure) {
                val map = mapOf(
                    "enabled" to config.enabled,
                    "minSessionSeconds" to config.minSessionSeconds,
                    "timezonePolicy" to "UTC",
                    "freezeEnabled" to config.freezeEnabled,
                    "weeklyFreezeLimit" to config.weeklyFreezeLimit,
                    "defaultClaimMode" to config.defaultClaimMode,
                    "maxStackedHours" to config.maxStackedHours,
                    "milestones" to config.milestones.map {
                        mapOf(
                            "day" to it.day,
                            "bonusMinutes" to it.bonusMinutes,
                            "label" to it.label,
                            "enabled" to it.enabled
                        )
                    },
                    "updatedBy" to (u.email ?: u.uid),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                firestore.collection("systemConfig").document("streakRewards").set(map).await()
            }
            _state.update { it.copy(config = config) }
            Result.success("Rules saved successfully.")
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun revokeAdminReward(user: FirebaseUser?, targetUid: String, rewardId: String, reason: String): Result<String> {
        val u = user ?: return Result.failure(IllegalStateException("Admin sign-in required"))
        val payload = JSONObject()
            .put("targetUid", targetUid.trim())
            .put("rewardId", rewardId.trim())
            .put("reason", reason.trim())
        return apiPost(u, "/admin/revoke-reward", payload).map { "Reward revoked and pass recalculated." }
    }

    suspend fun markAdminNotificationRead(notificationId: String) {
        val firestore = db ?: return
        runCatching {
            firestore.collection("adminNotifications").document(notificationId).update("read", true).await()
        }
    }
}
