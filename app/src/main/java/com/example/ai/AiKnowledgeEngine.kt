package com.example.ai

import com.example.model.Channel
import com.example.model.LearnedAiQueryEntry
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import java.security.MessageDigest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.tasks.await
import org.json.JSONArray
import org.json.JSONObject

data class AiKnowledgeSnapshot(
    val synonyms: Map<String, List<String>> = emptyMap(),
    val groupKeywords: Map<String, List<String>> = emptyMap(),
    val learnedQueries: Map<String, LearnedAiQueryEntry> = emptyMap()
)

object AiKnowledgeEngine {

    private val stopWords = setOf(
        "tv", "channel", "channels", "watch", "show", "stream", "best",
        "me", "the", "for", "of", "in", "on", "and", "find", "i", "want", "to", "play"
    )

    private val builtinSynonyms: Map<String, List<String>> = mapOf(
        "cricket" to listOf("sports", "tsports", "t sports", "star sports", "sony", "ptv", "ten", "willow", "gazi", "gtv", "match"),
        "football" to listOf("sports", "soccer", "espn", "bein", "sony", "star sports", "premier", "match"),
        "soccer" to listOf("football", "sports", "bein", "espn"),
        "ipl" to listOf("cricket", "star sports", "tsports", "willow", "t sports"),
        "bbl" to listOf("cricket", "fox", "tsports"),
        "worldcup" to listOf("cricket", "football", "sports"),
        "bangla" to listOf("bangladesh", "bd", "somoy", "jamuna", "ekattor", "independent", "ntv", "atn", "channel i", "dbc", "maasranga", "rtv", "boishakhi", "zee bangla", "star jalsha"),
        "bengali" to listOf("bangla", "bangladesh", "bd", "jalsha", "zee bangla"),
        "hindi" to listOf("india", "zee", "star", "sony", "colors", "aaj tak", "ndtv", "abp", "bollywood"),
        "bollywood" to listOf("hindi", "cinema", "movies", "zee cinema", "sony max", "b4u", "filmy"),
        "news" to listOf("cnn", "bbc", "al jazeera", "somoy", "jamuna", "ekattor", "independent", "dbc", "ndtv", "aaj tak", "reuters", "sky news", "bloomberg"),
        "cartoon" to listOf("kids", "nick", "cartoon network", "disney", "pogo", "sonic", "hungama", "chhota", "doraemon", "anime"),
        "kids" to listOf("cartoon", "nick", "disney", "pogo", "sonic", "baby", "junior"),
        "anime" to listOf("kids", "cartoon", "animax", "toon"),
        "movie" to listOf("movies", "cinema", "film", "vod", "action", "hollywood", "bollywood", "hbo"),
        "movies" to listOf("movie", "cinema", "film", "vod", "action", "hbo", "star gold", "zee cinema"),
        "film" to listOf("movie", "movies", "cinema", "vod"),
        "music" to listOf("mtv", "9xm", "mastiii", "b4u music", "vh1", "songs", "gaan"),
        "documentary" to listOf("discovery", "national geographic", "nat geo", "animal planet", "history", "science", "bbc earth"),
        "science" to listOf("discovery", "nat geo", "national geographic", "history"),
        "islam" to listOf("islamic", "quran", "madina", "makkah", "peace", "huda", "deen"),
        "islamic" to listOf("quran", "madina", "makkah", "peace", "islam"),
        "arabic" to listOf("aljazeera", "al jazeera", "mbc", "rotana", "quran", "dubai"),
        "urdu" to listOf("pakistan", "ary", "geo", "hum", "ptv", "samaa"),
        "english" to listOf("bbc", "cnn", "hbo", "fox", "nbc", "cbs", "discovery", "sky")
    )

    fun parseKnowledgeJson(raw: String?): AiKnowledgeSnapshot {
        if (raw.isNullOrBlank()) return AiKnowledgeSnapshot()
        return try {
            val root = JSONObject(raw)
            val synObj = root.optJSONObject("synonyms")
            val synonyms = buildMap<String, List<String>> {
                synObj?.keys()?.forEach { key ->
                    val arr = synObj.optJSONArray(key) ?: return@forEach
                    val vals = (0 until arr.length())
                        .mapNotNull { arr.optString(it).trim().lowercase().takeIf { s -> s.isNotEmpty() } }
                    if (vals.isNotEmpty()) put(key.lowercase(), vals)
                }
            }

            val groupObj = root.optJSONObject("groupKeywords")
            val groupKeywords = buildMap<String, List<String>> {
                groupObj?.keys()?.forEach { key ->
                    val arr = groupObj.optJSONArray(key) ?: return@forEach
                    val vals = (0 until arr.length())
                        .mapNotNull { arr.optString(it).trim().lowercase().takeIf { s -> s.isNotEmpty() } }
                    if (vals.isNotEmpty()) put(key.lowercase(), vals)
                }
            }

            val learnedObj = root.optJSONObject("learnedQueries")
            val learnedQueries = buildMap<String, LearnedAiQueryEntry> {
                learnedObj?.keys()?.forEach { q ->
                    val entry = learnedObj.optJSONObject(q) ?: return@forEach
                    val kwArr = entry.optJSONArray("keywords")
                    val chArr = entry.optJSONArray("channels")
                    val keywords = buildList {
                        if (kwArr != null) {
                            for (i in 0 until kwArr.length()) {
                                kwArr.optString(i).trim().lowercase().takeIf { it.isNotEmpty() }?.let(::add)
                            }
                        }
                    }
                    val channels = buildList {
                        if (chArr != null) {
                            for (i in 0 until chArr.length()) {
                                chArr.optString(i).trim().takeIf { it.isNotEmpty() }?.let(::add)
                            }
                        }
                    }
                    if (channels.isNotEmpty()) {
                        put(
                            q.lowercase(),
                            LearnedAiQueryEntry(
                                normalizedQuery = q.lowercase(),
                                keywords = keywords,
                                matchedChannels = channels,
                                source = entry.optString("source", "global"),
                                updatedAt = entry.optLong("updatedAt", 0L)
                            )
                        )
                    }
                }
            }

            AiKnowledgeSnapshot(
                synonyms = synonyms,
                groupKeywords = groupKeywords,
                learnedQueries = learnedQueries
            )
        } catch (_: Exception) {
            AiKnowledgeSnapshot()
        }
    }

