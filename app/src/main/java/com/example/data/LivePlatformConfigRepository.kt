package com.example.data

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class LivePlatformConfig(
    val maintenanceMode: Boolean = false,
    val maintenanceMessage: String = "",
    val maintenanceStartMs: Long = 0L,
    val maintenanceUntilMs: Long = 0L,
    val registrationEnabled: Boolean = true,
    val publicStatusEnabled: Boolean = true,
    val telegramAlertsEnabled: Boolean = true,
    val aiAssistantEnabled: Boolean = false
)

data class LiveVastProvider(
    val id: String,
    val name: String,
    val url: String,
    val priority: Int,
    val timeoutMs: Int
)

data class LiveAdsControlConfig(
    val vastEnabled: Boolean = false,
    val waterfallEnabled: Boolean = true,
    val rewardedEnabled: Boolean = true,
    val frequencyCapPerHour: Int = 4,
    val cooldownMinutes: Int = 10,
    val adFreeRewardMinutes: Int = 15,
    val providers: List<LiveVastProvider> = emptyList()
)

/**
 * Single real-time source of truth for admin settings managed from ipstv.xup.workers.dev.
 * Uses Firestore real-time snapshot listeners when available plus GET /public-config fallback.
 */
object LivePlatformConfigRepository {
    private const val PUBLIC_CONFIG_URL = "https://ipxtv.xup.workers.dev/public-config"

    private val _platformConfig = MutableStateFlow(LivePlatformConfig())
    val platformConfig: StateFlow<LivePlatformConfig> = _platformConfig.asStateFlow()

    private val _adsConfig = MutableStateFlow(LiveAdsControlConfig())
    val adsConfig: StateFlow<LiveAdsControlConfig> = _adsConfig.asStateFlow()

    private var started = false
    private val listeners = mutableListOf<ListenerRegistration>()

    fun start(context: Context) {
        if (started) return
        started = true
        val appContext = context.applicationContext
        if (FirebaseApp.getApps(appContext).isNotEmpty()) {
            val db: FirebaseFirestore? = resolveFirestoreInstance(appContext)
            if (db != null) {
                runCatching {
                    listeners += db.collection("systemConfig").document("platform")
                        .addSnapshotListener { snap, _ ->
                            val d = snap?.data ?: return@addSnapshotListener
                            _platformConfig.value = LivePlatformConfig(
                                maintenanceMode = d["maintenanceMode"] as? Boolean ?: false,
                                maintenanceMessage = (d["maintenanceMessage"] as? String).orEmpty().take(240),
                                maintenanceStartMs = (d["maintenanceStartMs"] as? Number)?.toLong() ?: 0L,
                                maintenanceUntilMs = (d["maintenanceUntilMs"] as? Number)?.toLong() ?: 0L,
                                registrationEnabled = d["registrationEnabled"] as? Boolean ?: true,
                                publicStatusEnabled = d["publicStatusEnabled"] as? Boolean ?: true,
                                telegramAlertsEnabled = d["telegramAlertsEnabled"] as? Boolean ?: true,
                                aiAssistantEnabled = d["aiAssistantEnabled"] as? Boolean ?: false
                            )
                        }
                }
                runCatching {
                    listeners += db.collection("systemConfig").document("adsControl")
                        .addSnapshotListener { snap, _ ->
                            val d = snap?.data ?: return@addSnapshotListener
                            @Suppress("UNCHECKED_CAST")
                            val rawList = d["providers"] as? List<Map<String, Any?>> ?: emptyList()
                            val parsed = rawList.mapNotNull { p ->
                                val url = (p["url"] as? String).orEmpty().trim()
                                val enabled = p["enabled"] as? Boolean ?: false
                                if (!enabled || !url.startsWith("https://")) return@mapNotNull null
                                LiveVastProvider(
                                    id = (p["id"] as? String).orEmpty(),
                                    name = (p["name"] as? String).orEmpty(),
                                    url = url,
                                    priority = (p["priority"] as? Number)?.toInt() ?: 1,
                                    timeoutMs = (p["timeoutMs"] as? Number)?.toInt() ?: 5000
                                )
                            }.sortedBy { it.priority }
                            _adsConfig.value = LiveAdsControlConfig(
                                vastEnabled = d["vastEnabled"] as? Boolean ?: false,
                                waterfallEnabled = d["waterfallEnabled"] as? Boolean ?: true,
                                rewardedEnabled = d["rewardedEnabled"] as? Boolean ?: true,
                                frequencyCapPerHour = (d["frequencyCapPerHour"] as? Number)?.toInt() ?: 4,
                                cooldownMinutes = (d["cooldownMinutes"] as? Number)?.toInt() ?: 10,
                                adFreeRewardMinutes = (d["adFreeRewardMinutes"] as? Number)?.toInt() ?: 15,
                                providers = parsed
                            )
                        }
                }
            }
        }
    }

    suspend fun refreshFromWorker() = withContext(Dispatchers.IO) {
        val conn = runCatching {
            (URL(PUBLIC_CONFIG_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 6000
                readTimeout = 6000
                useCaches = false
            }
        }.getOrNull() ?: return@withContext

        try {
            if (conn.responseCode !in 200..299) return@withContext
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val json = JSONObject(body)
            if (!json.optBoolean("ok")) return@withContext

            json.optJSONObject("platform")?.let { p ->
                _platformConfig.value = LivePlatformConfig(
                    maintenanceMode = p.optBoolean("maintenanceMode", false),
                    maintenanceMessage = p.optString("maintenanceMessage", "").take(240),
                    maintenanceStartMs = p.optLong("maintenanceStartMs", 0L),
                    maintenanceUntilMs = p.optLong("maintenanceUntilMs", 0L),
                    registrationEnabled = p.optBoolean("registrationEnabled", true),
                    publicStatusEnabled = p.optBoolean("publicStatusEnabled", true),
                    telegramAlertsEnabled = p.optBoolean("telegramAlertsEnabled", true),
                    aiAssistantEnabled = p.optBoolean("aiAssistantEnabled", false)
                )
            }

            json.optJSONObject("ads")?.let { a ->
                val arr: JSONArray = a.optJSONArray("providers") ?: JSONArray()
                val providers = buildList {
                    for (i in 0 until arr.length()) {
                        val o = arr.optJSONObject(i) ?: continue
                        val url = o.optString("url", "").trim()
                        if (!url.startsWith("https://")) continue
                        add(
                            LiveVastProvider(
                                id = o.optString("id"),
                                name = o.optString("name"),
                                url = url,
                                priority = o.optInt("priority", i + 1),
                                timeoutMs = o.optInt("timeoutMs", 5000)
                            )
                        )
                    }
                }.sortedBy { it.priority }
                _adsConfig.value = LiveAdsControlConfig(
                    vastEnabled = a.optBoolean("vastEnabled", false),
                    waterfallEnabled = a.optBoolean("waterfallEnabled", true),
                    rewardedEnabled = a.optBoolean("rewardedEnabled", true),
                    frequencyCapPerHour = a.optInt("frequencyCapPerHour", 4),
                    cooldownMinutes = a.optInt("cooldownMinutes", 10),
                    adFreeRewardMinutes = a.optInt("adFreeRewardMinutes", 15),
                    providers = providers
                )
            }
        } catch (_: Exception) {
            // Keep current cached state on network error
        } finally {
            conn.disconnect()
        }
    }

    fun stop() {
        listeners.forEach { runCatching { it.remove() } }
        listeners.clear()
        started = false
    }
}
