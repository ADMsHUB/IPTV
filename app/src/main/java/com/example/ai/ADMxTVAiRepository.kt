package com.example.ai

import android.graphics.Bitmap
import android.util.Base64
import android.util.Log
import com.example.model.Channel
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.SocketTimeoutException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

private const val TAG = "ADMxTVAiRepository"
private const val PRIMARY_MODEL = "gemini-4-hydrogen"
private const val FALLBACK_MODEL = "gemini-3.5-flash-lite"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L
private val BYOK_MODELS = listOf("gemini-2.5-flash-lite", "gemini-2.5-flash")

data class AiChannelSearchResult(
    val summary: String,
    val matchedNames: List<String>,
    val keywords: List<String> = emptyList(),
    val sourceBadge: String = "Cloud AI Learned",
    val sourceKey: String = "firebase_ai"
)

class ADMxTVAiRepository {

    private val okHttp = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .build()

    private val searchSchema = Schema.obj(
        properties = mapOf(
            "summary" to Schema.string(description = "Brief 1-sentence recommendation summary in English."),
            "keywords" to Schema.array(
                items = Schema.string(description = "Lowercase intent or genre keyword for future local matching."),
                description = "3 to 8 concise lowercase intent keywords."
            ),
            "matchedChannels" to Schema.array(
                items = Schema.string(description = "Exact channel name from the catalog."),
                description = "Up to 12 most relevant channel names matching the user query."
            )
        )
    )