    fun tokenizeQuery(rawQuery: String): List<String> {
        return rawQuery.lowercase()
            .replace(Regex("[^a-z0-9\\u0980-\\u09ff]+"), " ")
            .trim()
            .split(Regex("\\s+"))
            .filter { it.length >= 2 && !stopWords.contains(it) }
    }

    fun resolveChannelsByNames(names: List<String>, catalog: List<Channel>, maxCount: Int = 12): List<Channel> {
        if (names.isEmpty() || catalog.isEmpty()) return emptyList()
        val byLower = catalog.associateBy { it.name.lowercase() }
        val resolved = linkedMapOf<String, Channel>()
        for (rawName in names) {
            val clean = rawName.trim()
            if (clean.isEmpty()) continue
            val hit = byLower[clean.lowercase()]
                ?: catalog.firstOrNull {
                    it.name.contains(clean, ignoreCase = true) ||
                        clean.contains(it.name, ignoreCase = true)
                }
            if (hit != null) {
                resolved.putIfAbsent("${hit.name}_${hit.streamUrl}", hit)
                if (resolved.size >= maxCount) break
            }
        }
        return resolved.values.toList()
    }

    fun searchLocalAndGlobal(
        rawQuery: String,
        catalog: List<Channel>,
        localLearned: Map<String, LearnedAiQueryEntry>,
        globalKnowledge: AiKnowledgeSnapshot
    ): AiChannelSearchResult? {
        if (catalog.isEmpty()) return null
        val norm = rawQuery.trim().lowercase()
        if (norm.isEmpty()) return null

        // 1. Check on-device learned query cache (0 credits)
        val localHit = findLearnedEntry(norm, localLearned)
        if (localHit != null) {
            val resolved = resolveChannelsByNames(localHit.matchedChannels, catalog)
            if (resolved.isNotEmpty()) {
                return AiChannelSearchResult(
                    summary = "Instant AI cache match for \"$rawQuery\"",
                    matchedNames = resolved.map { it.name },
                    keywords = localHit.keywords,
                    sourceBadge = "Local AI Cache",
                    sourceKey = "local_cache"
                )
            }
        }

        // 2. Check global GitHub Knowledge Base (0 credits)
        val globalHit = findLearnedEntry(norm, globalKnowledge.learnedQueries)
        if (globalHit != null) {
            val resolved = resolveChannelsByNames(globalHit.matchedChannels, catalog)
            if (resolved.isNotEmpty()) {
                return AiChannelSearchResult(
                    summary = "Matched from Global AI Index for \"$rawQuery\"",
                    matchedNames = resolved.map { it.name },
                    keywords = globalHit.keywords,
                    sourceBadge = "Global Knowledge",
                    sourceKey = "global_knowledge"
                )
            }
        }

        // 3. Synonym + intent token semantic scoring across catalog (0 credits)
        val tokens = tokenizeQuery(rawQuery)
        if (tokens.isEmpty()) return null

        val expandedTerms = linkedSetOf<String>()
        tokens.forEach { t ->
            expandedTerms.add(t)
            builtinSynonyms[t]?.forEach { expandedTerms.add(it) }
            globalKnowledge.synonyms[t]?.forEach { expandedTerms.add(it) }
        }

        val scored = catalog.mapNotNull { ch ->
            val nameLower = ch.name.lowercase()
            val groupLower = ch.group.lowercase()
            var score = 0f

            if (nameLower == norm) score += 20f
            else if (nameLower.contains(norm)) score += 11f
            if (groupLower.contains(norm)) score += 6f

            for (tok in tokens) {
                if (nameLower.contains(tok)) score += 5f
                if (groupLower.contains(tok)) score += 3.5f
                if (tok == "movie" || tok == "movies" || tok == "film") {
                    if (ch.isMovie) score += 3f
                }
                if (tok == "live" && ch.isLive && !ch.isMovie) {
                    score += 1.5f
                }
            }

            for (exp in expandedTerms) {
                if (exp in tokens) continue
                if (nameLower.contains(exp)) score += 2.6f
                if (groupLower.contains(exp)) score += 2.0f
            }

            val groupTags = globalKnowledge.groupKeywords[groupLower].orEmpty()
            for (tag in groupTags) {
                if (tag in tokens || tag in expandedTerms) {
                    score += 2.5f
                }
            }

            if (score >= 4.0f) ch to score else null
        }.sortedByDescending { it.second }
            .distinctBy { "${it.first.name}_${it.first.streamUrl}" }
            .take(12)

        if (scored.isEmpty()) return null

        val topChannels = scored.map { it.first }
        return AiChannelSearchResult(
            summary = "Smart local match: ${topChannels.size} channels for \"$rawQuery\"",
            matchedNames = topChannels.map { it.name },
            keywords = expandedTerms.take(8).toList(),
            sourceBadge = "Local Smart",
            sourceKey = "local"
        )
    }

