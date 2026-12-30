package com.example.data

import android.content.Context
import android.net.Uri
import android.provider.Settings
import com.example.model.LeaderboardEntry
import com.example.model.ReferralCampaign
import com.example.model.ReferralConfigSummary
import com.example.model.ReferralMilestoneItem
import com.example.model.ReferralUiState
import com.example.model.ReferralUrls
import com.example.model.ReferralWallet
import com.example.model.ReferredFriendItem
import com.example.model.RewardTransactionItem
import com.example.model.StoreCatalogItem
import com.google.firebase.auth.FirebaseUser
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
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.TimeUnit

private const val REFERRAL_API_BASE = "https://ipxtv.xup.workers.dev"
private const val PREFS_NAME = "admxtv_referral_prefs"
private const val KEY_PENDING_REF = "admxtv_pending_ref_v1"
private const val KEY_DEV_FP = "admxtv_dev_fp_v1"

class ReferralRepository(context: Context) {
    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val _state = MutableStateFlow(
        ReferralUiState(pendingRefCode = normalizeCode(prefs.getString(KEY_PENDING_REF, "").orEmpty()))
    )
    val state: StateFlow<ReferralUiState> = _state.asStateFlow()

    companion object {
        private val CODE_REGEX = Regex("^[A-Z0-9]{4,16}$")

        fun normalizeCode(raw: String?): String {
            val cleaned = raw.orEmpty().trim().uppercase().replace(Regex("^REF[_:-]?"), "")
            return if (CODE_REGEX.matches(cleaned)) cleaned else ""
        }

        fun extractReferralCodeFromUri(uri: Uri?): String {
            if (uri == null) return ""
            val queryCandidate = uri.getQueryParameter("ref")
                ?: uri.getQueryParameter("code")
                ?: uri.getQueryParameter("referral")
                ?: uri.getQueryParameter("startapp")
            val fromQuery = normalizeCode(queryCandidate)
            if (fromQuery.isNotEmpty()) return fromQuery
            if (uri.scheme == "admxtv" && uri.host == "ref") {
                val seg = uri.lastPathSegment
                val fromSeg = normalizeCode(seg)
                if (fromSeg.isNotEmpty()) return fromSeg
            }
            return ""
        }
    }

    fun capturePendingCodeFromUri(uri: Uri?): String {
        val code = extractReferralCodeFromUri(uri)
        if (code.isNotEmpty()) {
            prefs.edit().putString(KEY_PENDING_REF, code).apply()
            _state.update { it.copy(pendingRefCode = code) }
        }
        return code
    }

    fun clearPendingCode() {
        prefs.edit().remove(KEY_PENDING_REF).apply()
        _state.update { it.copy(pendingRefCode = "") }
    }