    private fun buildFirebaseSearchModel(modelName: String, thinkingLevel: ThinkingLevel) =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = searchSchema
                temperature = 0.2f
                maxOutputTokens = 4096
                thinkingConfig = thinkingConfig {
                    this.thinkingLevel = thinkingLevel
                }
            }
        )

    private fun buildFirebaseAnalyzerModel(modelName: String, thinkingLevel: ThinkingLevel) =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                temperature = 0.4f
                thinkingConfig = thinkingConfig {
                    this.thinkingLevel = thinkingLevel
                }
            }
        )

    // Tier 3: User's own Gemini API key (BYOK — 0 developer Firebase/Gemini credits)
    suspend fun searchWithUserByokGemini(
        query: String,
        catalog: List<Channel>,
        userApiKey: String
    ): AiChannelSearchResult {
        val compactCatalog = buildCompactCatalog(query, catalog)
        val prompt = """
            You are an international IPTV channel finder.
            User query: "$query"
            Return strict JSON ONLY with keys:
            {"summary":"Brief 1-sentence English summary","keywords":["3 to 8 lowercase intent keywords"],"matchedChannels":["up to 12 exact channel names from the catalog"]}.

            Catalog:
            $compactCatalog
        """.trimIndent()

        val rawText = callUserByokGeminiRest(
            userApiKey = userApiKey,
            promptText = prompt,
            expectJson = true,
            bitmap = null
        )
        val parsed = parseSearchJson(rawText)
        return parsed.copy(
            sourceBadge = "Your Gemini Key",
            sourceKey = "byok"
        )
    }

    // Tier 4: Automatic Firebase AI Logic fallback ONLY when local + on-device Tiers 1-3 find 0 matches
    suspend fun searchChannelsWithFirebaseAi(
        query: String,
        catalog: List<Channel>
    ): AiChannelSearchResult {
        val compactCatalog = buildCompactCatalog(query, catalog)
        val prompt = """
            You are an international IPTV channel finder.
            User query: "$query"
            Match the user's intent (sport, news, language, genre, kids, movies, channel name) against this catalog and return exact channel names from the catalog only, plus 3-8 lowercase intent keywords.

            Catalog:
            $compactCatalog
        """.trimIndent()

        return try {
            val response = withTimeout(PRIMARY_TIMEOUT_MS) {
                buildFirebaseSearchModel(PRIMARY_MODEL, ThinkingLevel.LOW).generateContent(prompt)
            }
            val rawJson = response.text ?: throw IllegalStateException("AI returned an empty response.")
            parseSearchJson(rawJson).copy(
                sourceBadge = "Cloud AI Learned",
                sourceKey = "firebase_ai"
            )
        } catch (ce: CancellationException) {
            if (ce is TimeoutCancellationException || isTransientAiFailure(ce)) {
                Log.w(TAG, "Primary model $PRIMARY_MODEL failed transiently, failing over to $FALLBACK_MODEL", ce)
                return runFallbackSearch(prompt)
            }
            throw ce
        } catch (e: Exception) {
            if (isTransientAiFailure(e)) {
                Log.w(TAG, "Primary model $PRIMARY_MODEL failed transiently, failing over to $FALLBACK_MODEL", e)
                return runFallbackSearch(prompt)
            }
            Log.e(TAG, "Firebase AI channel search failed", e)
            throw e
        }
    }

    private suspend fun runFallbackSearch(prompt: String): AiChannelSearchResult {
        return try {
            val response = withTimeout(FALLBACK_TIMEOUT_MS) {
                buildFirebaseSearchModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL).generateContent(prompt)
            }
            val rawJson = response.text ?: throw IllegalStateException("AI returned an empty response.")
            parseSearchJson(rawJson).copy(
                sourceBadge = "Cloud AI Learned",
                sourceKey = "firebase_ai"
            )
        } catch (ce: CancellationException) {
            if (ce is TimeoutCancellationException) {
                throw IllegalStateException("Cloud AI search timed out. Please try again.")
            }
            throw ce
        }
    }

    fun analyzeVideoContentStream(
        capturedFrame: Bitmap?,
        channel: Channel?,
        userQuestion: String?,
        userGeminiApiKey: String = ""
    ): Flow<String> = flow {
        val channelName = channel?.name ?: "Live Stream"
        val channelGroup = channel?.group ?: "TV"
        val mediaType = if (channel?.isMovie == true) "Movie / VOD" else "Live TV Broadcast"

        val instruction = if (userQuestion.isNullOrBlank()) {
            """
            Analyze this live video frame from "$channelName" ($mediaType, Category: $channelGroup).
            Provide a concise, well-structured English summary covering:
            1. What is currently happening on screen (teams/scoreboard, scene, presenter, or topic).
            2. Broadcast/genre context and key visual details.
            3. Helpful viewer insight or quick context.
            Keep the response crisp and scannable.
            """.trimIndent()
        } else {
            """
            You are analyzing a live frame from "$channelName" ($mediaType, Category: $channelGroup).
            Answer the viewer's question clearly in English based on the visual frame and broadcast context:
            Question: $userQuestion
            """.trimIndent()
        }

        val scaledBitmap = capturedFrame?.let { scaleBitmapSafely(it, maxDimension = 960) }
        val cleanByokKey = normalizeApiKey(userGeminiApiKey)

        // Prefer User's Personal Gemini Key (BYOK) when saved (0 developer credits)
        if (isValidByokFormat(cleanByokKey)) {
            try {
                val byokResponse = callUserByokGeminiRest(
                    userApiKey = cleanByokKey,
                    promptText = instruction,
                    expectJson = false,
                    bitmap = scaledBitmap
                )
                if (byokResponse.isNotBlank()) {
                    emit(byokResponse)
                    return@flow
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                Log.w(TAG, "User BYOK video analysis failed, falling back to Firebase AI Logic", e)
                if (e.message?.contains("HTTP 401") == true || e.message?.contains("HTTP 403") == true) {
                    throw e
                }
            }
        }

        val inputContent = content {
            if (scaledBitmap != null) {
                image(scaledBitmap)
            }
            text(instruction)
        }

        val accumulated = StringBuilder()
        try {
            withTimeout(PRIMARY_TIMEOUT_MS) {
                buildFirebaseAnalyzerModel(PRIMARY_MODEL, ThinkingLevel.LOW)
                    .generateContentStream(inputContent)
                    .collect { chunk ->
                        val chunkText = chunk.text.orEmpty()
                        if (chunkText.isNotEmpty()) {
                            accumulated.append(chunkText)
                            emit(accumulated.toString())
                        }
                    }
            }
            if (accumulated.isBlank()) {
                throw IllegalStateException("Video analyzer returned an empty response.")
            }
        } catch (ce: CancellationException) {
            if (ce is TimeoutCancellationException || isTransientAiFailure(ce)) {
                accumulated.clear()
                runFallbackVideoStream(inputContent, accumulated) { partial -> emit(partial) }
            } else {
                throw ce
            }
        } catch (e: Exception) {
            if (isTransientAiFailure(e)) {
                accumulated.clear()
                runFallbackVideoStream(inputContent, accumulated) { partial -> emit(partial) }
            } else {
                Log.e(TAG, "Video analysis failed", e)
                throw e
            }
        }
    }

    private suspend fun runFallbackVideoStream(
        inputContent: com.google.firebase.ai.type.Content,
        accumulated: StringBuilder,
        onEmit: suspend (String) -> Unit
    ) {
        try {
            withTimeout(FALLBACK_TIMEOUT_MS) {
                buildFirebaseAnalyzerModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL)
                    .generateContentStream(inputContent)
                    .collect { chunk ->
                        val chunkText = chunk.text.orEmpty()
                        if (chunkText.isNotEmpty()) {
                            accumulated.append(chunkText)
                            onEmit(accumulated.toString())
                        }
                    }
            }
            if (accumulated.isBlank()) {
                throw IllegalStateException("Video analyzer returned an empty response.")
            }
        } catch (ce: CancellationException) {
            if (ce is TimeoutCancellationException) {
                throw IllegalStateException("Video analysis timed out. Please retry.")
            }
            throw ce
        }
    }

    private suspend fun callUserByokGeminiRest(
        userApiKey: String,
        promptText: String,
        expectJson: Boolean,
        bitmap: Bitmap?
    ): String = withContext(Dispatchers.IO) {
        val parts = JSONArray().put(JSONObject().put("text", promptText))
        if (bitmap != null) {
            val baos = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.JPEG, 82, baos)
            val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
            parts.put(
                JSONObject().put(
                    "inlineData",
                    JSONObject()
                        .put("mimeType", "image/jpeg")
                        .put("data", b64)
                )
            )
        }

        val genConfig = JSONObject().put("temperature", if (expectJson) 0.2 else 0.4)
        if (expectJson) {
            genConfig.put("responseMimeType", "application/json")
        }

        val payload = JSONObject()
            .put("contents", JSONArray().put(JSONObject().put("parts", parts)))
            .put("generationConfig", genConfig)
            .toString()

        val jsonMediaType = "application/json; charset=utf-8".toMediaType()
        var lastError: Exception? = null

        for (model in BYOK_MODELS) {
            val request = Request.Builder()
                .url("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent")
                .addHeader("Content-Type", "application/json")
                .addHeader("x-goog-api-key", userApiKey.trim())
                .post(payload.toRequestBody(jsonMediaType))
                .build()

            try {
                okHttp.newCall(request).execute().use { response ->
                    val bodyStr = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        val errObj = runCatching { JSONObject(bodyStr).optJSONObject("error") }.getOrNull()
                        val msg = errObj?.optString("message")?.takeIf { it.isNotBlank() }
                            ?: "HTTP ${response.code}"
                        val err = IllegalStateException("Your Gemini key returned HTTP ${response.code}: $msg")
                        if (response.code in listOf(400, 401, 403)) throw err
                        lastError = err
                        continue
                    }
                    val root = JSONObject(bodyStr)
                    val candidates = root.optJSONArray("candidates")
                    val firstCand = candidates?.optJSONObject(0)
                    val contentParts = firstCand?.optJSONObject("content")?.optJSONArray("parts")
                    val text = buildString {
                        if (contentParts != null) {
                            for (i in 0 until contentParts.length()) {
                                append(contentParts.optJSONObject(i)?.optString("text").orEmpty())
                            }
                        }
                    }.trim()
                    if (text.isNotEmpty()) return@withContext text
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                lastError = e
                if (e.message?.contains("HTTP 400") == true ||
                    e.message?.contains("HTTP 401") == true ||
                    e.message?.contains("HTTP 403") == true
                ) {
                    throw e
                }
            }
        }
        throw lastError ?: IllegalStateException("Unable to reach Gemini API with your personal key.")
    }

    private fun buildCompactCatalog(query: String, catalog: List<Channel>): String {
        val tokens = AiKnowledgeEngine.tokenizeQuery(query)
        val sorted = catalog
            .distinctBy { it.name }
            .sortedByDescending { ch ->
                val text = "${ch.name} ${ch.group}".lowercase()
                tokens.count { text.contains(it) }
            }
            .take(220)
        return sorted.joinToString("\n") { "${it.name} [${it.group}${if (it.isMovie) ", Movie" else ""}]" }
    }

    private fun parseSearchJson(rawJson: String): AiChannelSearchResult {
        val clean = rawJson
            .trim()
            .removePrefix("```json")
            .removePrefix("```")
            .removeSuffix("```")
            .trim()
        val json = try {
            JSONObject(clean)
        } catch (_: Exception) {
            val match = Regex("\\{[\\s\\S]*\\}").find(clean)?.value
                ?: throw IllegalStateException("Invalid JSON returned by AI.")
            JSONObject(match)
        }

        val summary = json.optString("summary", "Top matching channels")
        val kwArray = json.optJSONArray("keywords")
        val keywords = buildList {
            if (kwArray != null) {
                for (i in 0 until kwArray.length()) {
                    val kw = kwArray.optString(i).trim().lowercase()
                    if (kw.isNotEmpty()) add(kw)
                }
            }
        }
        val array = json.optJSONArray("matchedChannels")
        val names = buildList {
            if (array != null) {
                for (i in 0 until array.length()) {
                    val name = array.optString(i).trim()
                    if (name.isNotEmpty()) add(name)
                }
            }
        }
        return AiChannelSearchResult(
            summary = summary,
            matchedNames = names,
            keywords = keywords
        )
    }

    private fun isTransientAiFailure(e: Throwable): Boolean {
        if (e is TimeoutCancellationException || e is SocketTimeoutException || e is IOException) {
            return true
        }
        val msg = e.message?.lowercase().orEmpty()
        return msg.contains("timeout") ||
            msg.contains("timed out") ||
            msg.contains("unavailable") ||
            msg.contains("429") ||
            msg.contains("503") ||
            msg.contains("resource exhausted") ||
            msg.contains("network") ||
            msg.contains("overload")
    }

    private fun scaleBitmapSafely(bitmap: Bitmap, maxDimension: Int): Bitmap {
        val width = bitmap.width
        val height = bitmap.height
        if (width <= maxDimension && height <= maxDimension) return bitmap
        val ratio = width.toFloat() / height.toFloat()
        val targetWidth: Int
        val targetHeight: Int
        if (width >= height) {
            targetWidth = maxDimension
            targetHeight = (maxDimension / ratio).toInt().coerceAtLeast(1)
        } else {
            targetHeight = maxDimension
            targetWidth = (maxDimension * ratio).toInt().coerceAtLeast(1)
        }
        return Bitmap.createScaledBitmap(bitmap, targetWidth, targetHeight, true)
    }

    companion object {
        private val KEY_TOKEN_REGEX = Regex("(?:AIza[0-9A-Za-z_-]{16,}|AQ\\.[0-9A-Za-z._-]{16,})")

        fun normalizeApiKey(raw: String): String {
            val stripped = raw
                .replace(Regex("[\\u200B-\\u200D\\uFEFF\\r\\n\\t]"), "")
                .trim()
                .trim('\'', '"', '`')
                .trim()
            if (stripped.isEmpty()) return ""
            KEY_TOKEN_REGEX.find(stripped)?.let { return it.value }
            val compact = stripped.replace(Regex("\\s+"), "")
            KEY_TOKEN_REGEX.find(compact)?.let { return it.value }
            return compact
        }

        fun isValidByokFormat(raw: String): Boolean {
            val clean = normalizeApiKey(raw)
            return KEY_TOKEN_REGEX.matches(clean)
        }
    }
}
