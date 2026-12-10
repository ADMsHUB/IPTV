package com.example.data

import android.net.Uri
import android.util.Log
import android.util.Xml
import com.example.model.Channel
import com.example.model.EpgProgram
import com.example.model.EpgSource
import com.example.model.EpgSourceOrigin
import java.io.BufferedInputStream
import java.io.InputStream
import java.io.InputStreamReader
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import java.util.zip.GZIPInputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.xmlpull.v1.XmlPullParser

private const val TAG = "XmltvRepository"
private const val PAST_WINDOW_MS = 2 * 60 * 60 * 1000L
private const val FUTURE_WINDOW_MS = 24 * 60 * 60 * 1000L

data class XmltvLoadResult(
    val programsByChannelKey: Map<String, List<EpgProgram>>,
    val sources: List<EpgSource>
)

class XmltvRepository {

    companion object {
        val DEFAULT_PUBLIC_EPG_SOURCES: List<EpgSource> = listOf(
            EpgSource(
                id = "pub_in1",
                label = "South Asia & India Public EPG",
                url = "https://epgshare01.online/epgshare01/epg_ripper_IN1.xml.gz",
                origin = EpgSourceOrigin.PUBLIC_EPG
            ),
            EpgSource(
                id = "pub_pk1",
                label = "Regional Sports & PK Public EPG",
                url = "https://epgshare01.online/epgshare01/epg_ripper_PK1.xml.gz",
                origin = EpgSourceOrigin.PUBLIC_EPG
            ),
            EpgSource(
                id = "pub_us_sports",
                label = "US Sports Public EPG",
                url = "https://epgshare01.online/epgshare01/epg_ripper_US_SPORTS1.xml.gz",
                origin = EpgSourceOrigin.PUBLIC_EPG
            ),
            EpgSource(
                id = "pub_uk1",
                label = "UK & Global Sports Public EPG",
                url = "https://epgshare01.online/epgshare01/epg_ripper_UK1.xml.gz",
                origin = EpgSourceOrigin.PUBLIC_EPG
            )
        )

        private val SUFFIX_NOISE_REGEX = Regex(
            """\b(hd|fhd|uhd|4k|sd|tv|live|channel|bd|bangla|english|uk|us|usa|in|pk)\b""",
            RegexOption.IGNORE_CASE
        )
        private val NON_ALNUM_REGEX = Regex("""[^a-z0-9]+""")

        fun channelMatchKey(channel: Channel): String {
            return channel.streamUrl.ifBlank { channel.id }
        }

        fun normalizeChannelMatchName(raw: String): String {
            val lower = raw.lowercase(Locale.US)
                .replace("&amp;", "and")
                .replace("&", "and")
                .replace(Regex("""\[.*?\]|\(.*?\)"""), " ")
            val stripped = SUFFIX_NOISE_REGEX.replace(lower, " ")
            val compact = NON_ALNUM_REGEX.replace(stripped, "")
            return compact.ifBlank { NON_ALNUM_REGEX.replace(lower, "") }
        }

        fun parseXmltvTimestampMs(raw: String?): Long? {
            val s = raw?.trim().orEmpty()
            if (s.length < 12) return null

            // Standard XMLTV: 20261209183000 +0600 or 20261209183000
            val m = Regex("""^(\d{12,14})(?:\s*([+-]\d{4}|[+-]\d{2}:\d{2}|Z))?$""").find(s)
            if (m != null) {
                val digits = m.groupValues[1].padEnd(14, '0').take(14)
                val tzRaw = m.groupValues[2].trim()
                val sdf = SimpleDateFormat("yyyyMMddHHmmss", Locale.US)
                sdf.timeZone = when {
                    tzRaw.isEmpty() || tzRaw == "Z" -> TimeZone.getTimeZone("UTC")
                    tzRaw.contains(":") -> TimeZone.getTimeZone("GMT$tzRaw")
                    else -> TimeZone.getTimeZone("GMT$tzRaw")
                }
                return runCatching { sdf.parse(digits)?.time }.getOrNull()
            }

            // ISO-8601 fallback
            val isoPatterns = listOf(
                "yyyy-MM-dd'T'HH:mm:ssXXX",
                "yyyy-MM-dd'T'HH:mm:ss'Z'",
                "yyyy-MM-dd HH:mm:ss"
            )
            for (pattern in isoPatterns) {
                val sdf = SimpleDateFormat(pattern, Locale.US)
                if (pattern.endsWith("'Z'") || !pattern.contains("X")) {
                    sdf.timeZone = TimeZone.getTimeZone("UTC")
                }
                val parsed = runCatching { sdf.parse(s)?.time }.getOrNull()
                if (parsed != null) return parsed
            }
            return null
        }
    }

