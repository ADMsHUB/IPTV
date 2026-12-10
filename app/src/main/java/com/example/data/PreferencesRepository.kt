package com.example.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.model.AppSettings
import com.example.model.CustomPlaylist
import com.example.model.LearnedAiQueryEntry
import com.example.model.PlaybackPosition
import com.example.model.PreviewPlacement
import com.example.model.ShowReminder
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import org.json.JSONObject

private val Context.admxtvDataStore by preferencesDataStore(name = "admxtv_prefs")

class PreferencesRepository(private val context: Context) {

    private object Keys {
        val FAVORITES = stringPreferencesKey("favorites_json")
        val RECENT = stringPreferencesKey("recent_json")
        val CUSTOM_PLAYLISTS = stringPreferencesKey("custom_playlists_json")
        val POSITIONS = stringPreferencesKey("playback_positions_json")
        val AUTO_PLAY = booleanPreferencesKey("auto_play")
        val AUTO_SKIP = booleanPreferencesKey("auto_skip")
        val LOW_DATA = booleanPreferencesKey("low_data")
        val WATERMARK = booleanPreferencesKey("show_watermark")
        val CLOCK = booleanPreferencesKey("show_clock")
        val LOCK_ENABLED = booleanPreferencesKey("lock_enabled")
        val LOCK_PIN = stringPreferencesKey("lock_pin")
        val PREVIEW_PLACEMENT = stringPreferencesKey("preview_placement")
        val SEARCH_HISTORY = stringPreferencesKey("search_history_json")
        val USER_GEMINI_KEY = stringPreferencesKey("user_gemini_api_key")
        val BYOK_PROMPT_DISMISSED = booleanPreferencesKey("byok_prompt_dismissed")
        val AI_LEARNED_QUERIES = stringPreferencesKey("ai_learned_queries_json")
        val CUSTOM_XMLTV_URLS = stringPreferencesKey("custom_xmltv_urls_json")
        val SHOW_REMINDERS = stringPreferencesKey("show_reminders_json")
        val SUBSCRIBED_NOTIFY_CHANNELS = stringPreferencesKey("subscribed_notify_channels_json")
    }

    val favoritesFlow: Flow<List<String>> = context.admxtvDataStore.data.map { prefs ->
        decodeStringList(prefs[Keys.FAVORITES])
    }

    val recentFlow: Flow<List<String>> = context.admxtvDataStore.data.map { prefs ->
        decodeStringList(prefs[Keys.RECENT])
    }

    val searchHistoryFlow: Flow<List<String>> = context.admxtvDataStore.data.map { prefs ->
        decodeStringList(prefs[Keys.SEARCH_HISTORY])
    }

