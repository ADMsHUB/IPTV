package com.example.data

import android.util.Log
import com.example.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

private const val TAG = "AppUpdateRepository"
private const val LATEST_RELEASE_API = "https://api.github.com/repos/ADMsHUB/IPTV/releases/latest"
private const val RELEASES_PAGE_URL = "https://github.com/ADMsHUB/IPTV/releases/latest"

data class AppUpdateInfo(
    val versionName: String,
    val tagName: String,
    val releaseTitle: String,
    val releaseNotes: String,
    val downloadUrl: String,
    val releasePageUrl: String
)

class AppUpdateRepository {

    private val client = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .build()

    suspend fun checkForUpdate(
        currentVersion: String = BuildConfig.VERSION_NAME
    ): Result<AppUpdateInfo?> = withContext(Dispatchers.IO) {
        runCatching {
            val request = Request.Builder()
                .url(LATEST_RELEASE_API)
                .header("Accept", "application/vnd.github+json")
                .header("User-Agent", "ADMxTV-Android/${currentVersion}")
                .build()

            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    if (response.code == 404) return@use null
                    throw IllegalStateException("GitHub returned HTTP ${response.code}")
                }
                val body = response.body?.string().orEmpty()
                if (body.isBlank()) return@use null

                val json = JSONObject(body)
                if (json.optBoolean("draft", false) || json.optBoolean("prerelease", false)) {
                    return@use null
                }

                val tagName = json.optString("tag_name", "").trim()
                val remoteVersion = tagName.removePrefix("v").removePrefix("V").trim()
                if (remoteVersion.isBlank() || !isNewerVersion(remoteVersion, currentVersion)) {
                    return@use null
                }

                val releasePageUrl = json.optString("html_url", RELEASES_PAGE_URL)
                    .ifBlank { RELEASES_PAGE_URL }

                var apkUrl: String? = null
                val assets = json.optJSONArray("assets")
                if (assets != null) {
                    for (i in 0 until assets.length()) {
                        val asset = assets.optJSONObject(i) ?: continue
                        val name = asset.optString("name", "")
                        val browserUrl = asset.optString("browser_download_url", "")
                        if (name.endsWith(".apk", ignoreCase = true) && browserUrl.startsWith("https://")) {
                            apkUrl = browserUrl
                            break
                        }
                    }
                }

                val validApkUrl = apkUrl ?: return@use null

                val notes = json.optString("body", "")
                    .lineSequence()
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
                    .take(4)
                    .joinToString("\n")
                    .ifBlank { "New version v$remoteVersion is ready on GitHub Releases." }

                AppUpdateInfo(
                    versionName = remoteVersion,
                    tagName = tagName,
                    releaseTitle = json.optString("name", "ADMxTV $tagName")
                        .ifBlank { "ADMxTV $tagName" },
                    releaseNotes = notes,
                    downloadUrl = validApkUrl,
                    releasePageUrl = releasePageUrl
                )
            }
        }.onFailure { err ->
            Log.w(TAG, "Update check skipped: ${err.message}")
        }
    }

    companion object {
        fun isNewerVersion(remote: String, current: String): Boolean {
            val remoteParts = parseSemVer(remote)
            val currentParts = parseSemVer(current)
            val count = maxOf(remoteParts.size, currentParts.size)
            for (i in 0 until count) {
                val r = remoteParts.getOrElse(i) { 0 }
                val c = currentParts.getOrElse(i) { 0 }
                if (r > c) return true
                if (r < c) return false
            }
            return false
        }

        private fun parseSemVer(version: String): List<Int> {
            return version.trim()
                .removePrefix("v")
                .removePrefix("V")
                .substringBefore("-")
                .split(".")
                .map { segment -> segment.takeWhile { it.isDigit() }.toIntOrNull() ?: 0 }
        }
    }
}
