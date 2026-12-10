package com.example.data

import android.net.Uri
import android.util.Log
import com.example.model.Channel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.Locale
import java.util.concurrent.TimeUnit

private const val TAG = "M3uRepository"

class M3uRepository {
    companion object {
        const val LIVE_SPORTS_URL =
            "https://gist.githubusercontent.com/albatr0ssss/3cff7a26be49b1d352c15f615067e7cd/raw/tapmad_bd.m3u"
        const val MAIN_URL =
            "https://raw.githubusercontent.com/abusaeeidx/Mrgify-BDIX-IPTV/refs/heads/main/playlist.m3u"
        const val MOVIES_URL =
            "https://raw.githubusercontent.com/abusaeeidx/IPTV-Scraper-Zilla/main/combined-playlist.m3u"
        const val PROXY_URL = "https://white-meadow-5b0f.sksuruj345.workers.dev"
        private const val TMDB_KEY = "88649105198c3eecb4d2d6091d7ce972"
        private const val TMDB_IMG = "https://image.tmdb.org/t/p/w500"
        const val DEFAULT_CHANNEL_LOGO = "https://cdn-icons-png.flaticon.com/512/2534/2534402.png"
        const val DEFAULT_MOVIE_POSTER = "https://cdn-icons-png.flaticon.com/512/3163/3163478.png"
    }

