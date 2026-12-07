package com.example.ai

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.util.Log
import com.example.model.LiveTranslationStatus
import com.example.model.LiveTranslationUiState
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.AudioTranscriptionConfig
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.InlineData
import com.google.firebase.ai.type.InlineDataPart
import com.google.firebase.ai.type.LiveServerContent
import com.google.firebase.ai.type.LiveSession
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.ResponseModality
import com.google.firebase.ai.type.SpeechConfig
import com.google.firebase.ai.type.Voice
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.liveGenerationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

private const val TAG = "LiveTranslationEngine"
private const val LIVE_MODEL_NAME = "gemini-2.5-flash-native-audio-preview-12-2025"
private const val INPUT_SAMPLE_RATE = 16_000
private const val OUTPUT_SAMPLE_RATE = 24_000

@OptIn(PublicPreviewAPI::class)
class LiveTranslationEngine(
    private val scope: CoroutineScope
) {
    private val _state = MutableStateFlow(LiveTranslationUiState())
    val state: StateFlow<LiveTranslationUiState> = _state.asStateFlow()

    private val lifecycleMutex = Mutex()
    private var sessionJob: Job? = null
    private var micJob: Job? = null
    private var activeSession: LiveSession? = null
    private var audioRecord: AudioRecord? = null
    private var audioTrack: AudioTrack? = null

    fun updateConfig(
        sourceLanguage: String? = null,
        targetLanguage: String? = null,
        voiceName: String? = null
    ) {
        _state.update { current ->
            current.copy(
                sourceLanguage = sourceLanguage ?: current.sourceLanguage,
                targetLanguage = targetLanguage ?: current.targetLanguage,
                voiceName = voiceName ?: current.voiceName
            )
        }
    }

    fun clearTranscripts() {
        _state.update {
            it.copy(
                inputTranscript = "",
                outputTranscript = "",
                errorMessage = null,
                wasInterrupted = false
            )
        }
    }

    fun start(channelContextName: String? = null) {
        val prevJob = sessionJob
        prevJob?.cancel()
        sessionJob = scope.launch {
            lifecycleMutex.withLock {
                cleanupResourcesInternal()
                val cfg = _state.value
                _state.update {
                    it.copy(
                        status = LiveTranslationStatus.CONNECTING,
                        statusDetail = "Connecting to Gemini Live (${cfg.sourceLanguage} -> ${cfg.targetLanguage})...",
                        errorMessage = null,
                        wasInterrupted = false
                    )
                }

                try {
                    val prompt = buildSystemPrompt(
                        sourceLanguage = cfg.sourceLanguage,
                        targetLanguage = cfg.targetLanguage,
                        channelContextName = channelContextName
                    )

                    val liveConfig = liveGenerationConfig {
                        responseModality = ResponseModality.AUDIO
                        speechConfig = SpeechConfig(voice = Voice(cfg.voiceName))
                        inputAudioTranscription = AudioTranscriptionConfig()
                        outputAudioTranscription = AudioTranscriptionConfig()
                    }

                    val model = Firebase.ai(backend = GenerativeBackend.googleAI()).liveModel(
                        modelName = LIVE_MODEL_NAME,
                        generationConfig = liveConfig,
                        systemInstruction = content { text(prompt) }
                    )

                    val session = withContext(Dispatchers.IO) {
                        model.connect()
                    }
                    activeSession = session

                    val track = createOutputAudioTrack()
                    track.play()
                    audioTrack = track

                    val record = createInputAudioRecord()
                    record.startRecording()
                    audioRecord = record

                    _state.update {
                        it.copy(
                            status = LiveTranslationStatus.LISTENING,
                            statusDetail = "Listening (${cfg.sourceLanguage} -> ${cfg.targetLanguage})..."
                        )
                    }

                    micJob = launch(Dispatchers.IO) {
                        streamMicrophoneAudio(record, session)
                    }

                    withContext(Dispatchers.IO) {
                        session.receive().collect { serverMessage ->
                            val serverContent = serverMessage as? LiveServerContent ?: return@collect

                            if (serverContent.interrupted) {
                                flushPlaybackTrack()
                                _state.update {
                                    it.copy(
                                        status = LiveTranslationStatus.LISTENING,
                                        statusDetail = "Interrupted — listening...",
                                        wasInterrupted = true
                                    )
                                }
                            }

                            val inText = serverContent.inputTranscription?.text?.trim()
                            if (!inText.isNullOrEmpty()) {
                                _state.update { cur ->
                                    cur.copy(
                                        inputTranscript = appendTranscriptSegment(cur.inputTranscript, inText),
                                        wasInterrupted = false
                                    )
                                }
                            }

                            val outText = serverContent.outputTranscription?.text?.trim()
                            if (!outText.isNullOrEmpty()) {
                                _state.update { cur ->
                                    cur.copy(
                                        outputTranscript = appendTranscriptSegment(cur.outputTranscript, outText),
                                        status = LiveTranslationStatus.TRANSLATING,
                                        statusDetail = "Translating to ${cur.targetLanguage}...",
                                        wasInterrupted = false
                                    )
                                }
                            }

                            val audioParts = serverContent.content
                                ?.parts
                                ?.filterIsInstance<InlineDataPart>()
                                .orEmpty()

                            for (part in audioParts) {
                                val mime = part.mimeType.lowercase()
                                if (mime.startsWith("audio/pcm") || mime.startsWith("audio/")) {
                                    val bytes = part.inlineData
                                    if (bytes.isNotEmpty() && isActive) {
                                        _state.update { cur ->
                                            if (cur.status != LiveTranslationStatus.TRANSLATING) {
                                                cur.copy(
                                                    status = LiveTranslationStatus.TRANSLATING,
                                                    statusDetail = "Speaking ${cur.targetLanguage}...",
                                                    wasInterrupted = false
                                                )
                                            } else {
                                                cur
                                            }
                                        }
                                        writeAudioBytes(track, bytes)
                                    }
                                }
                            }

                            if (serverContent.turnComplete) {
                                _state.update { cur ->
                                    if (cur.status != LiveTranslationStatus.IDLE && cur.status != LiveTranslationStatus.ERROR) {
                                        cur.copy(
                                            status = LiveTranslationStatus.LISTENING,
                                            statusDetail = "Listening (${cur.sourceLanguage} -> ${cur.targetLanguage})..."
                                        )
                                    } else {
                                        cur
                                    }
                                }
                            }
                        }
                    }
                } catch (ce: CancellationException) {
                    withContext(NonCancellable) {
                        cleanupResourcesInternal()
                    }
                    throw ce
                } catch (e: Exception) {
                    Log.e(TAG, "Live translation failed", e)
                    withContext(NonCancellable) {
                        cleanupResourcesInternal()
                    }
                    _state.update {
                        it.copy(
                            status = LiveTranslationStatus.ERROR,
                            statusDetail = "Translation stopped",
                            errorMessage = e.localizedMessage ?: "Live translation connection failed."
                        )
                    }
                }
            }
        }
    }

    fun stop() {
        sessionJob?.cancel()
        sessionJob = null
        scope.launch {
            lifecycleMutex.withLock {
                cleanupResourcesInternal()
                _state.update {
                    it.copy(
                        status = LiveTranslationStatus.IDLE,
                        statusDetail = "Translation stopped.",
                        wasInterrupted = false
                    )
                }
            }
        }
    }

    fun release() {
        sessionJob?.cancel()
        sessionJob = null
        micJob?.cancel()
        micJob = null
        runCatching { audioRecord?.stop() }
        runCatching { audioRecord?.release() }
        audioRecord = null
        runCatching {
            audioTrack?.pause()
            audioTrack?.flush()
            audioTrack?.stop()
            audioTrack?.release()
        }
        audioTrack = null
        val session = activeSession
        activeSession = null
        if (session != null) {
            scope.launch(NonCancellable + Dispatchers.IO) {
                runCatching { session.stopReceiving() }
                runCatching { session.close() }
            }
        }
    }

    private suspend fun cleanupResourcesInternal() {
        micJob?.cancel()
        micJob = null
        withContext(Dispatchers.IO) {
            runCatching { audioRecord?.stop() }
            runCatching { audioRecord?.release() }
            audioRecord = null

            runCatching {
                audioTrack?.pause()
                audioTrack?.flush()
                audioTrack?.stop()
                audioTrack?.release()
            }
            audioTrack = null

            val session = activeSession
            activeSession = null
            if (session != null) {
                runCatching { session.stopReceiving() }
                runCatching { session.close() }
            }
        }
    }

    private suspend fun streamMicrophoneAudio(record: AudioRecord, session: LiveSession) {
        val chunkBytes = 2048 // 1024 PCM16 samples (~64 ms @ 16kHz)
        val buffer = ByteArray(chunkBytes)
        while (scope.isActive && sessionJob?.isActive == true) {
            val read = record.read(buffer, 0, buffer.size)
            if (read > 0) {
                val payload = if (read == buffer.size) buffer.copyOf() else buffer.copyOf(read)
                try {
                    session.sendAudioRealtime(InlineData(payload, "audio/pcm;rate=16000"))
                } catch (ce: CancellationException) {
                    throw ce
                } catch (e: Exception) {
                    Log.w(TAG, "sendAudioRealtime ended", e)
                    break
                }
            } else if (read < 0) {
                Log.w(TAG, "AudioRecord read returned $read")
                break
            }
        }
    }

    private fun flushPlaybackTrack() {
        val track = audioTrack ?: return
        runCatching {
            track.pause()
            track.flush()
            track.play()
        }
    }

    private fun writeAudioBytes(track: AudioTrack, data: ByteArray) {
        var offset = 0
        while (offset < data.size && sessionJob?.isActive == true) {
            val written = runCatching {
                track.write(data, offset, data.size - offset)
            }.getOrDefault(-1)
            if (written <= 0) break
            offset += written
        }
    }

    @SuppressLint("MissingPermission")
    private fun createInputAudioRecord(): AudioRecord {
        val minBuf = AudioRecord.getMinBufferSize(
            INPUT_SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(INPUT_SAMPLE_RATE / 2)
        val record = AudioRecord(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION,
            INPUT_SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            minBuf * 2
        )
        if (record.state != AudioRecord.STATE_INITIALIZED) {
            record.release()
            throw IllegalStateException("Microphone AudioRecord failed to initialize.")
        }
        return record
    }

    private fun createOutputAudioTrack(): AudioTrack {
        val minBuf = AudioTrack.getMinBufferSize(
            OUTPUT_SAMPLE_RATE,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(OUTPUT_SAMPLE_RATE)
        return AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setSampleRate(OUTPUT_SAMPLE_RATE)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBuf * 2)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
    }

    private fun appendTranscriptSegment(existing: String, chunk: String): String {
        val next = chunk.trim()
        if (next.isEmpty()) return existing
        if (existing.isEmpty()) return next
        val updated = if (existing.endsWith("\n") || next.startsWith(".") || next.startsWith(",")) {
            "$existing$next"
        } else {
            "$existing $next"
        }
        return if (updated.length > 1800) updated.takeLast(1800) else updated
    }

    private fun buildSystemPrompt(
        sourceLanguage: String,
        targetLanguage: String,
        channelContextName: String?
    ): String {
        val sourceClause = if (sourceLanguage.equals("Auto", ignoreCase = true)) {
            "automatically detect the spoken source language"
        } else {
            "listen for $sourceLanguage speech"
        }
        val channelHint = channelContextName?.takeIf { it.isNotBlank() }?.let {
            " The user is watching channel \"$it\"."
        }.orEmpty()
        return "You are a real-time speech-to-speech simultaneous interpreter.$channelHint " +
            "Listen carefully, $sourceClause, and translate every utterance directly and naturally into $targetLanguage speech. " +
            "Speak only the $targetLanguage translation without extra commentary or explanations."
    }
}