    val customPlaylistsFlow: Flow<List<CustomPlaylist>> = context.admxtvDataStore.data.map { prefs ->
        val raw = prefs[Keys.CUSTOM_PLAYLISTS] ?: return@map emptyList()
        try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { idx ->
                val obj = arr.getJSONObject(idx)
                CustomPlaylist(
                    id = obj.optString("id"),
                    name = obj.optString("name"),
                    url = obj.optString("url"),
                    imageUrl = obj.optString("imageUrl")
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    val positionsFlow: Flow<Map<String, PlaybackPosition>> = context.admxtvDataStore.data.map { prefs ->
        val raw = prefs[Keys.POSITIONS] ?: return@map emptyMap()
        try {
            val obj = JSONObject(raw)
            buildMap {
                obj.keys().forEach { key ->
                    val entry = obj.getJSONObject(key)
                    put(
                        key,
                        PlaybackPosition(
                            positionMs = entry.optLong("pos", 0L),
                            durationMs = entry.optLong("dur", 0L)
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyMap()
        }
    }

    val learnedAiQueriesFlow: Flow<Map<String, LearnedAiQueryEntry>> = context.admxtvDataStore.data.map { prefs ->
        decodeLearnedQueries(prefs[Keys.AI_LEARNED_QUERIES])
    }

    val customXmltvUrlsFlow: Flow<List<String>> = context.admxtvDataStore.data.map { prefs ->
        decodeStringList(prefs[Keys.CUSTOM_XMLTV_URLS])
    }

    val remindersFlow: Flow<List<ShowReminder>> = context.admxtvDataStore.data.map { prefs ->
        decodeReminders(prefs[Keys.SHOW_REMINDERS])
    }

    val subscribedNotifyChannelsFlow: Flow<Set<String>> = context.admxtvDataStore.data.map { prefs ->
        decodeStringList(prefs[Keys.SUBSCRIBED_NOTIFY_CHANNELS]).toSet()
    }

    val settingsFlow: Flow<AppSettings> = context.admxtvDataStore.data.map { prefs ->
        AppSettings(
            autoPlay = prefs[Keys.AUTO_PLAY] ?: true,
            autoSkipOnError = prefs[Keys.AUTO_SKIP] ?: false,
            lowDataMode = prefs[Keys.LOW_DATA] ?: false,
            showWatermark = prefs[Keys.WATERMARK] ?: true,
            showClock = prefs[Keys.CLOCK] ?: false,
            parentalLockEnabled = prefs[Keys.LOCK_ENABLED] ?: false,
            parentalPin = prefs[Keys.LOCK_PIN] ?: "",
            previewPlacement = PreviewPlacement.fromKey(prefs[Keys.PREVIEW_PLACEMENT]),
            userGeminiApiKey = prefs[Keys.USER_GEMINI_KEY] ?: "",
            byokPromptDismissed = prefs[Keys.BYOK_PROMPT_DISMISSED] ?: false
        )
    }

    suspend fun toggleFavorite(channelName: String): Boolean {
        var added = false
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.FAVORITES]).toMutableList()
            if (list.any { it.equals(channelName, ignoreCase = true) }) {
                list.removeAll { it.equals(channelName, ignoreCase = true) }
                added = false
            } else {
                list.add(channelName)
                added = true
            }
            prefs[Keys.FAVORITES] = JSONArray(list).toString()
        }
        return added
    }

    suspend fun replaceFavorites(channelNames: List<String>) {
        context.admxtvDataStore.edit { prefs ->
            prefs[Keys.FAVORITES] = JSONArray(channelNames.distinct()).toString()
        }
    }

    suspend fun addRecent(channelName: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.RECENT]).toMutableList()
            list.remove(channelName)
            list.add(0, channelName)
            prefs[Keys.RECENT] = JSONArray(list.take(24)).toString()
        }
    }

    suspend fun saveCustomPlaylist(playlist: CustomPlaylist) {
        context.admxtvDataStore.edit { prefs ->
            val current = decodePlaylists(prefs[Keys.CUSTOM_PLAYLISTS]).toMutableList()
            current.add(playlist)
            prefs[Keys.CUSTOM_PLAYLISTS] = encodePlaylists(current)
        }
    }

    suspend fun deleteCustomPlaylist(id: String) {
        context.admxtvDataStore.edit { prefs ->
            val current = decodePlaylists(prefs[Keys.CUSTOM_PLAYLISTS]).filterNot { it.id == id }
            prefs[Keys.CUSTOM_PLAYLISTS] = encodePlaylists(current)
        }
    }

    suspend fun savePlaybackPosition(url: String, positionMs: Long, durationMs: Long) {
        context.admxtvDataStore.edit { prefs ->
            val raw = prefs[Keys.POSITIONS]
            val obj = try {
                if (raw.isNullOrBlank()) JSONObject() else JSONObject(raw)
            } catch (_: Exception) {
                JSONObject()
            }
            obj.put(url, JSONObject().put("pos", positionMs).put("dur", durationMs))
            prefs[Keys.POSITIONS] = obj.toString()
        }
    }

    suspend fun clearHistory() {
        context.admxtvDataStore.edit { prefs ->
            prefs.remove(Keys.RECENT)
            prefs.remove(Keys.POSITIONS)
        }
    }

    suspend fun addSearchHistory(term: String) {
        val clean = term.trim()
        if (clean.length < 2) return
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.SEARCH_HISTORY]).toMutableList()
            list.removeAll { it.equals(clean, ignoreCase = true) }
            list.add(0, clean)
            prefs[Keys.SEARCH_HISTORY] = JSONArray(list.take(10)).toString()
        }
    }

    suspend fun removeSearchHistory(term: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.SEARCH_HISTORY])
                .filterNot { it.equals(term, ignoreCase = true) }
            prefs[Keys.SEARCH_HISTORY] = JSONArray(list).toString()
        }
    }

    suspend fun clearSearchHistory() {
        context.admxtvDataStore.edit { prefs ->
            prefs.remove(Keys.SEARCH_HISTORY)
        }
    }

    suspend fun setUserGeminiApiKey(rawKey: String) {
        val clean = rawKey.trim()
        context.admxtvDataStore.edit { prefs ->
            if (clean.isEmpty()) {
                prefs.remove(Keys.USER_GEMINI_KEY)
            } else {
                prefs[Keys.USER_GEMINI_KEY] = clean
            }
        }
    }

    suspend fun setByokPromptDismissed(dismissed: Boolean) {
        context.admxtvDataStore.edit { prefs ->
            prefs[Keys.BYOK_PROMPT_DISMISSED] = dismissed
        }
    }

    suspend fun saveLearnedAiQuery(
        normalizedQuery: String,
        keywords: List<String>,
        matchedChannels: List<String>,
        source: String
    ) {
        val cleanQuery = normalizedQuery.trim().lowercase().take(100)
        if (cleanQuery.length < 2 || matchedChannels.isEmpty()) return
        context.admxtvDataStore.edit { prefs ->
            val current = decodeLearnedQueries(prefs[Keys.AI_LEARNED_QUERIES]).toMutableMap()
            current[cleanQuery] = LearnedAiQueryEntry(
                normalizedQuery = cleanQuery,
                keywords = keywords.map { it.trim().lowercase() }.filter { it.length in 2..40 }.distinct().take(12),
                matchedChannels = matchedChannels.map { it.trim() }.filter { it.isNotEmpty() }.distinct().take(12),
                source = source,
                updatedAt = System.currentTimeMillis()
            )
            val trimmed = if (current.size > 120) {
                current.entries
                    .sortedByDescending { it.value.updatedAt }
                    .take(120)
                    .associate { it.key to it.value }
            } else {
                current
            }
            prefs[Keys.AI_LEARNED_QUERIES] = encodeLearnedQueries(trimmed)
        }
    }

    suspend fun addCustomXmltvUrl(url: String) {
        val clean = url.trim()
        if (clean.isBlank()) return
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.CUSTOM_XMLTV_URLS]).toMutableList()
            if (list.none { it.equals(clean, ignoreCase = true) }) {
                list.add(clean)
                prefs[Keys.CUSTOM_XMLTV_URLS] = JSONArray(list).toString()
            }
        }
    }

    suspend fun removeCustomXmltvUrl(url: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeStringList(prefs[Keys.CUSTOM_XMLTV_URLS])
                .filterNot { it.equals(url, ignoreCase = true) }
            prefs[Keys.CUSTOM_XMLTV_URLS] = JSONArray(list).toString()
        }
    }

    suspend fun saveReminder(reminder: ShowReminder) {
        context.admxtvDataStore.edit { prefs ->
            val now = System.currentTimeMillis()
            val list = decodeReminders(prefs[Keys.SHOW_REMINDERS])
                .filter { it.endTimeMs > now && it.id != reminder.id }
                .toMutableList()
            list.add(reminder)
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(list.sortedBy { it.startTimeMs })
        }
    }

    suspend fun removeReminder(reminderId: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeReminders(prefs[Keys.SHOW_REMINDERS])
                .filterNot { it.id == reminderId }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(list)
        }
    }

    suspend fun markReminderTriggered(reminderId: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeReminders(prefs[Keys.SHOW_REMINDERS]).map { r ->
                if (r.id == reminderId) r.copy(triggered = true) else r
            }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(list)
        }
    }

    suspend fun markReminderAlertDismissed(reminderId: String) {
        context.admxtvDataStore.edit { prefs ->
            val list = decodeReminders(prefs[Keys.SHOW_REMINDERS]).map { r ->
                if (r.id == reminderId) r.copy(triggered = true, isAlertDismissed = true) else r
            }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(list)
        }
    }

    suspend fun toggleSubscribedNotifyChannel(channelKey: String): Boolean {
        val clean = channelKey.trim()
        if (clean.isBlank()) return false
        var enabled = false
        context.admxtvDataStore.edit { prefs ->
            val set = decodeStringList(prefs[Keys.SUBSCRIBED_NOTIFY_CHANNELS]).toMutableSet()
            enabled = if (set.contains(clean)) {
                set.remove(clean)
                false
            } else {
                set.add(clean)
                true
            }
            prefs[Keys.SUBSCRIBED_NOTIFY_CHANNELS] = JSONArray(set.toList()).toString()
        }
        return enabled
    }

    suspend fun mergeAutoRemindersForChannel(
        channelKey: String,
        newReminders: List<ShowReminder>
    ) {
        context.admxtvDataStore.edit { prefs ->
            val now = System.currentTimeMillis()
            val existing = decodeReminders(prefs[Keys.SHOW_REMINDERS]).filter { it.endTimeMs > now }
            val byId = existing.associateBy { it.id }.toMutableMap()
            newReminders.forEach { nr ->
                val prev = byId[nr.id]
                if (prev == null) {
                    byId[nr.id] = nr
                } else {
                    byId[nr.id] = prev.copy(
                        channelKey = channelKey,
                        channelLogo = nr.channelLogo.ifBlank { prev.channelLogo }
                    )
                }
            }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(byId.values.sortedBy { it.startTimeMs })
        }
    }

    suspend fun removeAutoRemindersForChannel(
        channelKey: String,
        streamUrl: String,
        channelId: String
    ): List<String> {
        val removedIds = mutableListOf<String>()
        context.admxtvDataStore.edit { prefs ->
            val current = decodeReminders(prefs[Keys.SHOW_REMINDERS])
            val kept = current.filter { r ->
                val belongsToChannel = (channelKey.isNotBlank() && r.channelKey == channelKey) ||
                    (streamUrl.isNotBlank() && r.streamUrl == streamUrl) ||
                    (channelId.isNotBlank() && r.channelId == channelId)
                if (r.isAutoChannelSub && belongsToChannel) {
                    removedIds.add(r.id)
                    false
                } else {
                    true
                }
            }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(kept)
        }
        return removedIds
    }

    suspend fun purgeUnsubscribedAutoReminders(subscribedKeys: Set<String>): List<String> {
        val removedIds = mutableListOf<String>()
        context.admxtvDataStore.edit { prefs ->
            val current = decodeReminders(prefs[Keys.SHOW_REMINDERS])
            val kept = current.filter { r ->
                val key = r.channelKey.ifBlank { r.streamUrl.ifBlank { r.channelId } }
                if (r.isAutoChannelSub && !subscribedKeys.contains(key)) {
                    removedIds.add(r.id)
                    false
                } else {
                    true
                }
            }
            prefs[Keys.SHOW_REMINDERS] = encodeReminders(kept)
        }
        return removedIds
    }

    suspend fun updateSettings(transform: (AppSettings) -> AppSettings) {
        context.admxtvDataStore.edit { prefs ->
            val current = AppSettings(
                autoPlay = prefs[Keys.AUTO_PLAY] ?: true,
                autoSkipOnError = prefs[Keys.AUTO_SKIP] ?: false,
                lowDataMode = prefs[Keys.LOW_DATA] ?: false,
                showWatermark = prefs[Keys.WATERMARK] ?: true,
                showClock = prefs[Keys.CLOCK] ?: false,
                parentalLockEnabled = prefs[Keys.LOCK_ENABLED] ?: false,
                parentalPin = prefs[Keys.LOCK_PIN] ?: "",
                previewPlacement = PreviewPlacement.fromKey(prefs[Keys.PREVIEW_PLACEMENT]),
                userGeminiApiKey = prefs[Keys.USER_GEMINI_KEY] ?: "",
                byokPromptDismissed = prefs[Keys.BYOK_PROMPT_DISMISSED] ?: false
            )
            val updated = transform(current)
            prefs[Keys.AUTO_PLAY] = updated.autoPlay
            prefs[Keys.AUTO_SKIP] = updated.autoSkipOnError
            prefs[Keys.LOW_DATA] = updated.lowDataMode
            prefs[Keys.WATERMARK] = updated.showWatermark
            prefs[Keys.CLOCK] = updated.showClock
            prefs[Keys.LOCK_ENABLED] = updated.parentalLockEnabled
            prefs[Keys.LOCK_PIN] = updated.parentalPin
            prefs[Keys.PREVIEW_PLACEMENT] = updated.previewPlacement.key
            if (updated.userGeminiApiKey.isBlank()) {
                prefs.remove(Keys.USER_GEMINI_KEY)
            } else {
                prefs[Keys.USER_GEMINI_KEY] = updated.userGeminiApiKey.trim()
            }
            prefs[Keys.BYOK_PROMPT_DISMISSED] = updated.byokPromptDismissed
        }
    }

    private fun decodeStringList(raw: String?): List<String> {
        if (raw.isNullOrBlank()) return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { arr.optString(it).takeIf { s -> s.isNotBlank() } }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun decodePlaylists(raw: String?): List<CustomPlaylist> {
        if (raw.isNullOrBlank()) return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { idx ->
                val obj = arr.getJSONObject(idx)
                CustomPlaylist(
                    id = obj.optString("id"),
                    name = obj.optString("name"),
                    url = obj.optString("url"),
                    imageUrl = obj.optString("imageUrl")
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun encodePlaylists(list: List<CustomPlaylist>): String {
        val arr = JSONArray()
        list.forEach { pl ->
            arr.put(
                JSONObject()
                    .put("id", pl.id)
                    .put("name", pl.name)
                    .put("url", pl.url)
                    .put("imageUrl", pl.imageUrl)
            )
        }
        return arr.toString()
    }

    private fun decodeLearnedQueries(raw: String?): Map<String, LearnedAiQueryEntry> {
        if (raw.isNullOrBlank()) return emptyMap()
        return try {
            val root = JSONObject(raw)
            buildMap {
                root.keys().forEach { q ->
                    val entryObj = root.optJSONObject(q) ?: return@forEach
                    val kwsArr = entryObj.optJSONArray("keywords")
                    val chArr = entryObj.optJSONArray("channels")
                    val kws = buildList {
                        if (kwsArr != null) {
                            for (i in 0 until kwsArr.length()) {
                                kwsArr.optString(i).trim().takeIf { it.isNotEmpty() }?.let(::add)
                            }
                        }
                    }
                    val chs = buildList {
                        if (chArr != null) {
                            for (i in 0 until chArr.length()) {
                                chArr.optString(i).trim().takeIf { it.isNotEmpty() }?.let(::add)
                            }
                        }
                    }
                    if (chs.isNotEmpty()) {
                        put(
                            q,
                            LearnedAiQueryEntry(
                                normalizedQuery = q,
                                keywords = kws,
                                matchedChannels = chs,
                                source = entryObj.optString("source", "local"),
                                updatedAt = entryObj.optLong("updatedAt", 0L)
                            )
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyMap()
        }
    }

    private fun encodeLearnedQueries(map: Map<String, LearnedAiQueryEntry>): String {
        val root = JSONObject()
        map.forEach { (q, entry) ->
            val obj = JSONObject()
                .put("keywords", JSONArray(entry.keywords))
                .put("channels", JSONArray(entry.matchedChannels))
                .put("source", entry.source)
                .put("updatedAt", entry.updatedAt)
            root.put(q, obj)
        }
        return root.toString()
    }

    private fun decodeReminders(raw: String?): List<ShowReminder> {
        if (raw.isNullOrBlank()) return emptyList()
        return try {
            val arr = JSONArray(raw)
            val now = System.currentTimeMillis()
            (0 until arr.length()).mapNotNull { idx ->
                val obj = arr.optJSONObject(idx) ?: return@mapNotNull null
                val endMs = obj.optLong("endTimeMs", 0L)
                if (endMs <= now - 3_600_000L) return@mapNotNull null
                ShowReminder(
                    id = obj.optString("id"),
                    channelId = obj.optString("channelId"),
                    channelName = obj.optString("channelName"),
                    channelLogo = obj.optString("channelLogo"),
                    streamUrl = obj.optString("streamUrl"),
                    programTitle = obj.optString("programTitle"),
                    startTimeMs = obj.optLong("startTimeMs", 0L),
                    endTimeMs = endMs,
                    notifyAtMs = obj.optLong("notifyAtMs", 0L),
                    triggered = obj.optBoolean("triggered", false),
                    channelKey = obj.optString("channelKey", ""),
                    isAutoChannelSub = obj.optBoolean("isAutoChannelSub", false),
                    isAlertDismissed = obj.optBoolean("isAlertDismissed", false)
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun encodeReminders(list: List<ShowReminder>): String {
        val arr = JSONArray()
        list.forEach { r ->
            arr.put(
                JSONObject()
                    .put("id", r.id)
                    .put("channelId", r.channelId)
                    .put("channelName", r.channelName)
                    .put("channelLogo", r.channelLogo)
                    .put("streamUrl", r.streamUrl)
                    .put("programTitle", r.programTitle)
                    .put("startTimeMs", r.startTimeMs)
                    .put("endTimeMs", r.endTimeMs)
                    .put("notifyAtMs", r.notifyAtMs)
                    .put("triggered", r.triggered)
                    .put("channelKey", r.channelKey)
                    .put("isAutoChannelSub", r.isAutoChannelSub)
                    .put("isAlertDismissed", r.isAlertDismissed)
            )
        }
        return arr.toString()
    }
}