    private val _discoveredEpgUrls = MutableStateFlow<List<String>>(emptyList())
    val discoveredEpgUrls: StateFlow<List<String>> = _discoveredEpgUrls.asStateFlow()

    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(18, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    suspend fun loadCorePlaylists(): Pair<List<Channel>, List<Channel>> = coroutineScope {
        val liveDeferred = async { fetchAndParse(LIVE_SPORTS_URL, isLive = true, isMovie = false) }
        val mainDeferred = async { fetchAndParse(MAIN_URL, isLive = false, isMovie = false) }
        liveDeferred.await() to mainDeferred.await()
    }

    suspend fun loadMoviesPlaylist(): List<Channel> {
        val movies = fetchAndParse(MOVIES_URL, isLive = false, isMovie = true)
        return sortMovies(movies)
    }

    suspend fun loadCustomPlaylist(url: String, playlistId: String): List<Channel> {
        return fetchAndParse(url, isLive = false, isMovie = false, playlistId = playlistId)
    }

    suspend fun enrichMoviesWithTmdb(movies: List<Channel>, maxLookups: Int = 60): List<Channel> =
        withContext(Dispatchers.IO) {
            val updated = movies.toMutableList()
            var lookups = 0
            for (i in updated.indices) {
                if (lookups >= maxLookups) break
                val movie = updated[i]
                val cleanTitle = movie.name
                    .replace(Regex("\\(\\d{4}\\)"), "")
                    .replace(Regex("\\[.*?]"), "")
                    .replace(Regex("\\d{3,4}p", RegexOption.IGNORE_CASE), "")
                    .replace(
                        Regex(
                            "(HDRip|DVDRip|CAMRip|WEBRip|BluRay|WEBHD|x264|x265|AAC|H\\.264|H\\.265|mkv|mp4)",
                            RegexOption.IGNORE_CASE
                        ),
                        ""
                    )
                    .replace(Regex("[-_.]"), " ")
                    .replace(Regex("\\s+"), " ")
                    .trim()

                if (cleanTitle.length < 2) continue
                val year = Regex("\\((\\d{4})\\)").find(movie.name)?.groupValues?.getOrNull(1)
                lookups++

                try {
                    val encoded = URLEncoder.encode(cleanTitle, "UTF-8")
                    val yearParam = if (!year.isNullOrBlank()) "&year=$year" else ""
                    val tmdbUrl =
                        "https://api.themoviedb.org/3/search/movie?api_key=$TMDB_KEY&query=$encoded$yearParam&language=en-US"
                    val body = fetchRawText(tmdbUrl) ?: continue
                    val results = JSONObject(body).optJSONArray("results") ?: continue
                    if (results.length() > 0) {
                        val first = results.getJSONObject(0)
                        val posterPath = first.optString("poster_path", "")
                        if (posterPath.isNotBlank() && posterPath != "null") {
                            val releaseYear = first.optString("release_date", "").take(4)
                            val vote = first.optDouble("vote_average", 0.0)
                            updated[i] = movie.copy(
                                logoUrl = "$TMDB_IMG$posterPath",
                                tmdbYear = releaseYear,
                                tmdbRating = if (vote > 0.0) String.format(Locale.US, "%.1f", vote) else ""
                            )
                        }
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "TMDB lookup skipped for ${movie.name}: ${e.message}")
                }
            }
            sortMovies(updated)
        }

    private suspend fun fetchAndParse(
        url: String,
        isLive: Boolean,
        isMovie: Boolean,
        playlistId: String? = null
    ): List<Channel> = withContext(Dispatchers.IO) {
        val raw = fetchRawText(url)
            ?: fetchRawText("$PROXY_URL?url=${Uri.encode(url)}")
            ?: return@withContext emptyList()
        parseM3u(raw, isLive = isLive, isMovie = isMovie, playlistId = playlistId)
    }

    private fun fetchRawText(url: String): String? {
        return try {
            val req = Request.Builder()
                .url(url)
                .header(
                    "User-Agent",
                    "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
                )
                .build()
            client.newCall(req).execute().use { res ->
                if (res.isSuccessful) res.body?.string() else null
            }
        } catch (e: Exception) {
            Log.w(TAG, "Fetch failed for $url: ${e.message}")
            null
        }
    }

    fun parseM3u(
        text: String,
        isLive: Boolean,
        isMovie: Boolean,
        playlistId: String? = null
    ): List<Channel> {
        val channels = mutableListOf<Channel>()
        val normalized = text
            .replace("#EXTINF:", "\n#EXTINF:")
            .replace("#EXTM3U", "\n#EXTM3U")
        val lines = normalized.lines().map { it.trim() }.filter { it.isNotEmpty() }

        val headerUrls = extractUrlTvgFromM3uLines(lines)
        if (headerUrls.isNotEmpty()) {
            _discoveredEpgUrls.value = (_discoveredEpgUrls.value + headerUrls).distinct()
        }

        var i = 0
        while (i < lines.size) {
            val line = lines[i]
            if (line.startsWith("#EXTINF:")) {
                var rawUrl = ""
                var vlcUserAgent: String? = null
                var vlcReferrer: String? = null
                var j = i + 1
                while (j < lines.size) {
                    val candidate = lines[j]
                    if (candidate.startsWith("#EXTVLCOPT:", ignoreCase = true)) {
                        val opt = candidate.substringAfter(':').trim()
                        if (opt.startsWith("http-user-agent=", ignoreCase = true)) {
                            vlcUserAgent = opt.substringAfter('=').trim().trim('"', '\'').takeIf { it.isNotEmpty() }
                        } else if (opt.startsWith("http-referrer=", ignoreCase = true)) {
                            vlcReferrer = opt.substringAfter('=').trim().trim('"', '\'').takeIf { it.isNotEmpty() }
                        }
                        j++
                        continue
                    }
                    if (candidate.startsWith("#")) {
                        j++
                        continue
                    }
                    if (candidate.startsWith("http://", ignoreCase = true) ||
                        candidate.startsWith("https://", ignoreCase = true)
                    ) {
                        rawUrl = candidate
                        i = j
                        break
                    }
                    break
                }
                if (rawUrl.isNotBlank()) {
                    var url = rawUrl
                    var pipeUserAgent = vlcUserAgent
                    var pipeReferrer = vlcReferrer
                    if (rawUrl.contains("|")) {
                        url = rawUrl.substringBefore("|").trim()
                        val headerPart = rawUrl.substringAfter("|")
                        headerPart.split("&").forEach { pair ->
                            val key = pair.substringBefore("=").trim().lowercase()
                            val value = Uri.decode(pair.substringAfter("=", "").trim()).trim('"', '\'')
                            if (value.isNotBlank()) {
                                when (key) {
                                    "user-agent" -> pipeUserAgent = value
                                    "referer", "referrer" -> pipeReferrer = value
                                }
                            }
                        }
                    }

                    var name = line.substringAfterLast(',', "").trim().ifBlank { "Unknown Channel" }
                    if (isMovie && (name == "Unknown Channel" || Regex("^\\d{4}[_-]\\d{4}$").matches(name))) {
                        val fileName = Uri.decode(url.substringAfterLast('/')).substringBefore('?')
                        name = fileName
                            .replace(Regex("\\.(mp4|mkv|avi|webm)$", RegexOption.IGNORE_CASE), "")
                            .replace(Regex("[-_.]"), " ")
                            .replace(Regex("\\s+"), " ")
                            .trim()
                            .ifBlank { "Movie" }
                    }

                    val logo = Regex("""tvg-logo="([^"]*)"""", RegexOption.IGNORE_CASE)
                        .find(line)?.groupValues?.getOrNull(1)?.trim()
                        .orEmpty()
                        .ifBlank { if (isMovie) DEFAULT_MOVIE_POSTER else DEFAULT_CHANNEL_LOGO }

                    val groupMatches = Regex("""group-title="([^"]*)"""", RegexOption.IGNORE_CASE)
                        .findAll(line).toList()
                    val parsedGroup = groupMatches.lastOrNull()?.groupValues?.getOrNull(1)?.trim()
                    val group = parsedGroup?.takeIf { it.isNotBlank() }
                        ?: if (isLive) "Sports" else if (isMovie) "Movies" else "General"

                    val tvgId = Regex("""tvg-id="([^"]*)"""", RegexOption.IGNORE_CASE)
                        .find(line)?.groupValues?.getOrNull(1)?.trim().orEmpty()
                    val tvgName = Regex("""tvg-name="([^"]*)"""", RegexOption.IGNORE_CASE)
                        .find(line)?.groupValues?.getOrNull(1)?.trim().orEmpty()

                    channels.add(
                        Channel(
                            id = "${url.hashCode()}_${channels.size}",
                            name = name,
                            logoUrl = logo,
                            streamUrl = url,
                            group = group,
                            isLive = isLive,
                            isMovie = isMovie,
                            playlistId = playlistId,
                            userAgent = pipeUserAgent,
                            referrer = pipeReferrer,
                            tvgId = tvgId,
                            tvgName = tvgName
                        )
                    )
                }
            }
            i++
        }
        return channels
    }

    private fun extractUrlTvgFromM3uLines(lines: List<String>): List<String> {
        val urls = mutableListOf<String>()
        val attrRegex = Regex("""(?:url-tvg|x-tvg-url)="([^"]*)"""", RegexOption.IGNORE_CASE)
        lines.take(8).forEach { line ->
            if (line.startsWith("#EXTM3U", ignoreCase = true)) {
                attrRegex.findAll(line).forEach { match ->
                    match.groupValues.getOrNull(1).orEmpty()
                        .split(',')
                        .map { it.trim() }
                        .filter { it.startsWith("http://", ignoreCase = true) || it.startsWith("https://", ignoreCase = true) }
                        .forEach { urls.add(it) }
                }
            }
        }
        return urls.distinct()
    }

    private fun sortMovies(list: List<Channel>): List<Channel> {
        return list.sortedWith(
            compareByDescending<Channel> {
                it.logoUrl.isNotBlank() && it.logoUrl != DEFAULT_MOVIE_POSTER
            }.thenByDescending { it.tmdbYear.toIntOrNull() ?: 0 }
                .thenBy { it.name.lowercase() }
        )
    }
}