    private val okHttp = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(24, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    suspend fun loadEpgForCatalog(
        catalog: List<Channel>,
        playlistHeaderUrls: List<String>,
        customUrls: List<String>,
        nowMs: Long = System.currentTimeMillis()
    ): XmltvLoadResult = withContext(Dispatchers.IO) {
        val liveCatalog = catalog.filter { !it.isMovie }
        if (liveCatalog.isEmpty()) {
            val initialSources = buildSourceList(playlistHeaderUrls, customUrls)
            return@withContext XmltvLoadResult(emptyMap(), initialSources)
        }

        val lookupIndex = buildCatalogLookupIndex(liveCatalog)
        val sources = buildSourceList(playlistHeaderUrls, customUrls)

        val mergedPrograms = mutableMapOf<String, MutableList<EpgProgram>>()
        val updatedSources = coroutineScope {
            sources.map { source ->
                async {
                    fetchAndParseSource(
                        source = source,
                        lookupIndex = lookupIndex,
                        windowStartMs = nowMs - PAST_WINDOW_MS,
                        windowEndMs = nowMs + FUTURE_WINDOW_MS
                    )
                }
            }.awaitAll()
        }

        val finalSources = updatedSources.map { (updatedSource, programs) ->
            programs.forEach { (chKey, list) ->
                val bucket = mergedPrograms.getOrPut(chKey) { mutableListOf() }
                bucket.addAll(list)
            }
            updatedSource
        }

        val normalizedPrograms = mergedPrograms.mapValues { (_, list) ->
            list.distinctBy { "${it.startTimeMs}_${it.title.lowercase(Locale.US)}" }
                .sortedBy { it.startTimeMs }
        }

        XmltvLoadResult(
            programsByChannelKey = normalizedPrograms,
            sources = finalSources
        )
    }

    private fun buildSourceList(
        playlistHeaderUrls: List<String>,
        customUrls: List<String>
    ): List<EpgSource> {
        val seenUrls = LinkedHashSet<String>()
        val result = mutableListOf<EpgSource>()

        customUrls.forEachIndexed { idx, rawUrl ->
            val url = rawUrl.trim()
            if (url.isNotBlank() && seenUrls.add(url)) {
                result.add(
                    EpgSource(
                        id = "custom_$idx",
                        label = extractHostLabel(url, "Custom XMLTV ${idx + 1}"),
                        url = url,
                        origin = EpgSourceOrigin.CUSTOM
                    )
                )
            }
        }

        playlistHeaderUrls.forEachIndexed { idx, rawUrl ->
            val url = rawUrl.trim()
            if (url.isNotBlank() && seenUrls.add(url)) {
                result.add(
                    EpgSource(
                        id = "playlist_$idx",
                        label = extractHostLabel(url, "Playlist EPG ${idx + 1}"),
                        url = url,
                        origin = EpgSourceOrigin.PLAYLIST_HEADER
                    )
                )
            }
        }

        DEFAULT_PUBLIC_EPG_SOURCES.forEach { pub ->
            if (seenUrls.add(pub.url)) {
                result.add(pub)
            }
        }
        return result
    }

    private fun extractHostLabel(url: String, fallback: String): String {
        val host = runCatching { Uri.parse(url).host }.getOrNull()?.takeIf { it.isNotBlank() }
        return if (host != null) "$fallback ($host)" else fallback
    }

    private data class CatalogLookupIndex(
        val byExactTvgId: Map<String, List<String>>,
        val byNormalizedName: Map<String, List<String>>
    )

    private fun buildCatalogLookupIndex(catalog: List<Channel>): CatalogLookupIndex {
        val exactIdMap = mutableMapOf<String, MutableList<String>>()
        val normNameMap = mutableMapOf<String, MutableList<String>>()

        catalog.forEach { ch ->
            val key = channelMatchKey(ch)
            if (ch.tvgId.isNotBlank()) {
                exactIdMap.getOrPut(ch.tvgId.trim().lowercase(Locale.US)) { mutableListOf() }.add(key)
                val normId = normalizeChannelMatchName(ch.tvgId)
                if (normId.length >= 2) {
                    normNameMap.getOrPut(normId) { mutableListOf() }.add(key)
                }
            }
            if (ch.tvgName.isNotBlank()) {
                val normTvgName = normalizeChannelMatchName(ch.tvgName)
                if (normTvgName.length >= 2) {
                    normNameMap.getOrPut(normTvgName) { mutableListOf() }.add(key)
                }
            }
            val normName = normalizeChannelMatchName(ch.name)
            if (normName.length >= 2) {
                normNameMap.getOrPut(normName) { mutableListOf() }.add(key)
            }
        }
        return CatalogLookupIndex(
            byExactTvgId = exactIdMap.mapValues { it.value.distinct() },
            byNormalizedName = normNameMap.mapValues { it.value.distinct() }
        )
    }

    private fun fetchAndParseSource(
        source: EpgSource,
        lookupIndex: CatalogLookupIndex,
        windowStartMs: Long,
        windowEndMs: Long
    ): Pair<EpgSource, Map<String, List<EpgProgram>>> {
        val now = System.currentTimeMillis()
        val parsed = tryOpenAndParse(source.url, lookupIndex, windowStartMs, windowEndMs)
            ?: tryOpenAndParse("${M3uRepository.PROXY_URL}?url=${Uri.encode(source.url)}", lookupIndex, windowStartMs, windowEndMs)

        return if (parsed != null) {
            source.copy(
                matchedChannelCount = parsed.size,
                lastSyncedAtMs = now,
                statusText = if (parsed.isEmpty()) "Synced (0 catalog matches)" else "${parsed.size} channels matched",
                isError = false
            ) to parsed
        } else {
            source.copy(
                matchedChannelCount = 0,
                lastSyncedAtMs = now,
                statusText = "Unavailable",
                isError = true
            ) to emptyMap()
        }
    }

    private fun tryOpenAndParse(
        url: String,
        lookupIndex: CatalogLookupIndex,
        windowStartMs: Long,
        windowEndMs: Long
    ): Map<String, List<EpgProgram>>? {
        return try {
            val req = Request.Builder()
                .url(url)
                .header(
                    "User-Agent",
                    "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
                )
                .build()
            okHttp.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return null
                val body = res.body ?: return null
                val buffered = BufferedInputStream(body.byteStream(), 16 * 1024)
                val isGzip = isGzipStream(buffered) ||
                    url.lowercase(Locale.US).contains(".gz") &&
                    (res.header("Content-Type")?.contains("xml", ignoreCase = true) != true)
                val stream: InputStream = if (isGzip) {
                    runCatching { GZIPInputStream(buffered) }.getOrElse { return null }
                } else {
                    buffered
                }
                parseXmltvStream(stream, lookupIndex, windowStartMs, windowEndMs)
            }
        } catch (e: Exception) {
            Log.w(TAG, "XMLTV load failed for $url: ${e.message}")
            null
        }
    }