    private fun findLearnedEntry(
        normalizedQuery: String,
        entries: Map<String, LearnedAiQueryEntry>
    ): LearnedAiQueryEntry? {
        entries[normalizedQuery]?.let { return it }
        val qTokens = tokenizeQuery(normalizedQuery).toSet()
        if (qTokens.isEmpty()) return null
        return entries.entries.firstOrNull { (key, entry) ->
            key.length >= 3 && (
                key.contains(normalizedQuery) ||
                    normalizedQuery.contains(key) ||
                    (qTokens.isNotEmpty() && qTokens.all { tok ->
                        entry.keywords.contains(tok) || key.contains(tok)
                    })
                )
        }?.value
    }

    fun sha256Hex(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    suspend fun recordDiscoveryToFirestore(
        db: FirebaseFirestore?,
        rawQuery: String,
        keywords: List<String>,
        matchedNames: List<String>,
        source: String
    ) {
        val firestore = db ?: return
        val displayQuery = rawQuery.trim().take(100)
        val normalizedQuery = displayQuery.lowercase()
        if (normalizedQuery.length < 2 || matchedNames.isEmpty()) return

        val cleanKeywords = keywords
            .map { it.trim().lowercase() }
            .filter { it.length in 2..40 }
            .distinct()
            .ifEmpty { tokenizeQuery(normalizedQuery).take(6) }
            .ifEmpty { listOf(normalizedQuery.take(32)) }
            .take(12)

        val cleanChannels = matchedNames
            .map { it.trim() }
            .filter { it.isNotEmpty() && it.length <= 140 }
            .distinct()
            .take(12)
        if (cleanChannels.isEmpty()) return

        val allowedSource = when (source) {
            "byok", "firebase_ai", "chrome_ai" -> source
            else -> "byok"
        }

        val poolId = "q_${sha256Hex(normalizedQuery).take(32)}"
        try {
            val poolRef = firestore.collection("ai_knowledge_pool").document(poolId)
            val snap = runCatching { poolRef.get().await() }.getOrNull()
            if (snap != null && snap.exists()) {
                val curHits = (snap.getLong("hits") ?: 1L).coerceAtLeast(1L)
                poolRef.update(
                    mapOf(
                        "displayQuery" to displayQuery,
                        "intentKeywords" to cleanKeywords,
                        "matchedChannels" to cleanChannels,
                        "source" to allowedSource,
                        "hits" to (curHits + 1L),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                poolRef.set(
                    mapOf(
                        "normalizedQuery" to normalizedQuery,
                        "displayQuery" to displayQuery,
                        "intentKeywords" to cleanKeywords,
                        "matchedChannels" to cleanChannels,
                        "source" to allowedSource,
                        "hits" to 1L,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            val indexRef = firestore.collection("ai_knowledge_index").document("latest")
            val idxSnap = runCatching { indexRef.get().await() }.getOrNull()
            val existingArr = mutableListOf<JSONObject>()
            val existingRaw = idxSnap?.getString("entriesJson")
            if (!existingRaw.isNullOrBlank()) {
                runCatching {
                    val arr = JSONArray(existingRaw)
                    for (i in 0 until arr.length()) {
                        arr.optJSONObject(i)?.let { existingArr.add(it) }
                    }
                }
            }
            val nextEntry = JSONObject()
                .put("q", normalizedQuery)
                .put("kw", JSONArray(cleanKeywords.take(8)))
                .put("ch", JSONArray(cleanChannels.take(8)))
                .put("src", allowedSource)
                .put("ts", System.currentTimeMillis())

            val merged = mutableListOf(nextEntry)
            existingArr.filterTo(merged) { it.optString("q") != normalizedQuery }
            var capped = merged.take(40)
            var serialized = JSONArray(capped).toString()
            while (serialized.length > 23_500 && capped.size > 1) {
                capped = capped.dropLast(1)
                serialized = JSONArray(capped).toString()
            }
            indexRef.set(
                mapOf(
                    "entriesJson" to serialized,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        } catch (ce: CancellationException) {
            throw ce
        } catch (_: Exception) {
            // Non-fatal: global knowledge pool sync never blocks user playback or search
        }
    }
}