    private fun getDeviceFingerprint(): String {
        val saved = prefs.getString(KEY_DEV_FP, "").orEmpty()
        if (saved.isNotEmpty()) return saved
        val androidId = runCatching {
            Settings.Secure.getString(appContext.contentResolver, Settings.Secure.ANDROID_ID)
        }.getOrNull().orEmpty()
        val raw = if (androidId.isNotBlank()) "android_$androidId" else UUID.randomUUID().toString()
        val digest = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray())
            .joinToString("") { "%02x".format(it) }
            .take(24)
        prefs.edit().putString(KEY_DEV_FP, digest).apply()
        return digest
    }

    suspend fun resolvePendingPublic() {
        val code = _state.value.pendingRefCode
        if (code.isEmpty()) return
        val res = postJson("/api/v1/referrals/resolve", JSONObject().put("code", code), null) ?: return
        if (res.optBoolean("ok", false)) {
            _state.update {
                it.copy(
                    pendingWelcomePoints = res.optInt("welcomePoints", 50),
                    pendingWelcomeAdFreeMinutes = res.optInt("welcomeAdFreeMinutes", 1440)
                )
            }
        }
    }

    suspend fun bindUser(user: FirebaseUser?) {
        if (user == null) {
            _state.update {
                ReferralUiState(pendingRefCode = it.pendingRefCode)
            }
            resolvePendingPublic()
            return
        }
        val pending = _state.value.pendingRefCode
        if (pending.isNotEmpty()) {
            applyReferralCode(user, pending, silent = true)
        }
        refreshAll(user)
    }

    suspend fun refreshAll(user: FirebaseUser?) {
        if (user == null) return
        _state.update { it.copy(isLoading = true) }
        try {
            val period = _state.value.leaderboardPeriod
            val meJson = getJson("/api/v1/referrals/me", user)
            val listJson = getJson("/api/v1/referrals/list", user)
            val balJson = getJson("/api/v1/rewards/balance", user)
            val histJson = getJson("/api/v1/rewards/history", user)
            val lbJson = getJson("/api/v1/referrals/leaderboard?period=$period", user)

            _state.update { cur ->
                var next = cur.copy(isLoading = false)
                if (meJson != null && meJson.optBoolean("ok", false)) {
                    next = parseMePayload(next, meJson)
                }
                if (listJson != null && listJson.optBoolean("ok", false)) {
                    next = next.copy(referredFriends = parseReferredFriends(listJson.optJSONArray("items")))
                }
                if (balJson != null && balJson.optBoolean("ok", false)) {
                    next = parseBalancePayload(next, balJson)
                }
                if (histJson != null && histJson.optBoolean("ok", false)) {
                    next = next.copy(history = parseHistoryItems(histJson.optJSONArray("items")))
                }
                if (lbJson != null && lbJson.optBoolean("ok", false)) {
                    next = parseLeaderboardPayload(next, lbJson)
                }
                next
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            _state.update { it.copy(isLoading = false) }
        }
    }

    suspend fun loadLeaderboard(user: FirebaseUser?, period: String) {
        val safePeriod = if (period in listOf("daily", "weekly", "monthly", "all")) period else "all"
        _state.update { it.copy(leaderboardPeriod = safePeriod, isBusy = true) }
        val json = if (user != null) getJson("/api/v1/referrals/leaderboard?period=$safePeriod", user) else null
        _state.update { cur ->
            val updated = cur.copy(isBusy = false)
            if (json != null && json.optBoolean("ok", false)) parseLeaderboardPayload(updated, json) else updated
        }
    }

    suspend fun applyReferralCode(user: FirebaseUser?, rawCode: String, silent: Boolean = false): Result<String> {
        if (user == null) return Result.failure(IllegalStateException("Please sign in first."))
        val code = normalizeCode(rawCode)
        if (code.isEmpty()) return Result.failure(IllegalArgumentException("Enter a valid invite code."))
        _state.update { it.copy(isBusy = true) }
        return try {
            val body = JSONObject()
                .put("code", code)
                .put("source", "android")
                .put("deviceFingerprint", getDeviceFingerprint())
            val res = postJson("/api/v1/referrals/attribute", body, user)
                ?: return Result.failure(IllegalStateException("Network error contacting rewards server."))
            if (res.optBoolean("ok", false)) {
                clearPendingCode()
                val already = res.optBoolean("alreadyAttributed", false)
                val msg = when {
                    already -> "Account already has a referral attached."
                    res.optBoolean("held", false) -> "Invite code submitted for verification."
                    else -> "Welcome Bonus unlocked: +${res.optInt("welcomePointsGranted", 50)} Pts & Ad-Free Trial!"
                }
                if (!silent) _state.update { it.copy(statusBanner = msg) }
                refreshAll(user)
                Result.success(msg)
            } else {
                val errCode = res.optString("code", "")
                if (errCode in listOf("SELF_REFERRAL", "EXISTING_ACCOUNT", "ATTRIBUTION_WINDOW_EXPIRED", "CODE_NOT_FOUND")) {
                    clearPendingCode()
                }
                val errMsg = res.optString("error", "Could not apply referral code.")
                if (!silent) _state.update { it.copy(statusBanner = errMsg) }
                Result.failure(IllegalStateException(errMsg))
            }
        } finally {
            _state.update { it.copy(isBusy = false) }
        }
    }

    suspend fun claimDailyReward(user: FirebaseUser?): Result<String> {
        if (user == null) return Result.failure(IllegalStateException("Please sign in first."))
        _state.update { it.copy(isBusy = true) }
        return try {
            val res = postJson("/api/v1/rewards/daily-claim", JSONObject().put("platform", "android"), user)
                ?: return Result.failure(IllegalStateException("Network error."))
            if (res.optBoolean("ok", false)) {
                val pts = res.optInt("pointsAwarded", 25)
                val msg = "Daily Reward claimed! +$pts Points"
                _state.update { it.copy(statusBanner = msg, claimedDailyToday = true) }
                refreshAll(user)
                Result.success(msg)
            } else {
                val errMsg = res.optString("error", "Already claimed today.")
                _state.update { it.copy(statusBanner = errMsg) }
                Result.failure(IllegalStateException(errMsg))
            }
        } finally {
            _state.update { it.copy(isBusy = false) }
        }
    }

    suspend fun claimMilestoneTier(user: FirebaseUser?, tier: Int): Result<String> {
        if (user == null) return Result.failure(IllegalStateException("Please sign in first."))
        _state.update { it.copy(isBusy = true) }
        return try {
            val res = postJson("/api/v1/referrals/milestones/claim", JSONObject().put("tier", tier), user)
                ?: return Result.failure(IllegalStateException("Network error."))
            if (res.optBoolean("ok", false)) {
                val msg = "Milestone Bonus claimed! +${res.optInt("bonusPoints", 0)} Pts"
                _state.update { it.copy(statusBanner = msg) }
                refreshAll(user)
                Result.success(msg)
            } else {
                val errMsg = res.optString("error", "Could not claim milestone.")
                _state.update { it.copy(statusBanner = errMsg) }
                Result.failure(IllegalStateException(errMsg))
            }
        } finally {
            _state.update { it.copy(isBusy = false) }
        }
    }

    suspend fun redeemItem(user: FirebaseUser?, itemId: String): Result<String> {
        if (user == null) return Result.failure(IllegalStateException("Please sign in first."))
        _state.update { it.copy(isBusy = true) }
        return try {
            val res = postJson("/api/v1/rewards/redeem", JSONObject().put("itemId", itemId), user)
                ?: return Result.failure(IllegalStateException("Network error."))
            if (res.optBoolean("ok", false)) {
                val itemTitle = res.optJSONObject("item")?.optString("title", "Reward") ?: "Reward"
                val msg = "Redeemed: $itemTitle!"
                _state.update { it.copy(statusBanner = msg) }
                refreshAll(user)
                Result.success(msg)
            } else {
                val errMsg = res.optString("error", "Redemption failed.")
                _state.update { it.copy(statusBanner = errMsg) }
                Result.failure(IllegalStateException(errMsg))
            }
        } finally {
            _state.update { it.copy(isBusy = false) }
        }
    }

    suspend fun setLeaderboardOptOut(user: FirebaseUser?, optOut: Boolean): Result<Boolean> {
        if (user == null) return Result.failure(IllegalStateException("Sign in first."))
        val res = postJson("/api/v1/referrals/privacy", JSONObject().put("leaderboardOptOut", optOut), user)
            ?: return Result.failure(IllegalStateException("Network error."))
        return if (res.optBoolean("ok", false)) {
            _state.update { it.copy(wallet = it.wallet.copy(leaderboardOptOut = optOut)) }
            loadLeaderboard(user, _state.value.leaderboardPeriod)
            Result.success(optOut)
        } else {
            Result.failure(IllegalStateException(res.optString("error", "Failed to update privacy.")))
        }
    }

    private suspend fun getJson(path: String, user: FirebaseUser): JSONObject? = withContext(Dispatchers.IO) {
        try {
            val token = user.getIdToken(false).await().token ?: return@withContext null
            val req = Request.Builder()
                .url("$REFERRAL_API_BASE$path")
                .addHeader("Authorization", "Bearer $token")
                .get()
                .build()
            httpClient.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (raw.isBlank()) null else JSONObject(raw)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
    }

    private suspend fun postJson(path: String, body: JSONObject, user: FirebaseUser?): JSONObject? = withContext(Dispatchers.IO) {
        try {
            val builder = Request.Builder()
                .url("$REFERRAL_API_BASE$path")
                .post(body.toString().toRequestBody(jsonMediaType))
            if (user != null) {
                val token = user.getIdToken(false).await().token ?: return@withContext null
                builder.addHeader("Authorization", "Bearer $token")
            }
            httpClient.newCall(builder.build()).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (raw.isBlank()) null else JSONObject(raw)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
    }

    private fun parseWallet(obj: JSONObject?): ReferralWallet {
        if (obj == null) return ReferralWallet()
        val badgesArr = obj.optJSONArray("unlockedBadges")
        val badges = buildList {
            if (badgesArr != null) {
                for (i in 0 until badgesArr.length()) {
                    badgesArr.optString(i).takeIf { it.isNotBlank() }?.let(::add)
                }
            }
        }
        return ReferralWallet(
            referralCode = obj.optString("referralCode", ""),
            invitedCount = obj.optInt("invitedCount", 0),
            successfulReferrals = obj.optInt("successfulReferrals", 0),
            earnedPoints = obj.optInt("earnedPoints", 0),
            availablePoints = obj.optInt("availablePoints", 0),
            pendingPoints = obj.optInt("pendingPoints", 0),
            bonusFreezes = obj.optInt("bonusFreezes", 0),
            unlockedBadges = badges,
            leaderboardOptOut = obj.optBoolean("leaderboardOptOut", false),
            lastDailyClaimDate = obj.optString("lastDailyClaimDate", "")
        )
    }

    private fun parseMePayload(cur: ReferralUiState, json: JSONObject): ReferralUiState {
        val cfgObj = json.optJSONObject("config")
        val config = if (cfgObj != null) {
            ReferralConfigSummary(
                enabled = cfgObj.optBoolean("enabled", true),
                registrationPoints = cfgObj.optInt("registrationPoints", 50),
                verificationPoints = cfgObj.optInt("verificationPoints", 50),
                firstLoginPoints = cfgObj.optInt("firstLoginPoints", 50),
                watchSession5mPoints = cfgObj.optInt("watchSession5mPoints", 100),
                activeDay3Points = cfgObj.optInt("activeDay3Points", 100),
                activeDay7Points = cfgObj.optInt("activeDay7Points", 200),
                inviteeWelcomePoints = cfgObj.optInt("inviteeWelcomePoints", 50),
                inviteeWelcomeAdFreeMinutes = cfgObj.optInt("inviteeWelcomeAdFreeMinutes", 1440),
                dailyCheckInRewardPoints = cfgObj.optInt("dailyCheckInRewardPoints", 25),
                leaderboardEnabled = cfgObj.optBoolean("leaderboardEnabled", true)
            )
        } else cur.config

        val urlsObj = json.optJSONObject("urls")
        val urls = if (urlsObj != null) {
            ReferralUrls(
                code = urlsObj.optString("code", ""),
                webUrl = urlsObj.optString("webUrl", cur.urls.webUrl),
                portalUrl = urlsObj.optString("portalUrl", cur.urls.portalUrl),
                telegramAppUrl = urlsObj.optString("telegramAppUrl", cur.urls.telegramAppUrl),
                androidDeepLink = urlsObj.optString("androidDeepLink", cur.urls.androidDeepLink)
            )
        } else cur.urls

        val campObj = json.optJSONObject("activeCampaign")
        val campaign = campObj?.let {
            ReferralCampaign(
                campaignId = it.optString("campaignId", ""),
                title = it.optString("title", ""),
                titleBn = it.optString("titleBn", ""),
                multiplier = it.optDouble("multiplier", 1.0),
                endsAt = it.optString("endsAt", "")
            )
        }

        val msArr = json.optJSONArray("milestones")
        val milestones = buildList {
            if (msArr != null) {
                for (i in 0 until msArr.length()) {
                    val m = msArr.optJSONObject(i) ?: continue
                    add(
                        ReferralMilestoneItem(
                            tier = m.optInt("tier", 1),
                            title = m.optString("title", "Milestone"),
                            titleBn = m.optString("titleBn", m.optString("title", "")),
                            bonusPoints = m.optInt("bonusPoints", 0),
                            badgeId = m.optString("badgeId", ""),
                            icon = m.optString("icon", "🏅"),
                            progress = m.optInt("progress", 0),
                            unlocked = m.optBoolean("unlocked", false),
                            claimed = m.optBoolean("claimed", false),
                            claimable = m.optBoolean("claimable", false)
                        )
                    )
                }
            }
        }

        val catalog = parseCatalog(json.optJSONArray("catalog")).ifEmpty { cur.catalog }
        val wallet = parseWallet(json.optJSONObject("wallet"))
        val refByCode = json.optJSONObject("referredBy")?.optString("code", "").orEmpty()

        return cur.copy(
            wallet = wallet,
            config = config,
            urls = urls,
            activeCampaign = campaign,
            multiplier = json.optDouble("multiplier", 1.0),
            tierLabel = json.optString("tierLabel", "Explorer"),
            referredByCode = refByCode,
            milestones = milestones,
            catalog = catalog
        )
    }

    private fun parseBalancePayload(cur: ReferralUiState, json: JSONObject): ReferralUiState {
        val wallet = parseWallet(json.optJSONObject("wallet"))
        val entObj = json.optJSONObject("entitlement")
        val adFreeActive = entObj?.optBoolean("isActive", false) ?: cur.adFreeActive
        val catalog = parseCatalog(json.optJSONArray("catalog")).ifEmpty { cur.catalog }
        return cur.copy(
            wallet = wallet,
            claimedDailyToday = json.optBoolean("claimedDailyToday", false),
            adFreeActive = adFreeActive,
            catalog = catalog
        )
    }

    private fun parseCatalog(arr: JSONArray?): List<StoreCatalogItem> = buildList {
        if (arr == null) return@buildList
        for (i in 0 until arr.length()) {
            val c = arr.optJSONObject(i) ?: continue
            add(
                StoreCatalogItem(
                    id = c.optString("id", ""),
                    kind = c.optString("kind", ""),
                    costPoints = c.optInt("costPoints", 0),
                    bonusMinutes = c.optInt("bonusMinutes", 0),
                    freezeCount = c.optInt("freezeCount", 0),
                    badgeId = c.optString("badgeId", ""),
                    title = c.optString("title", ""),
                    titleBn = c.optString("titleBn", c.optString("title", "")),
                    description = c.optString("description", ""),
                    descriptionBn = c.optString("descriptionBn", c.optString("description", "")),
                    icon = c.optString("icon", "🎁")
                )
            )
        }
    }

    private fun parseReferredFriends(arr: JSONArray?): List<ReferredFriendItem> = buildList {
        if (arr == null) return@buildList
        for (i in 0 until arr.length()) {
            val f = arr.optJSONObject(i) ?: continue
            val stArr = f.optJSONArray("awardedStages")
            val stages = buildList {
                if (stArr != null) {
                    for (j in 0 until stArr.length()) {
                        stArr.optString(j).takeIf { it.isNotBlank() }?.let(::add)
                    }
                }
            }
            add(
                ReferredFriendItem(
                    inviteeMasked = f.optString("inviteeMasked", "U***r"),
                    status = f.optString("status", "registered"),
                    source = f.optString("source", "web"),
                    earnedPoints = f.optInt("earnedPoints", 0),
                    heldPoints = f.optInt("heldPoints", 0),
                    awardedStages = stages,
                    createdAt = f.optString("createdAt", "")
                )
            )
        }
    }

    private fun parseHistoryItems(arr: JSONArray?): List<RewardTransactionItem> = buildList {
        if (arr == null) return@buildList
        for (i in 0 until arr.length()) {
            val h = arr.optJSONObject(i) ?: continue
            add(
                RewardTransactionItem(
                    txId = h.optString("txId", ""),
                    type = h.optString("type", "earn"),
                    pointsDelta = h.optInt("pointsDelta", 0),
                    title = h.optString("title", ""),
                    detail = h.optString("detail", ""),
                    status = h.optString("status", "completed"),
                    createdAt = h.optString("createdAt", "")
                )
            )
        }
    }

    private fun parseLeaderboardPayload(cur: ReferralUiState, json: JSONObject): ReferralUiState {
        val arr = json.optJSONArray("entries")
        val entries = buildList {
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val e = arr.optJSONObject(i) ?: continue
                    add(
                        LeaderboardEntry(
                            rank = e.optInt("rank", i + 1),
                            displayName = e.optString("displayName", "Viewer"),
                            tierLabel = e.optString("tierLabel", "Explorer"),
                            qualifiedCount = e.optInt("qualifiedCount", 0),
                            points = e.optInt("points", 0),
                            isMe = e.optBoolean("isMe", false)
                        )
                    )
                }
            }
        }
        val myObj = json.optJSONObject("myRank")
        val myRank = myObj?.let {
            LeaderboardEntry(
                rank = if (it.isNull("rank")) null else it.optInt("rank"),
                displayName = it.optString("displayName", "You"),
                tierLabel = it.optString("tierLabel", "Explorer"),
                qualifiedCount = it.optInt("qualifiedCount", 0),
                points = it.optInt("points", 0),
                isMe = true
            )
        }
        return cur.copy(
            leaderboardEntries = entries,
            myLeaderboardRank = myRank,
            wallet = cur.wallet.copy(leaderboardOptOut = json.optBoolean("leaderboardOptOut", cur.wallet.leaderboardOptOut))
        )
    }
}