    private fun isGzipStream(stream: BufferedInputStream): Boolean {
        stream.mark(4)
        val b0 = stream.read()
        val b1 = stream.read()
        stream.reset()
        return b0 == 0x1F && b1 == 0x8B
    }

    fun parseXmltvStream(
        inputStream: InputStream,
        catalog: List<Channel>,
        windowStartMs: Long,
        windowEndMs: Long
    ): Map<String, List<EpgProgram>> {
        val index = buildCatalogLookupIndex(catalog.filter { !it.isMovie })
        return parseXmltvStream(inputStream, index, windowStartMs, windowEndMs)
    }

    private fun parseXmltvStream(
        inputStream: InputStream,
        lookupIndex: CatalogLookupIndex,
        windowStartMs: Long,
        windowEndMs: Long
    ): Map<String, List<EpgProgram>> {
        val result = mutableMapOf<String, MutableList<EpgProgram>>()
        val xmltvIdToCatalogKeys = mutableMapOf<String, MutableSet<String>>()

        val parser = Xml.newPullParser()
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
        parser.setInput(InputStreamReader(inputStream, Charsets.UTF_8))

        var currentTag: String? = null
        var inChannel = false
        var currentXmltvChannelId = ""
        var inProgramme = false
        var progXmltvChannel = ""
        var progStartMs: Long? = null
        var progEndMs: Long? = null
        var progTitle = ""
        var progSubtitle = ""
        var progDesc = ""
        var progCategory = ""
        var progCounter = 0

        var eventType = parser.eventType
        while (eventType != XmlPullParser.END_DOCUMENT) {
            when (eventType) {
                XmlPullParser.START_TAG -> {
                    val tag = parser.name?.lowercase(Locale.US).orEmpty()
                    currentTag = tag
                    when (tag) {
                        "channel" -> {
                            inChannel = true
                            currentXmltvChannelId = parser.getAttributeValue(null, "id")?.trim().orEmpty()
                            if (currentXmltvChannelId.isNotEmpty()) {
                                resolveCatalogKeys(currentXmltvChannelId, lookupIndex).forEach { catKey ->
                                    xmltvIdToCatalogKeys.getOrPut(currentXmltvChannelId.lowercase(Locale.US)) { mutableSetOf() }
                                        .add(catKey)
                                }
                            }
                        }
                        "programme" -> {
                            inProgramme = true
                            progXmltvChannel = parser.getAttributeValue(null, "channel")?.trim().orEmpty()
                            progStartMs = parseXmltvTimestampMs(parser.getAttributeValue(null, "start"))
                            progEndMs = parseXmltvTimestampMs(parser.getAttributeValue(null, "stop"))
                            progTitle = ""
                            progSubtitle = ""
                            progDesc = ""
                            progCategory = ""
                        }
                    }
                }
                XmlPullParser.TEXT -> {
                    val txt = parser.text?.trim().orEmpty()
                    if (txt.isNotEmpty()) {
                        if (inChannel && currentTag == "display-name" && currentXmltvChannelId.isNotEmpty()) {
                            val norm = normalizeChannelMatchName(txt)
                            lookupIndex.byNormalizedName[norm]?.forEach { catKey ->
                                xmltvIdToCatalogKeys.getOrPut(currentXmltvChannelId.lowercase(Locale.US)) { mutableSetOf() }
                                    .add(catKey)
                            }
                        } else if (inProgramme) {
                            when (currentTag) {
                                "title" -> if (progTitle.isEmpty()) progTitle = txt
                                "sub-title" -> if (progSubtitle.isEmpty()) progSubtitle = txt
                                "desc" -> if (progDesc.isEmpty()) progDesc = txt
                                "category" -> if (progCategory.isEmpty()) progCategory = txt
                            }
                        }
                    }
                }
                XmlPullParser.END_TAG -> {
                    val tag = parser.name?.lowercase(Locale.US).orEmpty()
                    if (tag == "channel") {
                        inChannel = false
                        currentXmltvChannelId = ""
                    } else if (tag == "programme") {
                        val sMs = progStartMs
                        val eMs = progEndMs ?: sMs?.plus(30 * 60 * 1000L)
                        if (inProgramme && progXmltvChannel.isNotEmpty() && sMs != null && eMs != null && eMs > sMs && progTitle.isNotBlank()) {
                            if (eMs >= windowStartMs && sMs <= windowEndMs) {
                                val mappedKeys = xmltvIdToCatalogKeys[progXmltvChannel.lowercase(Locale.US)]
                                    ?.takeIf { it.isNotEmpty() }
                                    ?: resolveCatalogKeys(progXmltvChannel, lookupIndex)
                                if (mappedKeys.isNotEmpty()) {
                                    progCounter++
                                    mappedKeys.forEach { catKey ->
                                        val prog = EpgProgram(
                                            id = "${catKey.hashCode()}_${sMs}_$progCounter",
                                            channelKey = catKey,
                                            title = progTitle,
                                            subtitle = progSubtitle,
                                            description = progDesc,
                                            category = progCategory,
                                            startTimeMs = sMs,
                                            endTimeMs = eMs
                                        )
                                        result.getOrPut(catKey) { mutableListOf() }.add(prog)
                                    }
                                }
                            }
                        }
                        inProgramme = false
                        progXmltvChannel = ""
                        progStartMs = null
                        progEndMs = null
                    }
                    currentTag = null
                }
            }
            eventType = parser.next()
        }
        return result
    }

    private fun resolveCatalogKeys(rawXmltvChannel: String, lookupIndex: CatalogLookupIndex): Set<String> {
        val exact = lookupIndex.byExactTvgId[rawXmltvChannel.trim().lowercase(Locale.US)]
        if (!exact.isNullOrEmpty()) return exact.toSet()
        val norm = normalizeChannelMatchName(rawXmltvChannel)
        if (norm.length >= 2) {
            val byName = lookupIndex.byNormalizedName[norm]
            if (!byName.isNullOrEmpty()) return byName.toSet()
        }
        return emptySet()
    }
}
